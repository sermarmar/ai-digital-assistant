import type { Diagram } from '../../../domain/diagram.js';

export interface CreateMindmapUseCase {
  /**
   * La IA dibuja el mapa mental a partir del resumen y se guarda, sustituyendo el anterior si lo
   * había. Lanza SummaryNotReadyError si la reunión todavía no tiene resumen.
   */
  execute(meetingId: string): Promise<Diagram>;
}
