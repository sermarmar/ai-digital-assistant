import type {
  Diagram,
  Meeting,
  MeetingDetail,
  PendingTask,
  RewrittenTone,
  TaskStatus,
} from '../../domain/meeting';

// Acceso a las reuniones guardadas en el servicio api
export interface MeetingGateway {
  list(): Promise<Meeting[]>;
  get(meetingId: string): Promise<MeetingDetail>;
  /** series puede ir vacía si la reunión no sigue a ninguna otra. */
  upload(title: string, series: string, audio: Blob, filename: string): Promise<Meeting>;
  /** Sigue con una reunión que se quedó a medias después de transcribir. */
  resume(meetingId: string): Promise<Meeting>;
  delete(meetingId: string): Promise<void>;
  /** El resumen reescrito en ese tono (si no estaba hecho, api se lo pide a Claude). */
  rewriteSummary(meetingId: string, tone: RewrittenTone): Promise<string>;
  fixDiagram(meetingId: string, mermaidCode: string, parseError: string): Promise<Diagram>;
  /** Las tareas pendientes de todas las reuniones, primero las que llevan más tiempo sin cambiar. */
  listPendingTasks(): Promise<PendingTask[]>;
  updateTaskStatus(taskId: string, status: TaskStatus): Promise<void>;
  saveDiagram(meetingId: string, mermaidCode: string): Promise<Diagram>;
}
