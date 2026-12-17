export interface DeleteNotebookItemUseCase {
  /** Lanza NotebookItemNotFoundError si no existe en esa reunión. */
  execute(meetingId: string, itemId: string): Promise<void>;
}
