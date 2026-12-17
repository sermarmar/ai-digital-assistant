import { and, asc, desc, eq } from 'drizzle-orm';
import type { NotebookRepository } from '../../../application/ports/out/notebook-repository.js';
import type { ChatMessage, NotebookItem, NotebookItemDraft } from '../../../domain/notebook.js';
import type { Database } from './database.js';
import { chatMessages, notebookItems } from './schema.js';

type ChatMessageRow = typeof chatMessages.$inferSelect;
type NotebookItemRow = typeof notebookItems.$inferSelect;

export class SqliteNotebookRepository implements NotebookRepository {
  constructor(private readonly db: Database) {}

  async findChat(meetingId: string): Promise<ChatMessage[]> {
    const rows = await this.db
      .select()
      .from(chatMessages)
      .where(eq(chatMessages.meetingId, meetingId))
      .orderBy(asc(chatMessages.createdAt));
    return rows.map(toChatMessage);
  }

  async saveChatMessages(meetingId: string, messages: Omit<ChatMessage, 'id'>[]): Promise<ChatMessage[]> {
    if (messages.length === 0) return [];
    const rows = await this.db
      .insert(chatMessages)
      .values(messages.map((message) => ({ meetingId, ...message })))
      .returning();
    return rows.map(toChatMessage);
  }

  async clearChat(meetingId: string): Promise<void> {
    await this.db.delete(chatMessages).where(eq(chatMessages.meetingId, meetingId));
  }

  async findItems(meetingId: string): Promise<NotebookItem[]> {
    const rows = await this.db
      .select()
      .from(notebookItems)
      .where(eq(notebookItems.meetingId, meetingId))
      .orderBy(desc(notebookItems.createdAt));
    return rows.map(toNotebookItem);
  }

  async saveItem(meetingId: string, item: NotebookItemDraft): Promise<NotebookItem> {
    const [row] = await this.db
      .insert(notebookItems)
      .values({ meetingId, ...item })
      .returning();
    if (!row) throw new Error('SQLite no ha devuelto el elemento guardado');
    return toNotebookItem(row);
  }

  async deleteItem(meetingId: string, itemId: string): Promise<boolean> {
    const deleted = await this.db
      .delete(notebookItems)
      .where(and(eq(notebookItems.id, itemId), eq(notebookItems.meetingId, meetingId)))
      .returning({ id: notebookItems.id });
    return deleted.length > 0;
  }
}

function toChatMessage(row: ChatMessageRow): ChatMessage {
  return {
    id: row.id,
    role: row.role,
    text: row.text,
    citations: row.citations,
    model: row.model,
    createdAt: row.createdAt,
  };
}

// El contenido se guardó ya validado según su tipo (ver StudioWriter y SaveNote)
function toNotebookItem(row: NotebookItemRow): NotebookItem {
  return {
    id: row.id,
    kind: row.kind,
    title: row.title,
    content: row.content,
    model: row.model,
    createdAt: row.createdAt,
  } as NotebookItem;
}
