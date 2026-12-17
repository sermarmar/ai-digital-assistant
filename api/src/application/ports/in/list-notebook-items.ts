import type { NotebookItem } from '../../../domain/notebook.js';

export interface ListNotebookItemsUseCase {
  /** Los materiales de Studio y las notas, del más reciente al más antiguo. Lanza MeetingNotFoundError si no existe. */
  execute(meetingId: string): Promise<NotebookItem[]>;
}
