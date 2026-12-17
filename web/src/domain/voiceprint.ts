import type { TranscriptSegment } from './meeting';

// La huella de voz de la reunión: la duración partida en tramos iguales y, en cada uno,
// cuánto se habló (palabras por segundo). Sirve para ver de un vistazo dónde hubo más
// conversación y saltar a ese momento de la transcripción.

export interface VoiceBar {
  startSeconds: number;
  endSeconds: number;
  /** De 0 (silencio) a 1 (el tramo en que más se habló). */
  intensity: number;
}

/** Como mucho maxBars tramos, y nunca de menos de 5 segundos. */
export function voiceprint(segments: TranscriptSegment[], durationSeconds: number | null, maxBars = 96): VoiceBar[] {
  const end = Math.max(durationSeconds ?? 0, segments.at(-1)?.endSeconds ?? 0);
  if (end <= 0 || segments.length === 0) return [];

  const count = Math.max(1, Math.min(maxBars, Math.floor(end / 5)));
  const width = end / count;
  const words = new Array<number>(count).fill(0);

  // Las palabras de cada segmento se reparten entre los tramos que ocupa
  for (const segment of segments) {
    const total = segment.text.trim().split(/\s+/).filter(Boolean).length;
    const length = Math.max(segment.endSeconds - segment.startSeconds, 0.1);
    for (let index = Math.floor(segment.startSeconds / width); index < count; index++) {
      const barStart = index * width;
      if (barStart >= segment.endSeconds) break;
      const overlap = Math.min(segment.endSeconds, barStart + width) - Math.max(segment.startSeconds, barStart);
      if (overlap > 0) words[index] = (words[index] ?? 0) + (total * overlap) / length;
    }
  }

  const max = Math.max(...words, 1);
  return words.map((value, index) => ({
    startSeconds: index * width,
    endSeconds: (index + 1) * width,
    intensity: value / max,
  }));
}
