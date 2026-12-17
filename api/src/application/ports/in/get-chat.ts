import type { ChatMessage } from '../../../domain/notebook.js';

export interface GetChatUseCase {
  /** La conversación guardada de la reunión. Lanza MeetingNotFoundError si no existe. */
  execute(meetingId: string): Promise<ChatMessage[]>;
}
