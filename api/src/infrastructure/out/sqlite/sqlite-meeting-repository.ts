import { and, asc, desc, eq, inArray, lt, sql } from 'drizzle-orm';
import type {
  MeetingChanges,
  MeetingRepository,
} from '../../../application/ports/out/meeting-repository.js';
import type { Diagram } from '../../../domain/diagram.js';
import type { Meeting, MeetingDetail, PendingTask } from '../../../domain/meeting.js';
import type {
  RewrittenTone,
  StoredSummary,
  Summary,
  TaskStatus,
  TrackedTask,
} from '../../../domain/summary.js';
import type { Transcript } from '../../../domain/transcript.js';
import type { Database } from './database.js';
import { diagrams, meetings, summaries, tasks, transcripts } from './schema.js';

type MeetingRow = typeof meetings.$inferSelect;
type SummaryRow = typeof summaries.$inferSelect;
type TaskRow = typeof tasks.$inferSelect;

export class SqliteMeetingRepository implements MeetingRepository {
  constructor(private readonly db: Database) {}

  async create({ title, titleIsProvisional, series }: Pick<Meeting, 'title' | 'titleIsProvisional' | 'series'>): Promise<Meeting> {
    const [row] = await this.db.insert(meetings).values({ title, titleIsProvisional, series }).returning();
    if (!row) throw new Error('SQLite no ha devuelto la reunión creada');
    return toMeeting(row);
  }

  async update(meetingId: string, changes: MeetingChanges): Promise<void> {
    await this.db.update(meetings).set(changes).where(eq(meetings.id, meetingId));
  }

  async saveTranscript(meetingId: string, transcript: Transcript): Promise<void> {
    await this.db.insert(transcripts).values({ meetingId, ...transcript });
  }

  async saveSummary(meetingId: string, { tareas, ...summary }: Summary): Promise<void> {
    // En una transacción, para que no quede un resumen sin sus tareas.
    // Con better-sqlite3 la transacción es síncrona: dentro se usa run() en vez de await.
    this.db.transaction((tx) => {
      tx.insert(summaries).values({ meetingId, ...summary }).run();
      if (tareas.length > 0) {
        tx.insert(tasks)
          .values(tareas.map((task, position) => ({ meetingId, position, ...task })))
          .run();
      }
    });
  }

  async updateTaskStatus(taskId: string, status: TaskStatus): Promise<TrackedTask | null> {
    const [row] = await this.db
      .update(tasks)
      .set({ status, updatedAt: new Date() })
      .where(eq(tasks.id, taskId))
      .returning();
    return row ? toTrackedTask(row) : null;
  }

  async saveToneVersion(meetingId: string, tone: RewrittenTone, text: string): Promise<void> {
    // json_set cambia solo ese tono y deja los demás como estaban
    await this.db
      .update(summaries)
      .set({ toneVersions: sql`json_set(${summaries.toneVersions}, ${`$.${tone}`}, ${text})` })
      .where(eq(summaries.meetingId, meetingId));
  }

  async saveDiagram(meetingId: string, diagram: Diagram): Promise<void> {
    await this.db
      .insert(diagrams)
      .values({ meetingId, ...diagram })
      .onConflictDoUpdate({ target: diagrams.meetingId, set: diagram });
  }

  async failUnfinished(errorMessage: string): Promise<number> {
    const failed = await this.db
      .update(meetings)
      .set({ status: 'error', errorMessage })
      .where(inArray(meetings.status, ['transcribiendo', 'resumiendo']))
      .returning({ id: meetings.id });
    return failed.length;
  }

  async findAll(): Promise<Meeting[]> {
    const rows = await this.db.select().from(meetings).orderBy(desc(meetings.createdAt));
    return rows.map(toMeeting);
  }

  async findDetailById(meetingId: string): Promise<MeetingDetail | null> {
    const [row] = await this.db
      .select()
      .from(meetings)
      .leftJoin(transcripts, eq(transcripts.meetingId, meetings.id))
      .leftJoin(summaries, eq(summaries.meetingId, meetings.id))
      .leftJoin(diagrams, eq(diagrams.meetingId, meetings.id))
      .where(eq(meetings.id, meetingId));

    if (!row) return null;

    // Las tareas son varias filas por reunión, así que van en una consulta aparte
    const taskRows = row.summaries
      ? await this.db.select().from(tasks).where(eq(tasks.meetingId, meetingId)).orderBy(asc(tasks.position))
      : [];

    return {
      ...toMeeting(row.meetings),
      transcript: row.transcripts && {
        text: row.transcripts.text,
        segments: row.transcripts.segments,
      },
      summary: row.summaries && toSummary(row.summaries, taskRows),
      diagram: row.diagrams && {
        type: row.diagrams.type,
        mermaidCode: row.diagrams.mermaidCode,
      },
    };
  }

  async findPreviousInSeries(series: string, before: Date): Promise<MeetingDetail | null> {
    const [row] = await this.db
      .select({ id: meetings.id })
      .from(meetings)
      .innerJoin(summaries, eq(summaries.meetingId, meetings.id))
      .where(and(sql`${meetings.series} = ${series} collate nocase`, lt(meetings.createdAt, before)))
      .orderBy(desc(meetings.createdAt))
      .limit(1);
    return row ? this.findDetailById(row.id) : null;
  }

  async findPendingTasks(): Promise<PendingTask[]> {
    const rows = await this.db
      .select({ task: tasks, meeting: meetings })
      .from(tasks)
      .innerJoin(meetings, eq(meetings.id, tasks.meetingId))
      .where(eq(tasks.status, 'pendiente'))
      .orderBy(asc(tasks.updatedAt), asc(meetings.createdAt), asc(tasks.position));
    return rows.map(({ task, meeting }) => ({
      ...toTrackedTask(task),
      meeting: { id: meeting.id, title: meeting.title, series: meeting.series, createdAt: meeting.createdAt },
    }));
  }

  async deleteById(meetingId: string): Promise<boolean> {
    const deleted = await this.db
      .delete(meetings)
      .where(eq(meetings.id, meetingId))
      .returning({ id: meetings.id });
    return deleted.length > 0;
  }
}

function toMeeting(row: MeetingRow): Meeting {
  return {
    id: row.id,
    title: row.title,
    titleIsProvisional: row.titleIsProvisional,
    series: row.series,
    createdAt: row.createdAt,
    durationSeconds: row.durationSeconds,
    language: row.language,
    status: row.status,
    errorMessage: row.errorMessage,
  };
}

function toSummary(row: SummaryRow, taskRows: TaskRow[]): StoredSummary {
  return {
    titular: row.titular,
    palabrasClave: row.palabrasClave,
    semaforo: row.semaforo,
    resumen: row.resumen,
    decisiones: row.decisiones,
    tareas: taskRows.map(toTrackedTask),
    temas: row.temas,
    temasAbiertos: row.temasAbiertos,
    bloqueos: row.bloqueos,
    riesgos: row.riesgos,
    momentosClave: row.momentosClave,
    cambios: row.cambios,
    toneVersions: row.toneVersions,
    model: row.model,
  };
}

function toTrackedTask(row: TaskRow): TrackedTask {
  return {
    id: row.id,
    descripcion: row.descripcion,
    responsable: row.responsable,
    fechaLimite: row.fechaLimite,
    prioridad: row.prioridad,
    contexto: row.contexto,
    minuto: row.minuto,
    status: row.status,
    updatedAt: row.updatedAt,
  };
}
