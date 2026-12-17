import { MeetingNotFoundError } from '../../domain/errors.js';
import type { MeetingRepository } from '../ports/out/meeting-repository.js';

/** Lanza MeetingNotFoundError si la reunión no existe. */
export async function assertMeetingExists(meetings: MeetingRepository, meetingId: string): Promise<void> {
  const meeting = await meetings.findDetailById(meetingId);
  if (!meeting) throw new MeetingNotFoundError(meetingId);
}
