import type { NotebookGateway } from '../application/ports/notebook-gateway';
import type { ChatMessage, Citation, NotebookItem, StudioKind } from '../domain/notebook';
import { jsonBody, request, withDate } from './http-client';

type ChatMessageJson = Omit<ChatMessage, 'createdAt'> & { createdAt: string };
type NotebookItemJson = Omit<NotebookItem, 'createdAt'> & { createdAt: string };

export class HttpNotebookGateway implements NotebookGateway {
  async getChat(meetingId: string): Promise<ChatMessage[]> {
    const messages = await request<ChatMessageJson[]>(`/meetings/${meetingId}/chat`);
    return messages.map(withDate);
  }

  async ask(meetingId: string, question: string): Promise<{ question: ChatMessage; answer: ChatMessage }> {
    const result = await request<{ question: ChatMessageJson; answer: ChatMessageJson }>(
      `/meetings/${meetingId}/chat`,
      jsonBody('POST', { question }),
    );
    return { question: withDate(result.question), answer: withDate(result.answer) };
  }

  async clearChat(meetingId: string): Promise<void> {
    await request<void>(`/meetings/${meetingId}/chat`, { method: 'DELETE' });
  }

  async listItems(meetingId: string): Promise<NotebookItem[]> {
    const items = await request<NotebookItemJson[]>(`/meetings/${meetingId}/studio`);
    return items.map(toItem);
  }

  async createStudioItem(meetingId: string, kind: StudioKind): Promise<NotebookItem> {
    return toItem(await request<NotebookItemJson>(`/meetings/${meetingId}/studio`, jsonBody('POST', { kind })));
  }

  async saveNote(
    meetingId: string,
    note: { title: string; text: string; citations: Citation[] },
  ): Promise<NotebookItem> {
    return toItem(await request<NotebookItemJson>(`/meetings/${meetingId}/notes`, jsonBody('POST', note)));
  }

  async deleteItem(meetingId: string, itemId: string): Promise<void> {
    await request<void>(`/meetings/${meetingId}/studio/${itemId}`, { method: 'DELETE' });
  }
}

// withDate pierde la relación entre kind y content del tipo unión; aquí se recupera
function toItem(json: NotebookItemJson): NotebookItem {
  return withDate(json) as NotebookItem;
}
