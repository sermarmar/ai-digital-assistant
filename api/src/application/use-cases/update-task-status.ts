import { TaskNotFoundError } from '../../domain/errors.js';
import type { TaskStatus, TrackedTask } from '../../domain/summary.js';
import type { UpdateTaskStatusUseCase } from '../ports/in/update-task-status.js';
import type { MeetingRepository } from '../ports/out/meeting-repository.js';

export class UpdateTaskStatus implements UpdateTaskStatusUseCase {
  constructor(private readonly meetings: MeetingRepository) {}

  async execute(taskId: string, status: TaskStatus): Promise<TrackedTask> {
    const task = await this.meetings.updateTaskStatus(taskId, status);
    if (!task) throw new TaskNotFoundError(taskId);
    return task;
  }
}
