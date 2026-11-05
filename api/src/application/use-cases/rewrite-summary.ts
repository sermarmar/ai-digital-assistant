import { MeetingNotFoundError, SummaryNotReadyError } from '../../domain/errors.js';
import type { RewrittenTone } from '../../domain/summary.js';
import type { RewriteSummaryUseCase } from '../ports/in/rewrite-summary.js';
import type { MeetingRepository } from '../ports/out/meeting-repository.js';
import type { SummaryRewriter } from '../services/summary-rewriter.js';

export class RewriteSummary implements RewriteSummaryUseCase {
  constructor(
    private readonly meetings: MeetingRepository,
    private readonly rewriter: SummaryRewriter,
  ) {}

  async execute(meetingId: string, tone: RewrittenTone): Promise<string> {
    const meeting = await this.meetings.findDetailById(meetingId);
    if (!meeting) throw new MeetingNotFoundError(meetingId);
    if (!meeting.summary) throw new SummaryNotReadyError();

    // Si ya se pidió antes, no se vuelve a gastar una llamada a Claude
    const saved = meeting.summary.toneVersions[tone];
    if (saved) return saved;

    const text = await this.rewriter.rewrite(meeting.summary, tone, meeting.language);
    await this.meetings.saveToneVersion(meetingId, tone, text);
    return text;
  }
}
