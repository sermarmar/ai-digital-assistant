import type { ChatMessage } from '../../domain/notebook.js';
import type { GetChatUseCase } from '../ports/in/get-chat.js';
import type { MeetingRepository } from '../ports/out/meeting-repository.js';
import type { NotebookRepository } from '../ports/out/notebook-repository.js';
import { assertMeetingExists } from '../services/meeting-guard.js';

export class GetChat implements GetChatUseCase {
  constructor(
    private readonly meetings: MeetingRepository,
    private readonly notebook: NotebookRepository,
  ) {}

  async execute(meetingId: string): Promise<ChatMessage[]> {
    await assertMeetingExists(this.meetings, meetingId);
    return this.notebook.findChat(meetingId);
  }
}

