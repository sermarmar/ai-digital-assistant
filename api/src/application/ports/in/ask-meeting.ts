import type { ChatMessage } from '../../../domain/notebook.js';

export interface AskMeetingUseCase {
  /**
   * Contesta una pregunta sobre la reunión a partir de su transcripción, teniendo en cuenta la
   * conversación anterior, y guarda la pregunta y la respuesta. Lanza MeetingNotFoundError si no
   * existe la reunión y TranscriptNotReadyError si aún no tiene transcripción.
   */
  execute(meetingId: string, question: string): Promise<{ question: ChatMessage; answer: ChatMessage }>;
}
