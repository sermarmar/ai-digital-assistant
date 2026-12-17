// Subtítulos en directo: lo que se dice en una ventana corta de audio (unos segundos), palabra a
// palabra, mientras se graba. No se guardan; la transcripción de la reunión se hace al final con
// el audio completo, como siempre.

export interface CaptionWord {
  /** Segundos desde el principio de la ventana. */
  startSeconds: number;
  endSeconds: number;
  text: string;
}

/** Audio de una ventana corta, ya en memoria (pesa poco: unos cientos de KB). */
export interface AudioWindow {
  content: Uint8Array;
  filename: string;
  mimeType: string;
}

/** Whisper solo aprovecha un poco de texto anterior, y uno largo hace que repita frases. */
export const MAX_CAPTION_PROMPT_CHARS = 300;

/** Lo último que se dijo, cortado por un espacio para no empezar con media palabra. */
export function captionPrompt(previousText: string): string {
  const text = previousText.trim();
  if (text.length <= MAX_CAPTION_PROMPT_CHARS) return text;
  const tail = text.slice(-MAX_CAPTION_PROMPT_CHARS);
  const space = tail.indexOf(' ');
  return space === -1 ? tail : tail.slice(space + 1);
}
