import type { AudioSamples } from '../application/ports/audio-capture';
import type { CaptionGateway } from '../application/ports/caption-gateway';
import type { CaptionWord } from '../domain/live-captions';
import { request } from './http-client';

// Si tarda más, el subtítulo ya no sirve: mejor fallar y probar con el audio siguiente
const TIMEOUT_MS = 40_000;

export class HttpCaptionGateway implements CaptionGateway {
  async transcribe(audio: AudioSamples, previousText: string): Promise<CaptionWord[]> {
    const form = new FormData();
    // Antes que el audio: la api lee los campos según llegan
    form.append('previousText', previousText);
    form.append('audio', toWav(audio), 'ventana.wav');
    const { words } = await request<{ words: CaptionWord[] }>('/live/captions', {
      method: 'POST',
      body: form,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    return words;
  }
}

// WAV de 16 bits sin comprimir: stt lo lee sin más y unos segundos pesan poco (en local da igual)
function toWav({ samples, sampleRate }: AudioSamples): Blob {
  const dataBytes = samples.length * 2;
  const view = new DataView(new ArrayBuffer(44 + dataBytes));
  const writeText = (offset: number, text: string) => {
    for (let index = 0; index < text.length; index++) view.setUint8(offset + index, text.charCodeAt(index));
  };

  writeText(0, 'RIFF');
  view.setUint32(4, 36 + dataBytes, true);
  writeText(8, 'WAVE');
  writeText(12, 'fmt ');
  view.setUint32(16, 16, true); // tamaño de este bloque
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // una pista
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // bytes por segundo
  view.setUint16(32, 2, true); // bytes por muestra
  view.setUint16(34, 16, true); // bits por muestra
  writeText(36, 'data');
  view.setUint32(40, dataBytes, true);
  for (let index = 0; index < samples.length; index++) {
    const sample = Math.max(-1, Math.min(1, samples[index] ?? 0));
    view.setInt16(44 + index * 2, sample * 0x7fff, true);
  }
  return new Blob([view.buffer], { type: 'audio/wav' });
}
