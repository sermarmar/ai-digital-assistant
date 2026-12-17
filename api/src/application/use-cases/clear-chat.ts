import type { ClearChatUseCase } from '../ports/in/clear-chat.js';
import type { MeetingRepository } from '../ports/out/meeting-repository.js';
import type { NotebookRepository } from '../ports/out/notebook-repository.js';
import { assertMeetingExists } from '../services/meeting-guard.js';

export class ClearChat implements ClearChatUseCase {
  constructor(
    private readonly meetings: MeetingRepository,
    private readonly notebook: NotebookRepository,
  ) {}

  async execute(meetingId: string): Promise<void> {
    await assertMeetingExists(this.meetings, meetingId);
    await this.notebook.clearChat(meetingId);
  }
}
