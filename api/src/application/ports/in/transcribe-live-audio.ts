import type { AudioWindow, CaptionWord } from '../../../domain/caption.js';

export interface TranscribeLiveAudioInput {
  audio: AudioWindow;
  /** Lo que se dijo justo antes de la ventana, para que la transcripción siga el hilo. */
  previousText?: string;
}

export interface TranscribeLiveAudioUseCase {
  /**
   * Las palabras de una ventana corta de audio, para los subtítulos en directo. No guarda nada.
   * Lanza EmptyAudioError si el audio está vacío y TranscriptionError si falla el servicio stt.
   */
  execute(input: TranscribeLiveAudioInput): Promise<CaptionWord[]>;
}
