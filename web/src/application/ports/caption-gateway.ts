import type { CaptionWord } from '../../domain/live-captions';
import type { AudioSamples } from './audio-capture';

export interface CaptionGateway {
  /**
   * Transcribe una ventana corta de audio para los subtítulos en directo. previousText es lo dicho
   * justo antes. Los tiempos de las palabras van desde el principio de la ventana.
   */
  transcribe(audio: AudioSamples, previousText: string): Promise<CaptionWord[]>;
}
