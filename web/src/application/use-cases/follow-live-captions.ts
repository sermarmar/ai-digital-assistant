import {
  addWindow,
  captionLines,
  confirmAll,
  EMPTY_TRACK,
  textBefore,
  type CaptionLine,
  type CaptionTrack,
} from '../../domain/live-captions';
import type { AudioSamples, RecordingSession } from '../ports/audio-capture';
import type { CaptionGateway } from '../ports/caption-gateway';

// Audio nuevo que hace falta para pedir otra transcripción. Whisper en CPU tarda unos 3 s por
// ventana, así que en la práctica se pide otra en cuanto llega la anterior
const STEP_SECONDS = 2;
const RETRY_AFTER_MS = 5000;
// Si stt no responde, no se acumula audio sin fin: se guarda solo lo último
const KEEP_WHILE_FAILING_SECONDS = 6;
// Con más audio pendiente que esto, los subtítulos llegan tarde (stt está ocupado o el equipo es lento)
const LAGGING_SECONDS = 8;
const MAX_LINES = 80;

export interface LiveCaptions {
  lines: CaptionLine[];
  /** Por qué no llegan los subtítulos, si no llegan. */
  problem: string | null;
  /** Llegan con más retraso del normal. */
  lagging: boolean;
  /** Ya se ha parado la grabación y está todo transcrito. */
  finished: boolean;
}

// Subtítulos en directo: mientras se graba, manda a transcribir el audio cada pocos segundos y
// junta las respuestas en líneas para leer. No guarda nada; la transcripción de la reunión se
// sigue haciendo al final con el audio completo.
export class FollowLiveCaptions {
  constructor(private readonly gateway: CaptionGateway) {}

  start(session: RecordingSession, onChange: (captions: LiveCaptions) => void): LiveCaptionsRun {
    const run = new LiveCaptionsRun(this.gateway, onChange);
    onChange(run.snapshot());
    session.onAudio((audio) => run.add(audio)).catch(() => run.unavailable());
    return run;
  }
}

export class LiveCaptionsRun {
  private track: CaptionTrack = EMPTY_TRACK;
  private audio: PendingAudio | null = null;
  private sentUntil = 0;
  private inFlight: Promise<void> | null = null;
  private retryAt = 0;
  private problem: string | null = null;
  private lagging = false;
  private state: 'listening' | 'finishing' | 'finished' | 'cancelled' = 'listening';

  constructor(
    private readonly gateway: CaptionGateway,
    private readonly onChange: (captions: LiveCaptions) => void,
  ) {}

  snapshot(): LiveCaptions {
    return {
      lines: captionLines(this.track, MAX_LINES),
      problem: this.problem,
      lagging: this.lagging,
      finished: this.state === 'finished',
    };
  }

  add(samples: AudioSamples): void {
    if (this.state !== 'listening') return;
    this.audio ??= new PendingAudio(samples.sampleRate);
    this.audio.push(samples.samples);
    if (this.inFlight || Date.now() < this.retryAt) return;
    if (this.audio.endSeconds - this.sentUntil >= STEP_SECONDS) void this.transcribe(this.audio, false);
  }

  /** Al parar la grabación: transcribe lo que falta y lo da todo por confirmado. */
  async finish(): Promise<void> {
    if (this.state !== 'listening') return;
    this.state = 'finishing';
    await this.inFlight;
    const audio = this.audio;
    if (this.state === 'finishing' && audio && audio.endSeconds - audio.startSeconds > 0.3) {
      await this.transcribe(audio, true);
    }
    if (this.state !== 'finishing') return;
    this.track = confirmAll(this.track);
    if (this.problem) {
      this.problem = 'Los subtítulos se han quedado sin terminar porque no respondía el servicio de transcripción. La grabación está completa.';
    }
    this.state = 'finished';
    this.onChange(this.snapshot());
  }

  /** Deja de transcribir y de avisar (al descartar la grabación o salir de la página). */
  cancel(): void {
    this.state = 'cancelled';
  }

  unavailable(): void {
    if (this.state === 'cancelled') return;
    this.problem = 'Este navegador no deja leer el audio para los subtítulos. La grabación sigue igual.';
    this.onChange(this.snapshot());
  }

  private transcribe(audio: PendingAudio, last: boolean): Promise<void> {
    const startSeconds = audio.startSeconds;
    const endSeconds = audio.endSeconds;
    const samples = { samples: audio.read(), sampleRate: audio.sampleRate };
    this.sentUntil = endSeconds;

    this.inFlight = (async () => {
      try {
        const words = await this.gateway.transcribe(samples, textBefore(this.track, startSeconds));
        if (this.state === 'cancelled') return;
        const result = addWindow(
          this.track,
          {
            startSeconds,
            endSeconds,
            words: words.map((word) => ({
              ...word,
              startSeconds: word.startSeconds + startSeconds,
              endSeconds: word.endSeconds + startSeconds,
            })),
          },
          last,
        );
        this.track = result.track;
        audio.dropBefore(result.keepAudioFrom);
        this.problem = null;
        // Lo que ha llegado mientras se transcribía: si es mucho, van con retraso
        this.lagging = audio.endSeconds - endSeconds > LAGGING_SECONDS;
      } catch (error) {
        if (this.state === 'cancelled') return;
        const reason = (error instanceof Error ? error.message : String(error)).replace(/\.$/, '');
        this.problem = `Ahora no llegan los subtítulos (${reason}). Se vuelve a intentar sola; la grabación sigue igual.`;
        this.retryAt = Date.now() + RETRY_AFTER_MS;
        audio.dropBefore(audio.endSeconds - KEEP_WHILE_FAILING_SECONDS);
      } finally {
        this.inFlight = null;
      }
      this.onChange(this.snapshot());
    })();
    return this.inFlight;
  }
}

// El audio pendiente de confirmar, en los trozos en que llega
class PendingAudio {
  private chunks: Float32Array[] = [];
  private length = 0;
  /** Posición de la primera muestra guardada, contando desde el principio de la grabación. */
  private firstSample = 0;

  constructor(readonly sampleRate: number) {}

  get startSeconds(): number {
    return this.firstSample / this.sampleRate;
  }

  get endSeconds(): number {
    return (this.firstSample + this.length) / this.sampleRate;
  }

  push(samples: Float32Array): void {
    this.chunks.push(samples);
    this.length += samples.length;
  }

  read(): Float32Array {
    const all = new Float32Array(this.length);
    let offset = 0;
    for (const chunk of this.chunks) {
      all.set(chunk, offset);
      offset += chunk.length;
    }
    // Así la próxima vez se copian menos trozos
    this.chunks = [all];
    return all;
  }

  dropBefore(seconds: number): void {
    let drop = Math.min(this.length, Math.max(0, Math.round(seconds * this.sampleRate) - this.firstSample));
    this.firstSample += drop;
    this.length -= drop;
    while (drop > 0) {
      const first = this.chunks[0];
      if (!first) break;
      if (first.length <= drop) {
        this.chunks.shift();
        drop -= first.length;
      } else {
        this.chunks[0] = first.subarray(drop);
        drop = 0;
      }
    }
  }
}
