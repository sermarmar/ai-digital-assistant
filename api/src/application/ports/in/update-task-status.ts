import type { TaskStatus, TrackedTask } from '../../../domain/summary.js';

export interface UpdateTaskStatusUseCase {
  /** Marca la tarea como hecha o pendiente. Lanza TaskNotFoundError si no existe. */
  execute(taskId: string, status: TaskStatus): Promise<TrackedTask>;
}
