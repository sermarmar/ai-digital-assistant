import { z } from 'zod';
import type { MeetingDetail } from '../../domain/meeting.js';
import { INFOGRAPHIC_ICONS, type NotebookContents, type NotebookItemDraft, type StudioKind } from '../../domain/notebook.js';
import { TIMESTAMP_PATTERN } from '../../domain/timestamp.js';
import type { Transcript } from '../../domain/transcript.js';
import type { TextGenerator } from '../ports/out/text-generator.js';
import { describeDate, toTimedText } from './meeting-text.js';
import { generateValidatedJson } from './model-output.js';

// Un minuto mal escrito no invalida todo el material: se queda sin minuto
const minuto = z.string().regex(TIMESTAMP_PATTERN).nullable().catch(null);
const text = z.string().trim().min(1);

interface KindSpec<K extends StudioKind> {
  schema: z.ZodType<NotebookContents[K]>;
  shape: string;
  rules: string;
}

const SPECS: { [K in StudioKind]: KindSpec<K> } = {
  informe: {
    schema: z.object({
      introduccion: text,
      secciones: z.array(z.object({ titulo: text, parrafos: z.array(text).min(1) })).min(1),
      conclusiones: z.array(text),
    }),
    shape: `{"titulo": string, "introduccion": string, "secciones": [{"titulo": string, "parrafos": string[]}], "conclusiones": string[]}`,
    rules: `Es un documento informativo para quien no pudo seguir la reunión.
- introduccion: de 2 a 3 frases con el contexto y el propósito de la reunión.
- secciones: de 3 a 6, en el orden en que se habló, cada una con un título corto y de 1 a 3 párrafos breves.
- conclusiones: de 3 a 5 puntos con lo que hay que recordar (decisiones, plazos, pendientes).`,
  },
  faq: {
    schema: z.object({
      preguntas: z.array(z.object({ pregunta: text, respuesta: text, minuto })).min(1),
    }),
    shape: `{"titulo": string, "preguntas": [{"pregunta": string, "respuesta": string, "minuto": "m:ss" | null}]}`,
    rules: `Son las preguntas frecuentes que se haría alguien que no oyó bien la reunión.
- preguntas: de 6 a 10, de lo más importante a lo menos. Cada respuesta, de 1 a 3 frases; minuto, el momento en que se habla de ello.`,
  },
  fichas: {
    schema: z.object({
      fichas: z.array(z.object({ anverso: text, reverso: text, minuto })).min(1),
    }),
    shape: `{"titulo": string, "fichas": [{"anverso": string, "reverso": string, "minuto": "m:ss" | null}]}`,
    rules: `Son tarjetas didácticas para repasar la reunión.
- fichas: de 8 a 14. En el anverso, una pregunta o un concepto de 12 palabras como mucho; en el reverso, la respuesta en 1 o 2 frases. minuto, el momento en que se dice.`,
  },
  cuestionario: {
    schema: z.object({
      preguntas: z
        .array(
          z
            .object({
              pregunta: text,
              opciones: z.array(text).min(2).max(6),
              correcta: z.number().int().min(0),
              explicacion: text,
              minuto,
            })
            .refine((question) => question.correcta < question.opciones.length, {
              message: 'correcta tiene que ser la posición de una de las opciones',
            }),
        )
        .min(1),
    }),
    shape: `{"titulo": string, "preguntas": [{"pregunta": string, "opciones": string[], "correcta": number, "explicacion": string, "minuto": "m:ss" | null}]}`,
    rules: `Es un cuestionario de opción múltiple para comprobar que se ha entendido la reunión.
- preguntas: de 6 a 10, sobre lo que se dijo, se decidió y quedó pendiente.
- opciones: 4 respuestas plausibles y de longitud parecida; solo una correcta.
- correcta: la posición de la buena en opciones, empezando en 0. Reparte la posición de la buena entre las preguntas.
- explicacion: una frase que diga por qué es la correcta. minuto, el momento en que se dice.`,
  },
  glosario: {
    schema: z.object({
      terminos: z.array(z.object({ termino: text, definicion: text, minuto })).min(1),
    }),
    shape: `{"titulo": string, "terminos": [{"termino": string, "definicion": string, "minuto": "m:ss" | null}]}`,
    rules: `Es un glosario para seguir la reunión leyendo: los términos que, si no se conocen o no se oyen bien, impiden entenderla.
- terminos: de 6 a 20, en orden alfabético. Siglas, términos técnicos, nombres de sistemas, proyectos, herramientas, equipos y personas.
- definicion: 1 o 2 frases con lo que significa en esta reunión. Si no se explica, lo que se deduce del contexto, y dilo así. Si sospechas que la transcripción ha escrito mal el término, avísalo y di cuál crees que es.
- minuto: la primera vez que sale.`,
  },
  presentacion: {
    schema: z.object({
      diapositivas: z.array(z.object({ titulo: text, puntos: z.array(text).max(4), minuto })).min(2),
    }),
    shape: `{"titulo": string, "diapositivas": [{"titulo": string, "puntos": string[], "minuto": "m:ss" | null}]}`,
    rules: `Es una presentación que cuenta la reunión de principio a fin para leerla en un par de minutos.
- diapositivas: de 5 a 8. La primera dice de qué va la reunión; las del medio, lo que se habló y se decidió, en orden; la última, lo que queda pendiente y quién lo hace.
- Cada diapositiva lleva un título de 8 palabras como mucho y de 1 a 3 puntos de 12 palabras como mucho. minuto, el momento en que empieza a hablarse de ello.`,
  },
  infografia: {
    schema: z.object({
      subtitulo: text,
      cifras: z.array(z.object({ valor: text, etiqueta: text, minuto })).max(6),
      bloques: z
        .array(z.object({ titulo: text, texto: text, icono: z.enum(INFOGRAPHIC_ICONS).catch('idea'), minuto }))
        .min(2)
        .max(8),
      // Si viene algo raro, mejor sin pasos ni cita que repetir toda la infografía
      pasos: z.array(z.object({ titulo: text, detalle: z.string().trim() })).max(6).catch([]),
      cita: z.object({ texto: text, minuto }).nullable().catch(null),
      conclusion: text,
    }),
    shape: `{"titulo": string, "subtitulo": string, "cifras": [{"valor": string, "etiqueta": string, "minuto": "m:ss" | null}], "bloques": [{"titulo": string, "texto": string, "icono": string, "minuto": "m:ss" | null}], "pasos": [{"titulo": string, "detalle": string}], "cita": {"texto": string, "minuto": "m:ss" | null} | null, "conclusion": string}`,
    rules: `Es una infografía: la reunión en una sola página que se entiende de un vistazo, con muy poco texto.
- subtitulo: la idea principal en una frase de 20 palabras como mucho.
- cifras: de 2 a 4 datos que se puedan escribir en grande, sacados de la reunión: cantidades, fechas, plazos, número de decisiones o de equipos. valor, 12 caracteres como mucho (por ejemplo "5", "junio 2027", "2 fases"); etiqueta, 6 palabras como mucho. Si no hay tantos datos, pon menos; nunca inventes una cifra.
- bloques: de 3 a 6 ideas clave en orden de importancia, cada una con un título de 5 palabras como mucho, un texto de 20 palabras como mucho y el icono que mejor le vaya de esta lista: ${INFOGRAPHIC_ICONS.join(', ')}.
- pasos: si en la reunión hay un plan, unas fases o unos pasos en orden, de 3 a 5 (título de 4 palabras como mucho y detalle de 12 palabras como mucho). Si no los hay, una lista vacía.
- cita: una frase dicha tal cual en la reunión (copiada de la transcripción, 25 palabras como mucho) que la resuma bien, con su minuto; null si no hay una buena.
- conclusion: lo que queda pendiente o el siguiente paso, en una frase.`,
  },
};

