// Subtítulos en directo mientras se graba.
//
// Cada pocos segundos se manda a transcribir el audio que todavía no está confirmado, y cada
// respuesta es una hipótesis de lo que se ha dicho. El final de una hipótesis suele fallar (la
// última palabra puede estar a medias), así que solo se confirma lo que coincide con la hipótesis
// anterior: es el método LocalAgreement de whisper_streaming. Lo confirmado ya no cambia; lo
// demás se enseña resaltado, como "lo que se está diciendo", y puede corregirse.
//
// El audio confirmado deja de enviarse, así que cada ventana dura unos segundos y se solapa con
// la anterior solo en lo que aún está por confirmar.

export interface CaptionWord {
  /** Segundos desde que empezó la grabación (o desde el principio de la ventana, según quién lo dé). */
  startSeconds: number;
  endSeconds: number;
  text: string;
}

export interface CaptionTrack {
  confirmed: CaptionWord[];
  /** La última hipótesis, sin lo ya confirmado. Puede cambiar todavía. */
  tentative: CaptionWord[];
  /** Fin de la última palabra confirmada. */
  confirmedUntil: number;
}

export const EMPTY_TRACK: CaptionTrack = { confirmed: [], tentative: [], confirmedUntil: 0 };

/** Una ventana de audio ya transcrita, con los tiempos de las palabras desde el inicio de la grabación. */
export interface TranscribedWindow {
  startSeconds: number;
  endSeconds: number;
  words: CaptionWord[];
}

export interface WindowResult {
  track: CaptionTrack;
  /** Desde qué segundo hay que seguir enviando audio: lo anterior ya está confirmado o es silencio. */
  keepAudioFrom: number;
}

// A partir de aquí se deja de enviar lo confirmado. Whisper tarda más cuanto más larga es la
// ventana (en CPU, de 3 a 10 s de audio va de unos 2,5 a 4 s), y el contexto ya le llega como texto
const CONTEXT_SECONDS = 3;
// Si alguien habla sin parar y las hipótesis no llegan a coincidir, la ventana crecería sin límite:
// a partir de aquí se confirma todo menos las últimas palabras
const MAX_WINDOW_SECONDS = 10;
const WORDS_LEFT_WHEN_FORCED = 2;
// En silencio se guarda solo el último segundo, por si alguien empieza a hablar justo al final
const SILENCE_TAIL_SECONDS = 1;

/** Añade una ventana transcrita. last: es la última de la grabación y se confirma entera. */
export function addWindow(track: CaptionTrack, window: TranscribedWindow, last: boolean): WindowResult {
  const fresh = withoutRepeats(track, window.words);
  let agreed = commonPrefixLength(track.tentative, fresh);
  if (last) agreed = fresh.length;
  else if (window.endSeconds - window.startSeconds > MAX_WINDOW_SECONDS) {
    agreed = Math.max(agreed, fresh.length - WORDS_LEFT_WHEN_FORCED);
  }

  const newlyConfirmed = fresh.slice(0, agreed);
  const next: CaptionTrack = {
    confirmed: newlyConfirmed.length > 0 ? [...track.confirmed, ...newlyConfirmed] : track.confirmed,
    tentative: fresh.slice(agreed),
    confirmedUntil: newlyConfirmed.at(-1)?.endSeconds ?? track.confirmedUntil,
  };
  return { track: next, keepAudioFrom: keepAudioFrom(next, window) };
}

/** Al terminar, lo que quedaba por confirmar se queda como está. */
export function confirmAll(track: CaptionTrack): CaptionTrack {
  if (track.tentative.length === 0) return track;
  return {
    confirmed: [...track.confirmed, ...track.tentative],
    tentative: [],
    confirmedUntil: track.tentative.at(-1)?.endSeconds ?? track.confirmedUntil,
  };
}

function keepAudioFrom(track: CaptionTrack, window: TranscribedWindow): number {
  if (window.words.length === 0) return Math.max(window.startSeconds, window.endSeconds - SILENCE_TAIL_SECONDS);
  if (window.endSeconds - window.startSeconds > CONTEXT_SECONDS) {
    return Math.max(window.startSeconds, track.confirmedUntil);
  }
  return window.startSeconds;
}

