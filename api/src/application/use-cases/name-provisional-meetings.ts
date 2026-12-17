import type { NameProvisionalMeetingsUseCase } from '../ports/in/name-provisional-meetings.js';
import type { MeetingRepository } from '../ports/out/meeting-repository.js';
import type { MeetingTitler } from '../services/meeting-titler.js';

// Las reuniones que se crearon sin título, o antes de que lo pusiera la IA, tienen uno provisional
// («Reunión del 17 dic 2026, 13:31», el nombre del archivo...). Se ejecuta al arrancar y pone título
// a las que ya están resumidas. Van de una en una para no saturar a la IA; si falla una, para,
// y las que falten se intentan en el siguiente arranque.
export class NameProvisionalMeetings implements NameProvisionalMeetingsUseCase {
  constructor(
    private readonly meetings: MeetingRepository,
    private readonly titler: MeetingTitler,
  ) {}

  async execute(): Promise<number> {
    const provisional = (await this.meetings.findAll()).filter(
      (meeting) => meeting.titleIsProvisional && meeting.status === 'listo',
    );
    let named = 0;
    for (const { id } of provisional) {
      const meeting = await this.meetings.findDetailById(id);
      if (!meeting?.summary) continue;
      await this.titler.name(id, meeting.summary);
      named += 1;
    }
    return named;
  }
}
