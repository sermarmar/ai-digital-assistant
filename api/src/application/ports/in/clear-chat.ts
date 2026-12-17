export interface ClearChatUseCase {
  /** Borra la conversación (las notas guardadas se quedan). Lanza MeetingNotFoundError si no existe. */
  execute(meetingId: string): Promise<void>;
}
