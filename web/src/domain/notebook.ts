// El cuaderno de una reunión (mismo modelo que el dominio de api): preguntarle y crear
// materiales a partir de ella. Las claves del contenido van en español, como las devuelve la IA.

import type { Summary } from './meeting';

/** Un momento de la transcripción en el que se apoya una respuesta. */
export interface Citation {
  /** "m:ss" desde el inicio (ver timestamp.ts). */
  minuto: string;
  texto: string;
}

export type ChatRole = 'usuario' | 'asistente';

export interface ChatMessage {
  id: string;
  role: ChatRole;
  /** En las respuestas, cada cita va marcada como [1], [2]... según su posición en citations. */
  text: string;
  citations: Citation[];
  model: string | null;
  createdAt: Date;
}

export const STUDIO_KINDS = ['presentacion', 'infografia', 'informe', 'fichas', 'cuestionario', 'faq', 'glosario'] as const;
export type StudioKind = (typeof STUDIO_KINDS)[number];
export type NotebookItemKind = StudioKind | 'nota';

type Minute = string | null;

/** Los dibujos que puede llevar cada bloque de una infografía. */
export type InfographicIcon =
  | 'decision'
  | 'tarea'
  | 'riesgo'
  | 'idea'
  | 'fecha'
  | 'persona'
  | 'sistema'
  | 'objetivo'
  | 'pregunta'
  | 'dinero';

export interface NotebookContents {
  informe: {
    introduccion: string;
    secciones: { titulo: string; parrafos: string[] }[];
    conclusiones: string[];
  };
  faq: { preguntas: { pregunta: string; respuesta: string; minuto: Minute }[] };
  fichas: { fichas: { anverso: string; reverso: string; minuto: Minute }[] };
  cuestionario: {
    preguntas: { pregunta: string; opciones: string[]; correcta: number; explicacion: string; minuto: Minute }[];
  };
  glosario: { terminos: { termino: string; definicion: string; minuto: Minute }[] };
  presentacion: { diapositivas: { titulo: string; puntos: string[]; minuto: Minute }[] };
  infografia: {
    subtitulo: string;
    cifras: { valor: string; etiqueta: string; minuto: Minute }[];
    bloques: { titulo: string; texto: string; icono: InfographicIcon; minuto: Minute }[];
    pasos: { titulo: string; detalle: string }[];
    cita: { texto: string; minuto: Minute } | null;
    conclusion: string;
  };
  nota: { texto: string; citas: Citation[] };
}

interface NotebookItemOf<K extends NotebookItemKind> {
  id: string;
  kind: K;
  title: string;
  content: NotebookContents[K];
  model: string | null;
  createdAt: Date;
}

export type NotebookItem = { [K in NotebookItemKind]: NotebookItemOf<K> }[NotebookItemKind];

// --- Texto de las respuestas -------------------------------------------------------------
// La IA contesta con párrafos separados por una línea en blanco, listas con "- ", negritas
// con **así** y citas como [1]. Se convierte en bloques para pintarlo sin usar HTML.

export type Inline =
  | { type: 'text'; text: string }
  | { type: 'bold'; text: string }
  /** number empieza en 1, como en el texto. */
  | { type: 'citation'; number: number };

export type RichBlock = { type: 'paragraph'; inlines: Inline[] } | { type: 'list'; items: Inline[][] };

export function parseRichText(text: string): RichBlock[] {
  const blocks: RichBlock[] = [];
  for (const chunk of text.trim().split(/\n\s*\n/)) {
    const lines = chunk.split('\n').map((line) => line.trim()).filter(Boolean);
    if (lines.length === 0) continue;
    const isList = lines.every((line) => /^([-*•]|\d+[.)])\s+/.test(line));
    if (isList) {
      blocks.push({ type: 'list', items: lines.map((line) => parseInlines(line.replace(/^([-*•]|\d+[.)])\s+/, ''))) });
    } else {
      blocks.push({ type: 'paragraph', inlines: parseInlines(lines.join(' ')) });
    }
  }
  return blocks;
}

function parseInlines(text: string): Inline[] {
  const inlines: Inline[] = [];
  const pattern = /\*\*(.+?)\*\*|\s?\[(\d+)\]/g;
  let last = 0;
  for (const match of text.matchAll(pattern)) {
    const index = match.index ?? 0;
    if (index > last) inlines.push({ type: 'text', text: text.slice(last, index) });
    if (match[1] !== undefined) inlines.push({ type: 'bold', text: match[1] });
    else inlines.push({ type: 'citation', number: Number(match[2]) });
    last = index + match[0].length;
  }
  if (last < text.length) inlines.push({ type: 'text', text: text.slice(last) });
  return inlines;
}

/** El texto tal cual se leería, sin marcas: para copiarlo. */
export function plainText(text: string): string {
  return text.replace(/\*\*(.+?)\*\*/g, '$1').replace(/\s?\[\d+\]/g, '');
}

// --- Preguntas sugeridas -----------------------------------------------------------------

/**
 * Tres preguntas para empezar, sacadas del resumen: lo que suele perderse quien no oye bien
 * la reunión (qué se decidió, qué le toca hacer y de qué se habló en algún tema concreto).
 */
export function suggestedQuestions(summary: Summary | null): string[] {
  const questions = ['¿Qué se decidió y por qué?', '¿Qué tareas quedan pendientes y quién las hace?'];
  const topic = summary?.temas[0]?.nombre ?? summary?.palabrasClave[0];
  questions.push(topic ? `¿Qué se dijo exactamente sobre ${lowerFirst(topic)}?` : '¿Cuáles son los próximos pasos?');
  return questions;
}

function lowerFirst(text: string): string {
  // Las siglas ("API", "QA") se dejan como están
  if (/^[A-ZÁÉÍÓÚÑ]{2}/.test(text)) return text;
  return text.charAt(0).toLowerCase() + text.slice(1);
}

/** Título de la nota que guarda una respuesta: la pregunta, acortada si es muy larga. */
export function noteTitleFrom(question: string): string {
  const clean = question.trim().replace(/\s+/g, ' ');
  return clean.length <= 80 ? clean : `${clean.slice(0, 77).trimEnd()}…`;
}
