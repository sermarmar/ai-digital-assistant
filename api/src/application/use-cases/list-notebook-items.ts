import type { NotebookItem } from '../../domain/notebook.js';
import type { ListNotebookItemsUseCase } from '../ports/in/list-notebook-items.js';
import type { MeetingRepository } from '../ports/out/meeting-repository.js';
import type { NotebookRepository } from '../ports/out/notebook-repository.js';
import { assertMeetingExists } from '../services/meeting-guard.js';

export class ListNotebookItems implements ListNotebookItemsUseCase {
  constructor(
    private readonly meetings: MeetingRepository,
    private readonly notebook: NotebookRepository,
  ) {}

  async execute(meetingId: string): Promise<NotebookItem[]> {
    await assertMeetingExists(this.meetings, meetingId);
    return this.notebook.findItems(meetingId);
  }
}
