// El cuaderno de una reunión, a la manera de Gemini Notebook: se le pueden hacer preguntas
// (con respuestas que citan la transcripción) y crear materiales a partir de ella (Studio).
// Las claves del contenido van en español porque son las del JSON que devuelve la IA.

/** Un momento de la transcripción en el que se apoya una respuesta. */
export interface Citation {
  /** "m:ss" desde el inicio, como ve la IA la transcripción (ver timestamp.ts). */
  minuto: string;
  /** Lo que se dice en ese momento, copiado de la transcripción. */
  texto: string;
}

export const CHAT_ROLES = ['usuario', 'asistente'] as const;
export type ChatRole = (typeof CHAT_ROLES)[number];

export interface ChatMessage {
  id: string;
  role: ChatRole;
  /** En las respuestas, cada cita va marcada como [1], [2]... según su posición en citations. */
  text: string;
  citations: Citation[];
  /** El modelo que contestó; null en las preguntas. */
  model: string | null;
  createdAt: Date;
}

// Lo que se puede crear desde Studio. La nota no la escribe la IA: es una respuesta del chat
// guardada o un texto propio.
export const STUDIO_KINDS = ['informe', 'faq', 'fichas', 'cuestionario', 'glosario', 'presentacion', 'infografia'] as const;
export type StudioKind = (typeof STUDIO_KINDS)[number];
export const NOTEBOOK_ITEM_KINDS = [...STUDIO_KINDS, 'nota'] as const;
export type NotebookItemKind = (typeof NOTEBOOK_ITEM_KINDS)[number];

/** Un minuto de la reunión al que se puede saltar, o null si no hay uno claro. */
type Minute = string | null;

/** Los dibujos que puede llevar cada bloque de una infografía (los pinta la web). */
export const INFOGRAPHIC_ICONS = [
  'decision',
  'tarea',
  'riesgo',
  'idea',
  'fecha',
  'persona',
  'sistema',
  'objetivo',
  'pregunta',
  'dinero',
] as const;
export type InfographicIcon = (typeof INFOGRAPHIC_ICONS)[number];

export interface NotebookContents {
  informe: {
    introduccion: string;
    secciones: { titulo: string; parrafos: string[] }[];
    conclusiones: string[];
  };
  faq: { preguntas: { pregunta: string; respuesta: string; minuto: Minute }[] };
  fichas: { fichas: { anverso: string; reverso: string; minuto: Minute }[] };
  cuestionario: {
    preguntas: {
      pregunta: string;
      opciones: string[];
      /** Posición de la opción buena, empezando en 0. */
      correcta: number;
      explicacion: string;
      minuto: Minute;
    }[];
  };
  glosario: { terminos: { termino: string; definicion: string; minuto: Minute }[] };
  presentacion: { diapositivas: { titulo: string; puntos: string[]; minuto: Minute }[] };
  /** La reunión en una página que se entiende de un vistazo. */
  infografia: {
    subtitulo: string;
    /** Datos para escribir en grande: números, fechas, plazos. */
    cifras: { valor: string; etiqueta: string; minuto: Minute }[];
    bloques: { titulo: string; texto: string; icono: InfographicIcon; minuto: Minute }[];
    /** Un plan o unas fases en orden; vacío si en la reunión no los hay. */
    pasos: { titulo: string; detalle: string }[];
    /** Una frase dicha tal cual en la reunión. */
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
  /** El modelo que lo escribió; null en las notas. */
  model: string | null;
  createdAt: Date;
}

export type NotebookItem = { [K in NotebookItemKind]: NotebookItemOf<K> }[NotebookItemKind];

/** Lo que se guarda: todo menos lo que pone el repositorio (id y fecha). */
export type NotebookItemDraft = { [K in NotebookItemKind]: Omit<NotebookItemOf<K>, 'id' | 'createdAt'> }[NotebookItemKind];

/**
 * Quita las marcas [n] que no corresponden a ninguna cita (la IA a veces numera de más),
 * para que la interfaz no pinte un botón que no lleva a ningún sitio.
 */
export function removeMissingCitationMarks(text: string, citationCount: number): string {
  return text.replace(/\s?\[(\d+)\]/g, (mark, number: string) => {
    const index = Number(number);
    return index >= 1 && index <= citationCount ? mark : '';
  });
}

/** El texto sin las marcas de cita, para pasárselo a la IA como conversación anterior. */
export function withoutCitationMarks(text: string): string {
  return text.replace(/\s?\[\d+\]/g, '');
}
