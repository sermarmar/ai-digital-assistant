import { noteTitleFrom, type ChatMessage, type NotebookItem } from '../../domain/notebook';
import type { NotebookGateway } from '../ports/notebook-gateway';

// Guarda en el cuaderno una respuesta del chat (con sus citas) o un texto propio
export class SaveNote {
  constructor(private readonly gateway: NotebookGateway) {}

  fromAnswer(meetingId: string, question: string, answer: ChatMessage): Promise<NotebookItem> {
    return this.gateway.saveNote(meetingId, {
      title: noteTitleFrom(question),
      text: answer.text,
      citations: answer.citations,
    });
  }

  execute(meetingId: string, title: string, text: string): Promise<NotebookItem> {
    return this.gateway.saveNote(meetingId, { title: title.trim() || noteTitleFrom(text), text, citations: [] });
  }
}
