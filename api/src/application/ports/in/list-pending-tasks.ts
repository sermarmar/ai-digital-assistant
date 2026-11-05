import type { PendingTask } from '../../../domain/meeting.js';

export interface ListPendingTasksUseCase {
  /** Las tareas pendientes de todas las reuniones, primero las que llevan más tiempo sin cambiar. */
  execute(): Promise<PendingTask[]>;
}
