import type { Meeting, Task } from '../../domain/meeting';
import type { MeetingGateway } from '../ports/meeting-gateway';

export interface LastPending {
  /** La última reunión terminada de la serie. */
  meeting: Meeting;
  /** Sus tareas que siguen pendientes (puede no quedar ninguna). */
  tasks: Task[];
}

// "Lo que quedó pendiente la última vez": para recordarlo antes de empezar otra reunión de la serie
export class GetLastPending {
  constructor(private readonly gateway: MeetingGateway) {}

  /** null si la serie no tiene ninguna reunión terminada. */
  async execute(series: string): Promise<LastPending | null> {
    const wanted = series.trim().toLowerCase();
    if (!wanted) return null;
    // La lista ya viene de la más reciente a la más antigua
    const last = (await this.gateway.list()).find(
      (meeting) => meeting.status === 'listo' && meeting.series?.toLowerCase() === wanted,
    );
    if (!last) return null;

    const detail = await this.gateway.get(last.id);
    return { meeting: last, tasks: (detail.summary?.tareas ?? []).filter((task) => task.status === 'pendiente') };
  }
}
