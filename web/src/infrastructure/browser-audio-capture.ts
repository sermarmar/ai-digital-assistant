import {
  CaptureCancelledError,
  NoSharedAudioError,
  type AudioCapture,
  type AudioSamples,
  type RecordingSession,
} from '../application/ports/audio-capture';

const PREFERRED_MIME_TYPE = 'audio/webm;codecs=opus';

// Procesador de audio (AudioWorklet) para los subtítulos en directo: copia el audio mezclado, ya
// en una sola pista, y lo pasa en trozos de 4096 muestras (unos 85 ms a 48 kHz). Corre en el hilo
// de audio del navegador y se carga como un módulo aparte; por eso va aquí como texto.
const TAP_NAME = 'subtitulos-en-directo';
const TAP_SOURCE = `
class CaptionTap extends AudioWorkletProcessor {
  constructor() {
    super();
    this.chunk = new Float32Array(4096);
    this.filled = 0;
  }
  process(inputs) {
    const samples = inputs[0] && inputs[0][0];
    if (samples) {
      for (let i = 0; i < samples.length; i++) {
        this.chunk[this.filled++] = samples[i];
        if (this.filled === this.chunk.length) {
          this.port.postMessage(this.chunk, [this.chunk.buffer]);
          this.chunk = new Float32Array(4096);
          this.filled = 0;
        }
      }
    }
    return true;
  }
}
registerProcessor('${TAP_NAME}', CaptionTap);
`;

// Graba lo que suena en la pestaña o pantalla compartida y, si se puede, el micrófono,
// mezclados en una sola pista de audio.
export class BrowserAudioCapture implements AudioCapture {
  isSupported(): boolean {
    const isChromium = /Chrome\/|Edg\//.test(navigator.userAgent) && !/Firefox\//.test(navigator.userAgent);
    return isChromium && typeof navigator.mediaDevices?.getDisplayMedia === 'function';
  }

  async start({ includeMicrophone }: { includeMicrophone: boolean }): Promise<RecordingSession> {
    let display: MediaStream;
    try {
      display = await navigator.mediaDevices.getDisplayMedia({
        // Chrome exige pedir vídeo para poder compartir audio; el vídeo no se graba
        video: true,
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
        // Ofrece compartir el audio del sistema al elegir pantalla completa (Windows)
        systemAudio: 'include',
        // No deja elegir la propia pestaña de esta app
        selfBrowserSurface: 'exclude',
      } as DisplayMediaStreamOptions);
    } catch (error) {
      if (error instanceof DOMException && error.name === 'NotAllowedError') throw new CaptureCancelledError();
      throw error;
    }

    if (display.getAudioTracks().length === 0) {
      stopTracks(display);
      throw new NoSharedAudioError();
    }

    let microphone: MediaStream | null = null;
    if (includeMicrophone) {
      try {
        microphone = await navigator.mediaDevices.getUserMedia({ audio: true });
      } catch {
        // Sin permiso o sin micrófono: se graba solo el audio compartido
        microphone = null;
      }
    }

    return new BrowserRecordingSession(display, microphone);
  }
}

class BrowserRecordingSession implements RecordingSession {
  readonly hasMicrophone: boolean;
  private readonly context = new AudioContext();
  private readonly sources: MediaStreamAudioSourceNode[];
  private readonly recorder: MediaRecorder;
  private readonly chunks: Blob[] = [];
  private readonly interruptedListeners: Array<() => void> = [];
  private readonly audioListeners: Array<(audio: AudioSamples) => void> = [];
  private tap: Promise<void> | null = null;
  private stopped: Promise<Blob> | null = null;

  constructor(
    private readonly display: MediaStream,
    private readonly microphone: MediaStream | null,
  ) {
    this.hasMicrophone = microphone !== null;

    // Mezcla con Web Audio: las dos fuentes van a un único destino que es lo que se graba.
    // No se conectan a los altavoces, así que no hay eco del micrófono.
    const destination = this.context.createMediaStreamDestination();
    const streams = [new MediaStream(display.getAudioTracks()), ...(microphone ? [microphone] : [])];
    this.sources = streams.map((stream) => this.context.createMediaStreamSource(stream));
    for (const source of this.sources) source.connect(destination);

    const mimeType = MediaRecorder.isTypeSupported(PREFERRED_MIME_TYPE) ? PREFERRED_MIME_TYPE : '';
    this.recorder = new MediaRecorder(destination.stream, mimeType ? { mimeType } : undefined);
    this.recorder.ondataavailable = (event) => {
      if (event.data.size > 0) this.chunks.push(event.data);
    };
    this.recorder.start(1000);

    // "Dejar de compartir" en la barra del navegador termina las pistas compartidas
    for (const track of display.getTracks()) {
      track.addEventListener('ended', () => this.interruptedListeners.forEach((listener) => listener()));
    }
  }

  onInterrupted(listener: () => void): void {
    this.interruptedListeners.push(listener);
  }

  onAudio(listener: (audio: AudioSamples) => void): Promise<void> {
    this.audioListeners.push(listener);
    this.tap ??= this.connectTap();
    return this.tap;
  }

  // Las mismas fuentes que se graban van también al procesador de los subtítulos. No tiene
  // salidas, así que no suena ni cambia lo que graba MediaRecorder.
  private async connectTap(): Promise<void> {
    const moduleUrl = URL.createObjectURL(new Blob([TAP_SOURCE], { type: 'text/javascript' }));
    try {
      await this.context.audioWorklet.addModule(moduleUrl);
    } finally {
      URL.revokeObjectURL(moduleUrl);
    }
    if (this.stopped) return;

    const tap = new AudioWorkletNode(this.context, TAP_NAME, {
      numberOfInputs: 1,
      numberOfOutputs: 0,
      // El micrófono y lo compartido se suman y se pasan a una sola pista
      channelCount: 1,
      channelCountMode: 'explicit',
      channelInterpretation: 'speakers',
    });
    const sampleRate = this.context.sampleRate;
    tap.port.onmessage = (event: MessageEvent<Float32Array>) => {
      const audio = { samples: event.data, sampleRate };
      this.audioListeners.forEach((listener) => listener(audio));
    };
    for (const source of this.sources) source.connect(tap);
  }

  stop(): Promise<Blob> {
    this.stopped ??= new Promise<Blob>((resolve) => {
      this.recorder.onstop = () => {
        stopTracks(this.display);
        if (this.microphone) stopTracks(this.microphone);
        void this.context.close();
        resolve(new Blob(this.chunks, { type: this.recorder.mimeType || 'audio/webm' }));
      };
      this.recorder.stop();
    });
    return this.stopped;
  }
}

function stopTracks(stream: MediaStream): void {
  stream.getTracks().forEach((track) => track.stop());
}
