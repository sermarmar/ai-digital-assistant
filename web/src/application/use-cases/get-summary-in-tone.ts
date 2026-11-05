import type { Summary, SummaryTone } from '../../domain/meeting';
import type { MeetingGateway } from '../ports/meeting-gateway';

export class GetSummaryInTone {
  constructor(private readonly gateway: MeetingGateway) {}

  /** Solo llama a api (y por tanto a Claude) si ese tono no estaba ya hecho. */
  async execute(meetingId: string, summary: Summary, tone: SummaryTone): Promise<string> {
    if (tone === 'serio') return summary.resumen;
    return summary.toneVersions[tone] ?? this.gateway.rewriteSummary(meetingId, tone);
  }
}
