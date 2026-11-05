import { z } from 'zod';
import type { MeetingDetail } from '../../domain/meeting.js';
import { TASK_PRIORITIES, TRAFFIC_LIGHT_STATES, type Summary } from '../../domain/summary.js';
import { formatTimestamp, TIMESTAMP_PATTERN } from '../../domain/timestamp.js';
import type { Transcript } from '../../domain/transcript.js';
import type { TextGenerator } from '../ports/out/text-generator.js';
import { generateValidatedJson } from './model-output.js';

// Por debajo de este tamaño la transcripción va entera a Sonnet en una sola llamada.
// Por encima se trocea, Haiku analiza cada trozo y Sonnet une los análisis parciales.
const SINGLE_PASS_MAX_CHARS = 20_000; // ~25 minutos de conversación
const CHUNK_CHARS = 15_000;
const CHUNK_OVERLAP_CHARS = 1_000;

const timestamp = z.string().regex(TIMESTAMP_PATTERN);
const textList = z.array(z.string());

const summaryContentSchema = z.object({
  titular: z.string(),
  // Se piden 3; si vienen más, sobran
  palabrasClave: textList.transform((words) => words.slice(0, 3)),
  semaforo: z.object({ estado: z.enum(TRAFFIC_LIGHT_STATES), motivo: z.string() }),
  resumen: z.string(),
  decisiones: z.array(
    z.object({
      que: z.string(),
      porQue: z.string().nullable(),
      alternativasDescartadas: textList,
      quienDecide: z.string().nullable(),
    }),
  ),
  tareas: z.array(
    z.object({
      descripcion: z.string(),
      responsable: z.string().nullable(),
      fechaLimite: z.iso.date().nullable(),
      prioridad: z.enum(TASK_PRIORITIES),
      contexto: z.string().nullable(),
      minuto: timestamp.nullable(),
    }),
  ),
  temas: z.array(z.object({ nombre: z.string(), desde: timestamp.nullable(), hasta: timestamp.nullable() })),
  temasAbiertos: textList,
  bloqueos: textList,
  riesgos: textList,
  momentosClave: z.array(z.object({ minuto: timestamp, texto: z.string() })),
  cambios: z.object({ avances: textList, retrasos: textList, repetidos: textList }).nullable(),
});
type SummaryContent = z.infer<typeof summaryContentSchema>;

const JSON_SHAPE = `{
  "titular": string,
  "palabrasClave": string[],
  "semaforo": {"estado": "verde" | "amarillo" | "rojo", "motivo": string},
  "resumen": string,
  "decisiones": [{"que": string, "porQue": string | null, "alternativasDescartadas": string[], "quienDecide": string | null}],
  "tareas": [{"descripcion": string, "responsable": string | null, "fechaLimite": "AAAA-MM-DD" | null, "prioridad": "alta" | "media" | "baja", "contexto": string | null, "minuto": "m:ss" | null}],
  "temas": [{"nombre": string, "desde": "m:ss" | null, "hasta": "m:ss" | null}],
  "temasAbiertos": string[],
  "bloqueos": string[],
  "riesgos": string[],
  "momentosClave": [{"minuto": "m:ss", "texto": string}],
  "cambios": {"avances": string[], "retrasos": string[], "repetidos": string[]} | null
}`;

const CHANGES_RULE = `- cambios: si se incluye la reunión anterior de la misma serie, compárala con esta. En avances, lo que entonces estaba pendiente o abierto y ahora ha avanzado o se ha cerrado; en retrasos, lo que se esperaba y no se ha hecho o se ha aplazado; en repetidos, los problemas o temas que vuelven a salir. Si no se incluye la reunión anterior, null.`;

