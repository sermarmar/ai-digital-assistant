import type { NotebookItem } from '../../domain/notebook.js';
import type { NoteInput, SaveNoteUseCase } from '../ports/in/save-note.js';
import type { MeetingRepository } from '../ports/out/meeting-repository.js';
import type { NotebookRepository } from '../ports/out/notebook-repository.js';
import { assertMeetingExists } from '../services/meeting-guard.js';

export class SaveNote implements SaveNoteUseCase {
  constructor(
    private readonly meetings: MeetingRepository,
    private readonly notebook: NotebookRepository,
  ) {}

  async execute(meetingId: string, note: NoteInput): Promise<NotebookItem> {
    await assertMeetingExists(this.meetings, meetingId);
    return this.notebook.saveItem(meetingId, {
      kind: 'nota',
      title: note.title,
      content: { texto: note.text, citas: note.citations },
      model: null,
    });
  }
}
