import type { NotebookItem, StudioKind } from '../../domain/notebook';
import type { NotebookGateway } from '../ports/notebook-gateway';

// Los materiales de Studio: la IA los escribe una vez y quedan guardados en el cuaderno
export class CreateStudioItem {
  constructor(private readonly gateway: NotebookGateway) {}

  list(meetingId: string): Promise<NotebookItem[]> {
    return this.gateway.listItems(meetingId);
  }

  execute(meetingId: string, kind: StudioKind): Promise<NotebookItem> {
    return this.gateway.createStudioItem(meetingId, kind);
  }

  delete(meetingId: string, itemId: string): Promise<void> {
    return this.gateway.deleteItem(meetingId, itemId);
  }
}
