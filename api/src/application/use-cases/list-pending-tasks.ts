import type { PendingTask } from '../../domain/meeting.js';
import type { ListPendingTasksUseCase } from '../ports/in/list-pending-tasks.js';
import type { MeetingRepository } from '../ports/out/meeting-repository.js';

export class ListPendingTasks implements ListPendingTasksUseCase {
  constructor(private readonly meetings: MeetingRepository) {}

  execute(): Promise<PendingTask[]> {
    return this.meetings.findPendingTasks();
  }
}
