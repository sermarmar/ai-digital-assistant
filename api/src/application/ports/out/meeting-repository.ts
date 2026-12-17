import type { Diagram } from '../../../domain/diagram.js';
import type { Meeting, MeetingDetail, PendingTask } from '../../../domain/meeting.js';
import type { RewrittenTone, Summary, TaskStatus, TrackedTask } from '../../../domain/summary.js';
import type { Transcript } from '../../../domain/transcript.js';

export type MeetingChanges = Partial<
  Pick<Meeting, 'title' | 'titleIsProvisional' | 'status' | 'language' | 'durationSeconds' | 'errorMessage'>
>;

export interface MeetingRepository {
  /** Crea la reunión en estado "transcribiendo". */
  create(meeting: Pick<Meeting, 'title' | 'titleIsProvisional' | 'series'>): Promise<Meeting>;
  update(meetingId: string, changes: MeetingChanges): Promise<void>;
  saveTranscript(meetingId: string, transcript: Transcript): Promise<void>;
  saveSummary(meetingId: string, summary: Summary): Promise<void>;
  /** Cambia el estado de una tarea y apunta la fecha del cambio. null si no existe. */
  updateTaskStatus(taskId: string, status: TaskStatus): Promise<TrackedTask | null>;
  /** Guarda el resumen reescrito en un tono, sustituyendo el anterior de ese tono si lo había. */
  saveToneVersion(meetingId: string, tone: RewrittenTone, text: string): Promise<void>;
  /** Guarda el diagrama, sustituyendo el anterior si lo había. */
  saveDiagram(meetingId: string, diagram: Diagram): Promise<void>;
  /** Pasa a "error" las reuniones que seguían a medio procesar. Devuelve cuántas eran. */
  failUnfinished(errorMessage: string): Promise<number>;

  /** Reuniones ordenadas de la más reciente a la más antigua. */
  findAll(): Promise<Meeting[]>;
  findDetailById(meetingId: string): Promise<MeetingDetail | null>;
  /**
   * La reunión más reciente de la serie (sin distinguir mayúsculas) anterior a la fecha dada
   * que ya tenga resumen. null si no hay ninguna.
   */
  findPreviousInSeries(series: string, before: Date): Promise<MeetingDetail | null>;
  /** Las tareas pendientes de todas las reuniones, de la que lleva más tiempo sin cambiar a la que menos. */
  findPendingTasks(): Promise<PendingTask[]>;
  /** Devuelve false si no existía. */
  deleteById(meetingId: string): Promise<boolean>;
}
