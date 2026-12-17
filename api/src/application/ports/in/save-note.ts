import type { Citation, NotebookItem } from '../../../domain/notebook.js';

export interface NoteInput {
  title: string;
  text: string;
  /** Las citas de la respuesta del chat que se guarda, para poder seguir saltando a la transcripción. */
  citations: Citation[];
}

export interface SaveNoteUseCase {
  /** Guarda una nota en el cuaderno. Lanza MeetingNotFoundError si no existe la reunión. */
  execute(meetingId: string, note: NoteInput): Promise<NotebookItem>;
}
