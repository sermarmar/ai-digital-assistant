import { FormData, fetch } from 'undici';
import { z } from 'zod';
import type { CaptionTranscriber } from '../../../application/ports/out/caption-transcriber.js';
import { TranscriptionError } from '../../../application/ports/out/transcriber.js';
import type { AudioWindow, CaptionWord } from '../../../domain/caption.js';

// Una ventana de unos segundos tarda 2 o 3 s en CPU. Si tarda mucho más, el subtítulo ya llegaría
// tarde: mejor fallar y que la web lo intente con el audio siguiente.
const TIMEOUT_MS = 30_000;

// Respuesta de POST /transcribe-window del servicio stt
const windowResponseSchema = z.object({
  words: z.array(z.object({ startSeconds: z.number(), endSeconds: z.number(), text: z.string() })),
});
const errorResponseSchema = z.object({ error: z.string() });

export class SttCaptionTranscriber implements CaptionTranscriber {
  constructor(private readonly baseUrl: string) {}

  async transcribeWindow(audio: AudioWindow, prompt: string): Promise<CaptionWord[]> {
    const form = new FormData();
    if (prompt) form.append('prompt', prompt);
    // La copia (unos cientos de KB) es para Blob, que no admite memoria compartida entre hilos
    form.append('audio', new Blob([new Uint8Array(audio.content)], { type: audio.mimeType }), audio.filename);

    let response;
    try {
      response = await fetch(new URL('/transcribe-window', this.baseUrl), {
        method: 'POST',
        body: form,
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (error) {
      const timedOut = error instanceof DOMException && error.name === 'TimeoutError';
      throw new TranscriptionError(
        timedOut
          ? 'El servicio de transcripción está tardando demasiado en los subtítulos.'
          : 'No se ha podido conectar con el servicio de transcripción.',
        { cause: error },
      );
    }

    const body: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      const sttError = errorResponseSchema.safeParse(body);
      throw new TranscriptionError(
        sttError.success
          ? sttError.data.error
          : `El servicio de transcripción ha respondido con el error ${response.status}.`,
      );
    }
    return windowResponseSchema.parse(body).words;
  }
}
