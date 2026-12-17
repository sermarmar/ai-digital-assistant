import { captionPrompt, type CaptionWord } from '../../domain/caption.js';
import { EmptyAudioError } from '../../domain/errors.js';
import type { TranscribeLiveAudioInput, TranscribeLiveAudioUseCase } from '../ports/in/transcribe-live-audio.js';
import type { CaptionTranscriber } from '../ports/out/caption-transcriber.js';

// Subtítulos en directo: solo pasa la ventana a stt. No se guarda nada (ni el audio ni el texto)
export class TranscribeLiveAudio implements TranscribeLiveAudioUseCase {
  constructor(private readonly transcriber: CaptionTranscriber) {}

  async execute({ audio, previousText = '' }: TranscribeLiveAudioInput): Promise<CaptionWord[]> {
    if (audio.content.byteLength === 0) throw new EmptyAudioError();
    return this.transcriber.transcribeWindow(audio, captionPrompt(previousText));
  }
}
