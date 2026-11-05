import { isLegacySummary, type MeetingDetail, type Topic } from './meeting';
import { parseTimestamp } from './timestamp';

// "La reunión en números". Se calcula aquí a partir del resumen, en vez de pedírselo a Claude,
// para que las cifras cuadren siempre con lo que se ve.
export interface MeetingStats {
  durationSeconds: number | null;
  decisionCount: number;
  taskCount: number;
  /** null en las reuniones resumidas antes de que se extrajeran los bloqueos. */
  blockerCount: number | null;
  /** Tiempo dedicado a cada tema, de más a menos. Solo los temas con minuto de inicio y de fin. */
  topicDurations: { topic: string; seconds: number }[];
}

export function meetingStats(meeting: MeetingDetail): MeetingStats | null {
  const { summary } = meeting;
  if (!summary) return null;

  const topicDurations = summary.temas.flatMap((topic) => {
    const seconds = topicSeconds(topic);
    return seconds === null ? [] : [{ topic: topic.nombre, seconds }];
  });

  return {
    durationSeconds: meeting.durationSeconds,
    decisionCount: summary.decisiones.length,
    taskCount: summary.tareas.length,
    blockerCount: isLegacySummary(summary) ? null : summary.bloqueos.length,
    topicDurations: topicDurations.sort((a, b) => b.seconds - a.seconds),
  };
}

// "Esta reunión podría haber sido un correo": mucho rato para muy poco que decidir o hacer
const EMAIL_MIN_SECONDS = 15 * 60;
const EMAIL_MAX_DECISIONS = 1;
const EMAIL_MAX_TASKS = 2;

export function couldHaveBeenAnEmail(stats: MeetingStats): boolean {
  return (
    stats.durationSeconds !== null &&
    stats.durationSeconds >= EMAIL_MIN_SECONDS &&
    stats.decisionCount <= EMAIL_MAX_DECISIONS &&
    stats.taskCount <= EMAIL_MAX_TASKS
  );
}

/** Segundos que se habló del tema, o null si no se sabe cuándo empezó o acabó. */
export function topicSeconds(topic: Topic): number | null {
  const from = topic.desde === null ? null : parseTimestamp(topic.desde);
  const to = topic.hasta === null ? null : parseTimestamp(topic.hasta);
  return from !== null && to !== null && to > from ? to - from : null;
}
