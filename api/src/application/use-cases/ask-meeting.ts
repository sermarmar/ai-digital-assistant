import { MeetingNotFoundError, TranscriptNotReadyError } from '../../domain/errors.js';
import type { ChatMessage } from '../../domain/notebook.js';
import type { AskMeetingUseCase } from '../ports/in/ask-meeting.js';
import type { MeetingRepository } from '../ports/out/meeting-repository.js';
import type { NotebookRepository } from '../ports/out/notebook-repository.js';
import type { MeetingChat } from '../services/meeting-chat.js';

export class AskMeeting implements AskMeetingUseCase {
  constructor(
    private readonly meetings: MeetingRepository,
    private readonly notebook: NotebookRepository,
    private readonly chat: MeetingChat,
  ) {}

  async execute(meetingId: string, question: string): Promise<{ question: ChatMessage; answer: ChatMessage }> {
    const meeting = await this.meetings.findDetailById(meetingId);
    if (!meeting) throw new MeetingNotFoundError(meetingId);
    const { transcript } = meeting;
    if (!transcript) throw new TranscriptNotReadyError();

    const askedAt = new Date();
    const history = await this.notebook.findChat(meetingId);
    const answer = await this.chat.answer({ ...meeting, transcript }, history, question);

    // La pregunta solo se guarda si hay respuesta: si la IA falla, no queda una pregunta suelta
    const [savedQuestion, savedAnswer] = await this.notebook.saveChatMessages(meetingId, [
      { role: 'usuario', text: question, citations: [], model: null, createdAt: askedAt },
      { role: 'asistente', text: answer.text, citations: answer.citations, model: answer.model, createdAt: new Date() },
    ]);
    if (!savedQuestion || !savedAnswer) throw new Error('SQLite no ha devuelto los mensajes guardados');
    return { question: savedQuestion, answer: savedAnswer };
  }
}
