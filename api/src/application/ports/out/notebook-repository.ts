import type { ChatMessage, NotebookItem, NotebookItemDraft } from '../../../domain/notebook.js';

// La conversación y los materiales del cuaderno de cada reunión. Se borran con la reunión.
export interface NotebookRepository {
  /** La conversación en orden, de la primera pregunta a la última respuesta. */
  findChat(meetingId: string): Promise<ChatMessage[]>;
  /** Guarda varios mensajes de una vez (una pregunta y su respuesta) y los devuelve con su id. */
  saveChatMessages(meetingId: string, messages: Omit<ChatMessage, 'id'>[]): Promise<ChatMessage[]>;
  clearChat(meetingId: string): Promise<void>;

  /** Los materiales y notas, del más reciente al más antiguo. */
  findItems(meetingId: string): Promise<NotebookItem[]>;
  saveItem(meetingId: string, item: NotebookItemDraft): Promise<NotebookItem>;
  /** Devuelve false si no existía en esa reunión. */
  deleteItem(meetingId: string, itemId: string): Promise<boolean>;
}
