import type { NotebookItem, StudioKind } from '../../../domain/notebook.js';

export interface CreateStudioItemUseCase {
  /**
   * La IA escribe el material (informe, tarjetas, cuestionario...) a partir de la transcripción y
   * el resumen, y se guarda. Lanza MeetingNotFoundError si no existe la reunión y
   * TranscriptNotReadyError si aún no tiene transcripción.
   */
  execute(meetingId: string, kind: StudioKind): Promise<NotebookItem>;
}
