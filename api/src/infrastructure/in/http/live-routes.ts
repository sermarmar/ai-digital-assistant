import type { FastifyInstance } from 'fastify';
import type { TranscribeLiveAudioUseCase } from '../../../application/ports/in/transcribe-live-audio.js';
import type { AudioWindow } from '../../../domain/caption.js';

// Una ventana dura como mucho unos 15 s: en WAV de 16 bits a 48 kHz son menos de 2 MB
const MAX_WINDOW_BYTES = 8 * 1024 ** 2;

export function registerLiveRoutes(
  app: FastifyInstance,
  useCases: { transcribeLiveAudio: TranscribeLiveAudioUseCase },
): void {
  // Subtítulos en directo mientras se graba: multipart/form-data con "previousText" (opcional, lo
  // dicho justo antes) y la ventana de audio en "audio" (después, porque los campos se leen según
  // llegan). Responde con las palabras y sus tiempos desde el principio de la ventana. No guarda nada.
  // logLevel: llega una petición cada pocos segundos y, si no, llenarían la terminal
  app.post('/live/captions', { logLevel: 'warn' }, async (request, reply) => {
    let previousText = '';
    let audio: AudioWindow | undefined;
    for await (const part of request.parts({ limits: { fileSize: MAX_WINDOW_BYTES, files: 1 } })) {
      if (part.type === 'field') {
        if (part.fieldname === 'previousText') previousText = String(part.value);
      } else if (part.fieldname === 'audio') {
        // toBuffer lanza RequestFileTooLargeError si pasa del límite
        audio = { content: await part.toBuffer(), filename: part.filename, mimeType: part.mimetype };
      } else {
        part.file.resume();
      }
    }
    if (!audio) {
      return reply.status(400).send({ error: 'Falta la ventana de audio (campo "audio").' });
    }
    return { words: await useCases.transcribeLiveAudio.execute({ audio, previousText }) };
  });
}
