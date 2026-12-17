import type { Diagram } from '../../domain/meeting';
import type { MeetingGateway } from '../ports/meeting-gateway';

// El mapa mental se pide desde Studio: la IA lo dibuja a partir del resumen (si ya había uno, lo sustituye)
export class CreateMindmap {
  constructor(private readonly gateway: MeetingGateway) {}

  execute(meetingId: string): Promise<Diagram> {
    return this.gateway.createDiagram(meetingId);
  }
}
