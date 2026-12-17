import type { MeetingGateway } from '../application/ports/meeting-gateway';
import type {
  Diagram,
  Meeting,
  MeetingDetail,
  PendingTask,
  RewrittenTone,
  Summary,
  Task,
  TaskStatus,
} from '../domain/meeting';
import { jsonBody, request, withDate, withUpdatedAt } from './http-client';

// En JSON las fechas llegan como texto
type MeetingJson = Omit<Meeting, 'createdAt'> & { createdAt: string };
type TaskJson = Omit<Task, 'updatedAt'> & { updatedAt: string };
type SummaryJson = Omit<Summary, 'tareas'> & { tareas: TaskJson[] };
type MeetingDetailJson = Omit<MeetingDetail, 'createdAt' | 'summary'> & {
  createdAt: string;
  summary: SummaryJson | null;
};
type PendingTaskJson = TaskJson & { meeting: Omit<PendingTask['meeting'], 'createdAt'> & { createdAt: string } };

export class HttpMeetingGateway implements MeetingGateway {
  async list(): Promise<Meeting[]> {
    const meetings = await request<MeetingJson[]>('/meetings');
    return meetings.map(withDate);
  }

  async get(meetingId: string): Promise<MeetingDetail> {
    const json = await request<MeetingDetailJson>(`/meetings/${meetingId}`);
    return {
      ...withDate(json),
      summary: json.summary && { ...json.summary, tareas: json.summary.tareas.map(withUpdatedAt) },
    };
  }

  async upload(title: string, series: string, audio: Blob, filename: string): Promise<Meeting> {
    // El título y la serie van antes que el audio: api los necesita antes de que llegue el archivo
    const form = new FormData();
    form.append('title', title);
    if (series) form.append('series', series);
    form.append('audio', audio, filename);
    return withDate(await request<MeetingJson>('/meetings', { method: 'POST', body: form }));
  }

  async resume(meetingId: string): Promise<Meeting> {
    return withDate(await request<MeetingJson>(`/meetings/${meetingId}/resume`, { method: 'POST' }));
  }

  async delete(meetingId: string): Promise<void> {
    await request<void>(`/meetings/${meetingId}`, { method: 'DELETE' });
  }

  async rewriteSummary(meetingId: string, tone: RewrittenTone): Promise<string> {
    const { text } = await request<{ text: string }>(`/meetings/${meetingId}/summary/tone`, jsonBody('POST', { tone }));
    return text;
  }

  async listPendingTasks(): Promise<PendingTask[]> {
    const tasks = await request<PendingTaskJson[]>('/tasks/pending');
    return tasks.map((task) => ({ ...withUpdatedAt(task), meeting: withDate(task.meeting) }));
  }

  async updateTaskStatus(taskId: string, status: TaskStatus): Promise<void> {
    await request<unknown>(`/tasks/${taskId}`, jsonBody('PATCH', { status }));
  }

  fixDiagram(meetingId: string, mermaidCode: string, parseError: string): Promise<Diagram> {
    return request<Diagram>(`/meetings/${meetingId}/diagram/fix`, jsonBody('POST', { mermaidCode, error: parseError }));
  }

  saveDiagram(meetingId: string, mermaidCode: string): Promise<Diagram> {
    return request<Diagram>(`/meetings/${meetingId}/diagram`, jsonBody('PUT', { mermaidCode }));
  }
}
