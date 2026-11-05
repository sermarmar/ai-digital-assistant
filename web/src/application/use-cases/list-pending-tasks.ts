import type { PendingTask } from '../../domain/meeting';
import type { MeetingGateway } from '../ports/meeting-gateway';

export class ListPendingTasks {
  constructor(private readonly gateway: MeetingGateway) {}

  /** Primero las que llevan más tiempo sin moverse. */
  execute(): Promise<PendingTask[]> {
    return this.gateway.listPendingTasks();
  }
}
