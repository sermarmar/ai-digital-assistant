import { NotebookItemNotFoundError } from '../../domain/errors.js';
import type { DeleteNotebookItemUseCase } from '../ports/in/delete-notebook-item.js';
import type { NotebookRepository } from '../ports/out/notebook-repository.js';

export class DeleteNotebookItem implements DeleteNotebookItemUseCase {
  constructor(private readonly notebook: NotebookRepository) {}

  async execute(meetingId: string, itemId: string): Promise<void> {
    const deleted = await this.notebook.deleteItem(meetingId, itemId);
    if (!deleted) throw new NotebookItemNotFoundError(itemId);
  }
}