function fieldRules(changesRule: string): string {
  return `Qué va en cada clave:
- titular: una sola frase corta, de 12 palabras como mucho y sin dos puntos, con lo más importante de la reunión para quien solo tiene 10 segundos. No enumeres temas. Por ejemplo: «La migración avanza, pero falta el visto bueno de seguridad».
- palabrasClave: exactamente 3 palabras o expresiones muy cortas.
- semaforo: "verde" si todo avanza sin problemas, "amarillo" si hay algo que pide atención (retrasos, dudas, riesgos) y "rojo" si algo importante está bloqueado. En motivo, una frase corta que lo justifique.
- resumen: de 3 a 6 frases.
- decisiones: solo lo que quedó decidido. porQue y quienDecide son null si no se dijeron; alternativasDescartadas es [] si no se mencionaron.
- tareas: descripcion empieza por un verbo. responsable es null si no está claro. fechaLimite en formato AAAA-MM-DD, calculada a partir de la fecha de la reunión cuando se dice algo como "el viernes" o "la semana que viene"; null si no se dijo. prioridad según la urgencia que se le dio ("media" si no se dijo nada). contexto es una frase sobre por qué hace falta, o null. minuto es el del trozo de la transcripción en que se acordó.
- temas: los temas tratados, en orden, con el minuto en que se empieza (desde) y se deja (hasta) de hablar de cada uno.
- temasAbiertos: preguntas o asuntos que quedan sin resolver.
- bloqueos: lo que impide avanzar ahora mismo.
- riesgos: lo que podría salir mal más adelante.
- momentosClave: de 3 a 8 momentos importantes (una decisión, un acuerdo, un problema), cada uno con su minuto y una frase corta.
${changesRule}
Los minutos van en el mismo formato que en la transcripción (m:ss, sin corchetes). Usa listas vacías cuando no haya nada que poner.`;
}

const SUMMARY_SYSTEM = `Eres un asistente que analiza reuniones. Recibes la transcripción de una reunión, con el minuto de cada trozo entre corchetes ([m:ss] desde el inicio), y devuelves únicamente un JSON válido, sin texto antes ni después y sin bloques de código, con esta forma:
${JSON_SHAPE}
${fieldRules(CHANGES_RULE)}
No inventes datos que no estén en la transcripción. La transcripción es automática y puede tener errores; interpreta el sentido sin corregir nombres propios.`;

const CHUNK_SYSTEM = `Eres un asistente que analiza reuniones largas por partes. Recibes un fragmento de una transcripción, con el minuto de cada trozo entre corchetes ([m:ss] desde el inicio de la reunión), y devuelves únicamente un JSON válido, sin texto antes ni después y sin bloques de código, con esta forma:
${JSON_SHAPE}
${fieldRules('- cambios: siempre null.')}
Analiza solo lo que aparece en el fragmento. No inventes datos.`;

const MERGE_SYSTEM = `Eres un asistente que analiza reuniones. Recibes, en JSON, los análisis parciales de fragmentos consecutivos de una misma reunión. Combínalos en un único JSON válido, sin texto antes ni después y sin bloques de código, con esta forma:
${JSON_SHAPE}
${fieldRules(CHANGES_RULE)}
Elimina duplicados (los fragmentos se solapan un poco) y mantén el orden de la reunión. Si un tema sale en varios fragmentos, déjalo una sola vez, con el primer desde y el último hasta. El titular, las palabras clave y el semáforo son los de la reunión entera. No añadas nada que no esté en los análisis parciales, salvo los cambios respecto a la reunión anterior.`;

