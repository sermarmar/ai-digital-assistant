import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { ListPendingTasksUseCase } from '../../../application/ports/in/list-pending-tasks.js';
import type { UpdateTaskStatusUseCase } from '../../../application/ports/in/update-task-status.js';
import { TASK_STATUSES } from '../../../domain/summary.js';

const taskParams = z.object({ id: z.uuid() });
const updateTaskBody = z.object({ status: z.enum(TASK_STATUSES) });

// Seguimiento de las tareas entre reuniones
export function registerTaskRoutes(
  app: FastifyInstance,
  useCases: { listPendingTasks: ListPendingTasksUseCase; updateTaskStatus: UpdateTaskStatusUseCase },
): void {
  app.get('/tasks/pending', async () => useCases.listPendingTasks.execute());

  // Marca la tarea como hecha o la vuelve a dejar pendiente
  app.patch('/tasks/:id', async (request) => {
    const { id } = taskParams.parse(request.params);
    const { status } = updateTaskBody.parse(request.body);
    return useCases.updateTaskStatus.execute(id, status);
  });
}
