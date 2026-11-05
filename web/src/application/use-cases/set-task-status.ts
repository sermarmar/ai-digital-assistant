import type { TaskStatus } from '../../domain/meeting';
import type { MeetingGateway } from '../ports/meeting-gateway';

// Marca una tarea como hecha o la vuelve a dejar pendiente
export class SetTaskStatus {
  constructor(private readonly gateway: MeetingGateway) {}

  execute(taskId: string, status: TaskStatus): Promise<void> {
    return this.gateway.updateTaskStatus(taskId, status);
  }
}