function studioSystem(spec: KindSpec<StudioKind>): string {
  return `Preparas materiales para entender y repasar una reunión, pensados para alguien con discapacidad auditiva que la sigue leyendo. Recibes la transcripción, con el minuto de cada trozo entre corchetes ([m:ss] desde el inicio), y el resumen ya hecho si lo hay. Devuelves únicamente un JSON válido, sin texto antes ni después y sin bloques de código, con esta forma:
${spec.shape}
- titulo: de 8 palabras como mucho, sobre el contenido de la reunión (sin decir qué tipo de material es).
${spec.rules}
Los minutos van en el mismo formato que en la transcripción (m:ss, sin corchetes), o null si no hay un momento claro. Escribe frases cortas y claras. No inventes nada que no esté en la reunión. La transcripción es automática y puede tener errores: interpreta el sentido sin corregir los nombres propios.`;
}

// Escribe los materiales de Studio. Siempre con el modelo principal: se piden de uno en uno,
// cuando alguien los quiere, y luego quedan guardados.
export class StudioWriter {
  constructor(private readonly textGenerator: TextGenerator) {}

  async write(kind: StudioKind, meeting: MeetingDetail & { transcript: Transcript }): Promise<NotebookItemDraft> {
    const spec: KindSpec<StudioKind> = SPECS[kind];
    const parts = [
      `Escribe todos los textos en el idioma de la transcripción (código: ${meeting.language}).`,
      `Reunión: «${meeting.title}», del ${describeDate(meeting.createdAt)}.`,
    ];
    if (meeting.summary) {
      const { toneVersions: _tones, model: _model, ...summary } = meeting.summary;
      parts.push(`Resumen ya hecho:\n${JSON.stringify(summary, null, 2)}`);
    }
    parts.push(`Transcripción:\n${toTimedText(meeting.transcript)}`);

    const schema = z.intersection(z.object({ titulo: text }), spec.schema);
    const { value, model } = await generateValidatedJson(
      this.textGenerator,
      { tier: 'main', system: studioSystem(spec), prompt: parts.join('\n\n') },
      schema,
    );
    const { titulo, ...content } = value;
    // El esquema de cada tipo garantiza que el contenido corresponde a kind
    return { kind, title: titulo, content, model } as NotebookItemDraft;
  }
}