/** Lo confirmado antes de un momento, como contexto para transcribir lo que viene después. */
export function textBefore(track: CaptionTrack, seconds: number, maxChars = 200): string {
  const words: string[] = [];
  let length = 0;
  for (let index = track.confirmed.length - 1; index >= 0 && length < maxChars; index--) {
    const word = track.confirmed[index];
    if (!word || word.endSeconds > seconds) continue;
    words.unshift(word.text);
    length += word.text.length + 1;
  }
  return words.join(' ');
}

// La ventana repite audio ya confirmado: se quitan las palabras que ya estaban, por tiempo y, si
// Whisper las ha situado un poco antes o después, comparando las últimas confirmadas con las primeras nuevas
function withoutRepeats(track: CaptionTrack, words: CaptionWord[]): CaptionWord[] {
  const fresh = words.filter((word) => word.startSeconds > track.confirmedUntil - 0.1);
  const first = fresh[0];
  if (!first || Math.abs(first.startSeconds - track.confirmedUntil) >= 1) return fresh;

  for (let n = Math.min(5, track.confirmed.length, fresh.length); n > 0; n--) {
    const tail = track.confirmed.slice(-n).map((word) => comparable(word.text)).join(' ');
    const head = fresh.slice(0, n).map((word) => comparable(word.text)).join(' ');
    if (tail === head) return fresh.slice(n);
  }
  return fresh;
}

function commonPrefixLength(previous: CaptionWord[], current: CaptionWord[]): number {
  let length = 0;
  while (
    length < previous.length &&
    length < current.length &&
    comparable(previous[length]?.text ?? '') === comparable(current[length]?.text ?? '')
  ) {
    length++;
  }
  return length;
}

// "Hola," y "hola" son la misma palabra: a veces cambian la puntuación o una mayúscula
function comparable(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^\p{L}\p{N}]/gu, '');
}

// --- Líneas para leer -----------------------------------------------------------------------

export interface CaptionLine {
  /** Posición de su primera palabra. No cambia, así que sirve de clave. */
  id: number;
  confirmed: string;
  /** Lo que todavía se está transcribiendo y puede cambiar. */
  pending: string;
}

const SENTENCE_END = /[.?!…]["»”)]*$/;
const CLAUSE_END = /[,;:]$/;
const PAUSE_SECONDS = 1.5;
// Pasado este largo, se corta en la siguiente coma; y si no la hay, como mucho en MAX_LINE_CHARS
const COMFORTABLE_LINE_CHARS = 60;
const MAX_LINE_CHARS = 160;

/** Las últimas líneas: una por frase, o antes si hay una pausa o la frase es muy larga. */
export function captionLines(track: CaptionTrack, maxLines: number): CaptionLine[] {
  const words = [
    ...track.confirmed.map((word) => ({ word, pending: false })),
    ...track.tentative.map((word) => ({ word, pending: true })),
  ];

  const lines: { id: number; confirmed: string[]; pending: string[]; length: number }[] = [];
  words.forEach(({ word, pending }, index) => {
    const previous = words[index - 1]?.word;
    let line = lines.at(-1);
    if (!line || (previous && breaksBetween(previous, word, line.length))) {
      line = { id: index, confirmed: [], pending: [], length: 0 };
      lines.push(line);
    }
    (pending ? line.pending : line.confirmed).push(word.text);
    line.length += word.text.length + 1;
  });

  return lines
    .slice(-maxLines)
    .map(({ id, confirmed, pending }) => ({ id, confirmed: confirmed.join(' '), pending: pending.join(' ') }));
}

function breaksBetween(previous: CaptionWord, next: CaptionWord, lineLength: number): boolean {
  if (SENTENCE_END.test(previous.text)) return true;
  if (next.startSeconds - previous.endSeconds >= PAUSE_SECONDS) return true;
  if (lineLength + next.text.length > MAX_LINE_CHARS) return true;
  return lineLength >= COMFORTABLE_LINE_CHARS && CLAUSE_END.test(previous.text);
}