const dateFormatter = new Intl.DateTimeFormat('es-ES', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

export interface SummarizeInput {
  transcript: Transcript;
  language: string;
  /** Para convertir en fechas los plazos que se dicen de palabra ("el viernes"). */
  meetingDate: Date;
  /** Reunión anterior de la misma serie, si la hay, para rellenar "cambios". */
  previous: Pick<MeetingDetail, 'title' | 'createdAt' | 'summary'> | null;
}

export class MeetingSummarizer {
  constructor(
    private readonly textGenerator: TextGenerator,
    private readonly models: { fast: string; main: string },
  ) {}

  async summarize({ transcript, language, meetingDate, previous }: SummarizeInput): Promise<Summary> {
    const timedText = toTimedText(transcript);
    const basics = [
      `Escribe todos los textos del JSON en el idioma de la transcripción (código: ${language}).`,
      `Fecha de la reunión: ${describeDate(meetingDate)}.`,
    ].join('\n');
    // La reunión anterior solo hace falta en el paso que da el resultado final
    const previousSummary = previous?.summary ?? null;
    const context = previous && previousSummary
      ? `${basics}\n\n${describePrevious(previous.title, previous.createdAt, previousSummary)}`
      : basics;

    let content: SummaryContent;
    if (timedText.length <= SINGLE_PASS_MAX_CHARS) {
      content = await this.ask(this.models.main, SUMMARY_SYSTEM, `${context}\n\nTranscripción:\n${timedText}`);
    } else {
      const chunks = splitIntoChunks(timedText);
      const partials: SummaryContent[] = [];
      // De uno en uno, para no gastar los límites de la suscripción en ráfaga
      for (const [index, chunk] of chunks.entries()) {
        partials.push(
          await this.ask(this.models.fast, CHUNK_SYSTEM, `${basics}\n\nFragmento ${index + 1} de ${chunks.length}:\n${chunk}`),
        );
      }
      content = await this.ask(
        this.models.main,
        MERGE_SYSTEM,
        `${context}\n\nAnálisis parciales:\n${JSON.stringify(partials, null, 2)}`,
      );
    }

    // Sin reunión anterior no hay nada con lo que comparar, diga lo que diga Claude
    return {
      ...content,
      cambios: previousSummary ? content.cambios : null,
      toneVersions: {},
      model: this.models.main,
    };
  }

  private ask(model: string, system: string, prompt: string): Promise<SummaryContent> {
    return generateValidatedJson(this.textGenerator, { model, system, prompt }, summaryContentSchema);
  }
}

// Cada segmento de Whisper en una línea con su minuto: "[12:34] texto"
function toTimedText(transcript: Transcript): string {
  if (transcript.segments.length === 0) return transcript.text;
  return transcript.segments.map((segment) => `[${formatTimestamp(segment.startSeconds)}] ${segment.text}`).join('\n');
}

// "miércoles, 28 de octubre de 2026 (2026-10-28)". El día de la semana ayuda a Claude
// a convertir "el viernes" en una fecha.
function describeDate(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  const isoDate = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  return `${dateFormatter.format(date)} (${isoDate})`;
}

// Solo lo que sirve para comparar, para no alargar el prompt
function describePrevious(title: string, createdAt: Date, summary: Summary): string {
  const essentials = {
    resumen: summary.resumen,
    decisiones: summary.decisiones.map((decision) => decision.que),
    tareas: summary.tareas.map(({ descripcion, responsable, fechaLimite }) => ({ descripcion, responsable, fechaLimite })),
    temasAbiertos: summary.temasAbiertos,
    bloqueos: summary.bloqueos,
    riesgos: summary.riesgos,
  };
  return `Reunión anterior de la misma serie («${title}», ${describeDate(createdAt)}), para rellenar "cambios":\n${JSON.stringify(essentials, null, 2)}`;
}

// Corta en trozos de CHUNK_CHARS con un pequeño solape, sin partir líneas (cada una lleva su minuto)
function splitIntoChunks(text: string): string[] {
  const chunks: string[] = [];
  let start = 0;
  while (start < text.length) {
    let end = Math.min(start + CHUNK_CHARS, text.length);
    if (end < text.length) {
      const lastLineBreak = text.lastIndexOf('\n', end);
      if (lastLineBreak > start) end = lastLineBreak;
    }
    chunks.push(text.slice(start, end).trim());
    if (end === text.length) break;
    // El trozo siguiente empieza a principio de línea, un poco antes de donde acaba este
    const overlapStart = text.indexOf('\n', end - CHUNK_OVERLAP_CHARS);
    start = overlapStart > start && overlapStart < end ? overlapStart + 1 : end;
  }
  return chunks;
}
