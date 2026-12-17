// Mismo modelo que el dominio del servicio api (las claves del resumen van en español)

export type MeetingStatus = 'transcribiendo' | 'resumiendo' | 'listo' | 'error';

export interface Meeting {
  id: string;
  title: string;
  /** Nombre que comparten las reuniones que van seguidas; el resumen se compara con la anterior. */
  series: string | null;
  createdAt: Date;
  durationSeconds: number | null;
  language: string;
  status: MeetingStatus;
  errorMessage: string | null;
}

export interface TranscriptSegment {
  startSeconds: number;
  endSeconds: number;
  text: string;
}

export interface Transcript {
  text: string;
  segments: TranscriptSegment[];
}

// Los minutos ("minuto", "desde", "hasta") van en formato "m:ss" desde el inicio (ver timestamp.ts)

export type TaskPriority = 'alta' | 'media' | 'baja';
export type TaskStatus = 'pendiente' | 'hecha';

export interface Task {
  id: string;
  status: TaskStatus;
  /** Cuándo cambió por última vez (al crearla, la fecha del resumen). */
  updatedAt: Date;
  descripcion: string;
  /** null se muestra como "Sin responsable". */
  responsable: string | null;
  /** AAAA-MM-DD */
  fechaLimite: string | null;
  prioridad: TaskPriority;
  contexto: string | null;
  minuto: string | null;
}

export interface Decision {
  que: string;
  porQue: string | null;
  alternativasDescartadas: string[];
  quienDecide: string | null;
}

export interface Topic {
  nombre: string;
  desde: string | null;
  hasta: string | null;
}

export interface KeyMoment {
  minuto: string;
  texto: string;
}

export interface TrafficLight {
  estado: 'verde' | 'amarillo' | 'rojo';
  motivo: string;
}

export interface ChangesSincePrevious {
  avances: string[];
  retrasos: string[];
  repetidos: string[];
}

// El resumen de la IA es el tono "serio"; los otros se generan cuando se piden y se guardan
export type SummaryTone = 'serio' | 'breve' | 'humor';
export type RewrittenTone = Exclude<SummaryTone, 'serio'>;

// Las reuniones resumidas antes de que existieran titular, semáforo y cambios los tienen a null
export interface Summary {
  /** La reunión en una frase que se lee en 10 segundos. */
  titular: string | null;
  palabrasClave: string[];
  semaforo: TrafficLight | null;
  resumen: string;
  decisiones: Decision[];
  tareas: Task[];
  temas: Topic[];
  temasAbiertos: string[];
  bloqueos: string[];
  riesgos: string[];
  momentosClave: KeyMoment[];
  /** Respecto a la reunión anterior de la misma serie. */
  cambios: ChangesSincePrevious | null;
  /** El resumen en los tonos que ya se han pedido. */
  toneVersions: Partial<Record<RewrittenTone, string>>;
  model: string;
}

export interface Diagram {
  type: 'mindmap' | 'flowchart' | 'timeline';
  mermaidCode: string;
}

export interface MeetingDetail extends Meeting {
  transcript: Transcript | null;
  summary: Summary | null;
  diagram: Diagram | null;
}

/** Una tarea pendiente junto con la reunión de la que salió. */
export interface PendingTask extends Task {
  meeting: Pick<Meeting, 'id' | 'title' | 'series' | 'createdAt'>;
}

/**
 * Resumida antes de que se extrajeran titular, semáforo, bloqueos, riesgos, etc. Se nota en el
 * titular, que en los resúmenes nuevos siempre está.
 */
export function isLegacySummary(summary: Summary): boolean {
  return summary.titular === null;
}

/** Para comparar nombres sin que importen mayúsculas, tildes ni espacios: "María " = "maria". */
export function personKey(name: string): string {
  return name.normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();
}

/** Los responsables de las tareas, sin repetir y por orden alfabético. */
export function responsibleNames(tasks: Task[]): string[] {
  const byKey = new Map<string, string>();
  for (const { responsable } of tasks) {
    if (responsable && !byKey.has(personKey(responsable))) byKey.set(personKey(responsable), responsable);
  }
  return [...byKey.values()].sort((a, b) => a.localeCompare(b, 'es'));
}

export function isAssignedTo(task: Task, person: string): boolean {
  return task.responsable !== null && personKey(task.responsable) === personKey(person);
}

const PRIORITY_ORDER: Record<TaskPriority, number> = { alta: 0, media: 1, baja: 2 };

/**
 * Primero las pendientes y, dentro de ellas, las de prioridad alta. Las hechas, al final.
 * Con el mismo estado y prioridad se mantiene el orden de la reunión.
 */
export function byPriority<T extends Task>(tasks: T[]): T[] {
  return [...tasks].sort(
    (a, b) =>
      Number(a.status === 'hecha') - Number(b.status === 'hecha') ||
      PRIORITY_ORDER[a.prioridad] - PRIORITY_ORDER[b.prioridad],
  );
}

/** El segmento de la transcripción que se estaba diciendo en ese segundo. */
export function segmentIndexAt(segments: TranscriptSegment[], seconds: number): number {
  let index = 0;
  segments.forEach((segment, i) => {
    if (segment.startSeconds <= seconds) index = i;
  });
  return index;
}

/** Las series que ya existen, sin repetir (sin distinguir mayúsculas) y por orden alfabético. */
export function seriesNames(meetings: Meeting[]): string[] {
  const byKey = new Map<string, string>();
  for (const { series } of meetings) {
    if (series && !byKey.has(series.toLowerCase())) byKey.set(series.toLowerCase(), series);
  }
  return [...byKey.values()].sort((a, b) => a.localeCompare(b, 'es'));
}

export function isProcessing(status: MeetingStatus): status is 'transcribiendo' | 'resumiendo' {
  return status === 'transcribiendo' || status === 'resumiendo';
}

// La misma regla que canResume en el dominio de api: se puede continuar si se quedó a medias
// después de transcribir, sin resumen. Sin transcripción no, porque el audio no se guarda.
// El mapa mental no cuenta: se crea aparte, desde Studio.
export function canResume(meeting: MeetingDetail): boolean {
  if (isProcessing(meeting.status)) return false;
  return meeting.transcript !== null && meeting.summary === null;
}
