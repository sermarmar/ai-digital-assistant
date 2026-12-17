import type { ChatMessage } from '../../domain/notebook';
import type { NotebookGateway } from '../ports/notebook-gateway';

// Preguntar a la reunión: la IA contesta con citas a la transcripción
export class AskMeeting {
  constructor(private readonly gateway: NotebookGateway) {}

  history(meetingId: string): Promise<ChatMessage[]> {
    return this.gateway.getChat(meetingId);
  }

  execute(meetingId: string, question: string): Promise<{ question: ChatMessage; answer: ChatMessage }> {
    return this.gateway.ask(meetingId, question.trim());
  }

  clear(meetingId: string): Promise<void> {
    return this.gateway.clearChat(meetingId);
  }
}
