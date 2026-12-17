import { z } from 'zod';
import type { Summary } from '../../domain/summary.js';
import type { MeetingRepository } from '../ports/out/meeting-repository.js';
import type { TextGenerator } from '../ports/out/text-generator.js';
import { generateValidatedJson } from './model-output.js';

const MAX_TITLE_CHARS = 80;

const titleSchema = z.object({ titulo: z.string().trim().min(1) });

const SYSTEM = `Pones título a reuniones a partir de su resumen. Devuelves únicamente un JSON válido con la forma {"titulo": string}, sin texto alrededor ni bloques de código.
Cómo es el título:
- De 3 a 8 palabras, como el asunto de un correo: que se sepa de qué trata la reunión (el proyecto, el problema o la decisión principal).
- Sin fecha, sin la palabra «reunión», sin comillas, sin dos puntos y sin punto final.
- Con mayúscula solo al principio y en los nombres propios.
- En el mismo idioma que el resumen. No inventes nada que no esté en el resumen.`;

/** Lo que hace falta del resumen para poner el título. */
export type SummaryForTitle = Pick<Summary, 'titular' | 'palabrasClave' | 'resumen' | 'temas'>;

// La IA pone a la reunión un título corto a partir de su resumen (no de la transcripción,
// que es mucho más larga) y se guarda. Lo usan MeetingAnalyzer, al terminar el resumen
// de una reunión sin título, y NameProvisionalMeetings, al arrancar api.
export class MeetingTitler {
  constructor(
    private readonly meetings: MeetingRepository,
    private readonly textGenerator: TextGenerator,
  ) {}

  /** Pide el título, lo guarda como definitivo y lo devuelve. */
  async name(meetingId: string, summary: SummaryForTitle): Promise<string> {
    const { value } = await generateValidatedJson(
      this.textGenerator,
      { tier: 'fast', system: SYSTEM, prompt: describeSummary(summary) },
      titleSchema,
    );
    const title = tidyTitle(value.titulo);
    await this.meetings.update(meetingId, { title, titleIsProvisional: false });
    return title;
  }
}

function describeSummary(summary: SummaryForTitle): string {
  const lines: string[] = [];
  if (summary.titular) lines.push(`En una frase: ${summary.titular}`);
  if (summary.palabrasClave.length > 0) lines.push(`Palabras clave: ${summary.palabrasClave.join(', ')}`);
  if (summary.temas.length > 0) lines.push(`Temas: ${summary.temas.map((topic) => topic.nombre).join('; ')}`);
  lines.push(`Resumen: ${summary.resumen}`);
  return lines.join('\n');
}

// Por si el modelo no sigue del todo las normas: sin comillas alrededor, sin punto final y sin pasarse de largo
function tidyTitle(title: string): string {
  const clean = title
    .replace(/^["'«“]+|["'»”]+$/g, '')
    .replace(/\.+$/, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean) return title;
  if (clean.length <= MAX_TITLE_CHARS) return clean;
  return `${clean.slice(0, MAX_TITLE_CHARS).replace(/\s+\S*$/, '')}…`;
}
