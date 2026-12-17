import { MeetingNotFoundError, TranscriptNotReadyError } from '../../domain/errors.js';
import type { NotebookItem, StudioKind } from '../../domain/notebook.js';
import type { CreateStudioItemUseCase } from '../ports/in/create-studio-item.js';
import type { MeetingRepository } from '../ports/out/meeting-repository.js';
import type { NotebookRepository } from '../ports/out/notebook-repository.js';
import type { StudioWriter } from '../services/studio-writer.js';

export class CreateStudioItem implements CreateStudioItemUseCase {
  constructor(
    private readonly meetings: MeetingRepository,
    private readonly notebook: NotebookRepository,
    private readonly writer: StudioWriter,
  ) {}

  async execute(meetingId: string, kind: StudioKind): Promise<NotebookItem> {
    const meeting = await this.meetings.findDetailById(meetingId);
    if (!meeting) throw new MeetingNotFoundError(meetingId);
    const { transcript } = meeting;
    if (!transcript) throw new TranscriptNotReadyError();

    const draft = await this.writer.write(kind, { ...meeting, transcript });
    return this.notebook.saveItem(meetingId, draft);
  }
}
