import type { Diagram } from './diagram.js';
import type { StoredSummary, TrackedTask } from './summary.js';
import type { Transcript } from './transcript.js';

export const MEETING_STATUSES = ['transcribiendo', 'resumiendo', 'listo', 'error'] as const;
export type MeetingStatus = (typeof MEETING_STATUSES)[number];

export interface Meeting {
  id: string;
  title: string;
  /**
   * true si nadie le ha puesto título todavía: se creó sin él (lleva «Reunión sin título») o antes
   * de que lo pusiera la IA. La IA lo cambia por uno de verdad en cuanto hay resumen.
   */
  titleIsProvisional: boolean;
  /**
   * Nombre que comparten las reuniones que van seguidas (un proyecto, una daily...).
   * Si la hay, el resumen se compara con la reunión anterior de la misma serie.
   */
  series: string | null;
  createdAt: Date;
  durationSeconds: number | null;
  language: string;
  status: MeetingStatus;
  /** Motivo del fallo (estado "error") o aviso si algo no se pudo generar. */
  errorMessage: string | null;
}

// Una reunión con todo lo que se ha generado a partir de ella.
// Cada parte es null mientras no se haya generado (o si falló).
export interface MeetingDetail extends Meeting {
  transcript: Transcript | null;
  summary: StoredSummary | null;
  diagram: Diagram | null;
}

/** Una tarea pendiente junto con la reunión de la que salió. */
export interface PendingTask extends TrackedTask {
  meeting: Pick<Meeting, 'id' | 'title' | 'series' | 'createdAt'>;
}

/**
 * Una reunión se puede continuar si se quedó a medias después de transcribir, sin resumen
 * (falló la IA o se reinició el servidor). Si falló antes de tener la transcripción no se puede,
 * porque el audio no se guarda: hay que volver a subirlo. El mapa mental no cuenta: se crea
 * aparte, cuando se pide desde Studio.
 */
export function canResume(meeting: MeetingDetail): meeting is MeetingDetail & { transcript: Transcript } {
  if (meeting.status === 'transcribiendo' || meeting.status === 'resumiendo') return false;
  return meeting.transcript !== null && meeting.summary === null;
}
