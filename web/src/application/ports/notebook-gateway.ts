import type { ChatMessage, Citation, NotebookItem, StudioKind } from '../../domain/notebook';

// El cuaderno de cada reunión, guardado en el servicio api
export interface NotebookGateway {
  getChat(meetingId: string): Promise<ChatMessage[]>;
  /** La IA contesta citando la transcripción; devuelve la pregunta y la respuesta ya guardadas. */
  ask(meetingId: string, question: string): Promise<{ question: ChatMessage; answer: ChatMessage }>;
  clearChat(meetingId: string): Promise<void>;
  /** Materiales de Studio y notas, del más reciente al más antiguo. */
  listItems(meetingId: string): Promise<NotebookItem[]>;
  createStudioItem(meetingId: string, kind: StudioKind): Promise<NotebookItem>;
  saveNote(meetingId: string, note: { title: string; text: string; citations: Citation[] }): Promise<NotebookItem>;
  deleteItem(meetingId: string, itemId: string): Promise<void>;
}
