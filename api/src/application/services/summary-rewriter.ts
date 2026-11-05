import type { RewrittenTone, Summary } from '../../domain/summary.js';
import { InvalidModelResponseError } from '../errors.js';
import type { TextGenerator } from '../ports/out/text-generator.js';
import { stripCodeFence } from './model-output.js';

const REWRITE_SYSTEM = `Recibes el resumen de una reunión en JSON y lo reescribes en otro tono. Devuelves solo el texto del resumen: sin título, sin comillas, sin markdown y sin explicaciones. Mantén tal cual los nombres, las cifras y las fechas, y no añadas nada que no esté en el JSON: ni plazos, ni responsables, ni detalles nuevos.`;

const TONE_INSTRUCTIONS: Record<RewrittenTone, string> = {
  breve: 'Tono breve: 2 frases como mucho, con lo esencial (qué se decidió y qué queda pendiente).',
  humor:
    'Tono con humor: de 2 a 4 frases, más corto que el resumen original. Cuenta lo principal con uno o dos guiños de humor que se noten: una comparación exagerada o una ironía amable sobre la situación, nunca sobre una persona. Un ejemplo del tipo de guiño, que no debes copiar: «El informe lleva tres semanas casi terminado, todo un récord».',
};

// Reescribe el resumen ya hecho en otro tono, sin volver a leer la transcripción. El breve
// lo escribe el modelo rápido; el de humor, el principal, porque con el rápido salía con
// poca gracia. Cada tono se pide una sola vez por reunión y luego queda guardado.
export class SummaryRewriter {
  constructor(
    private readonly textGenerator: TextGenerator,
    private readonly models: { fast: string; main: string },
  ) {}

  async rewrite(summary: Summary, tone: RewrittenTone, language: string): Promise<string> {
    const essentials = { titular: summary.titular, resumen: summary.resumen, bloqueos: summary.bloqueos };
    // Al de humor no se le pasan decisiones ni tareas: con la lista delante acaba recorriéndola
    // entera y deja de tener gracia
    const content =
      tone === 'breve'
        ? {
            ...essentials,
            decisiones: summary.decisiones.map((decision) => decision.que),
            tareas: summary.tareas.map(({ descripcion, responsable, fechaLimite }) => ({
              descripcion,
              responsable,
              fechaLimite,
            })),
          }
        : essentials;
    const text = await this.textGenerator.generate({
      model: tone === 'humor' ? this.models.main : this.models.fast,
      system: REWRITE_SYSTEM,
      prompt: `${TONE_INSTRUCTIONS[tone]}\nEscribe en el idioma del resumen (código: ${language}).\n\nResumen:\n${JSON.stringify(content, null, 2)}`,
    });

    const rewritten = stripCodeFence(text);
    if (!rewritten) throw new InvalidModelResponseError('el resumen reescrito está vacío');
    return rewritten;
  }
}
