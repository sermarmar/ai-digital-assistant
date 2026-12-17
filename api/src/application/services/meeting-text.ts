import { formatTimestamp } from '../../domain/timestamp.js';
import type { Transcript } from '../../domain/transcript.js';

// Cómo se le presenta la reunión a la IA, igual en el resumen, el chat y Studio

const dateFormatter = new Intl.DateTimeFormat('es-ES', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

/** Cada segmento de Whisper en una línea con su minuto: "[12:34] texto". */
export function toTimedText(transcript: Transcript): string {
  if (transcript.segments.length === 0) return transcript.text;
  return transcript.segments.map((segment) => `[${formatTimestamp(segment.startSeconds)}] ${segment.text}`).join('\n');
}

/**
 * "miércoles, 28 de octubre de 2026 (2026-10-28)". El día de la semana ayuda a la IA a
 * convertir "el viernes" en una fecha.
 */
export function describeDate(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  const isoDate = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  return `${dateFormatter.format(date)} (${isoDate})`;
}
