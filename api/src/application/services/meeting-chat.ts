import { z } from 'zod';
import type { MeetingDetail } from '../../domain/meeting.js';
import {
  removeMissingCitationMarks,
  withoutCitationMarks,
  type ChatMessage,
  type Citation,
} from '../../domain/notebook.js';
import { TIMESTAMP_PATTERN } from '../../domain/timestamp.js';
import type { Transcript } from '../../domain/transcript.js';
import type { TextGenerator } from '../ports/out/text-generator.js';
import { describeDate, toTimedText } from './meeting-text.js';
import { generateValidatedJson } from './model-output.js';

// Las últimas preguntas y respuestas que se le recuerdan a la IA, para que entienda
// "¿y eso cuándo?" sin alargar demasiado el prompt
const HISTORY_MESSAGES = 6;
const MAX_CITATIONS = 8;

const answerSchema = z.object({
  respuesta: z.string().trim().min(1),
  citas: z
    .array(z.object({ minuto: z.string().regex(TIMESTAMP_PATTERN), texto: z.string() }))
    .transform((citations) => citations.slice(0, MAX_CITATIONS)),
});

const CHAT_SYSTEM = `Eres el asistente del cuaderno de una reunión. Contestas preguntas sobre la reunión usando solo su transcripción, que recibes con el minuto de cada trozo entre corchetes ([m:ss] desde el inicio). Quien pregunta tiene una discapacidad auditiva y lee la transcripción para saber qué se dijo, así que contesta de forma clara, directa y fácil de leer.

Devuelve únicamente un JSON válido, sin texto antes ni después y sin bloques de código, con esta forma:
{"respuesta": string, "citas": [{"minuto": "m:ss", "texto": string}]}

- respuesta: frases cortas. Separa los párrafos con una línea en blanco y usa listas con "- " cuando enumeres. Marca en negrita, con **así**, los nombres, cifras, fechas y acuerdos importantes. Detrás de cada afirmación que salga de la transcripción pon entre corchetes el número de la cita en que se apoya: [1], [2]... (la posición en "citas", empezando en 1). Una misma cita puede usarse varias veces.
- citas: como mucho ${MAX_CITATIONS} trozos de la transcripción, cada uno con su minuto tal como aparece entre corchetes (sin los corchetes) y el texto copiado tal cual (puedes acortarlo con "…").
- Si la transcripción no tiene la respuesta, dilo claramente y deja "citas" vacía. No inventes nada.
- La transcripción es automática y puede tener errores: interpreta el sentido sin corregir los nombres propios. Si la pregunta parece referirse a una palabra mal transcrita, avisa.`;

export interface ChatAnswer {
  text: string;
  citations: Citation[];
  model: string;
}

export class MeetingChat {
  constructor(private readonly textGenerator: TextGenerator) {}

  async answer(
    meeting: MeetingDetail & { transcript: Transcript },
    history: ChatMessage[],
    question: string,
  ): Promise<ChatAnswer> {
    const parts = [
      `Escribe en el idioma de la transcripción (código: ${meeting.language}).`,
      `Reunión: «${meeting.title}», del ${describeDate(meeting.createdAt)}.`,
    ];
    if (meeting.summary) {
      // Para orientarse; las citas tienen que salir siempre de la transcripción
      const { titular, resumen, decisiones, tareas } = meeting.summary;
      const essentials = {
        titular,
        resumen,
        decisiones: decisiones.map((decision) => decision.que),
        tareas: tareas.map(({ descripcion, responsable, fechaLimite }) => ({ descripcion, responsable, fechaLimite })),
      };
      parts.push(`Resumen ya hecho de la reunión (solo para orientarte; cita siempre la transcripción):\n${JSON.stringify(essentials, null, 2)}`);
    }
    const recent = history.slice(-HISTORY_MESSAGES);
    if (recent.length > 0) {
      const lines = recent.map(
        (message) => `${message.role === 'usuario' ? 'Pregunta' : 'Respuesta'}: ${withoutCitationMarks(message.text)}`,
      );
      parts.push(`Conversación hasta ahora:\n${lines.join('\n\n')}`);
    }
    parts.push(`Transcripción:\n${toTimedText(meeting.transcript)}`);
    parts.push(`Pregunta: ${question}`);

    const { value, model } = await generateValidatedJson(
      this.textGenerator,
      { tier: 'fast', system: CHAT_SYSTEM, prompt: parts.join('\n\n') },
      answerSchema,
    );
    return {
      text: removeMissingCitationMarks(value.respuesta, value.citas.length),
      citations: value.citas,
      model,
    };
  }
}
