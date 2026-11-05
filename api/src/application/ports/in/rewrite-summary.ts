import type { RewrittenTone } from '../../../domain/summary.js';

export interface RewriteSummaryUseCase {
  /**
   * Devuelve el resumen en el tono pedido. Si todavía no se había pedido, lo genera Claude y
   * se guarda. Lanza MeetingNotFoundError si no existe la reunión y SummaryNotReadyError si
   * aún no tiene resumen.
   */
  execute(meetingId: string, tone: RewrittenTone): Promise<string>;
}
