import type { AudioWindow, CaptionWord } from '../../../domain/caption.js';

export interface CaptionTranscriber {
  /**
   * Transcribe una ventana corta de audio deprisa, con los tiempos de cada palabra.
   * prompt es el texto dicho justo antes. Lanza TranscriptionError (de transcriber.ts) si falla.
   */
  transcribeWindow(audio: AudioWindow, prompt: string): Promise<CaptionWord[]>;
}
