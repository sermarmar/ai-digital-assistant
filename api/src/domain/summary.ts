// Las claves van en español porque son las mismas que devuelve Claude en su JSON.
// Los minutos ("minuto", "desde", "hasta") van como los ve Claude en la transcripción:
// "m:ss" desde el inicio de la reunión (ver domain/timestamp.ts).

export const TASK_PRIORITIES = ['alta', 'media', 'baja'] as const;
export type TaskPriority = (typeof TASK_PRIORITIES)[number];

// Al resumir, todas las tareas empiezan pendientes
export const TASK_STATUSES = ['pendiente', 'hecha'] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

// El resumen que devuelve Claude es el tono "serio". Los otros dos se piden solo cuando
// alguien los quiere ver, a partir del resumen ya hecho, y se guardan para no repetirlos.
export const SUMMARY_TONES = ['serio', 'breve', 'humor'] as const;
export type SummaryTone = (typeof SUMMARY_TONES)[number];
export const REWRITTEN_TONES = ['breve', 'humor'] as const satisfies readonly SummaryTone[];
export type RewrittenTone = (typeof REWRITTEN_TONES)[number];

export const TRAFFIC_LIGHT_STATES = ['verde', 'amarillo', 'rojo'] as const;
export type TrafficLightState = (typeof TRAFFIC_LIGHT_STATES)[number];

export interface Task {
  descripcion: string;
  /** null si no hay responsable claro (la interfaz lo muestra como "Sin responsable"). */
  responsable: string | null;
  /** AAAA-MM-DD, o null si no se dijo ninguna fecha. */
  fechaLimite: string | null;
  prioridad: TaskPriority;
  /** Por qué hace falta la tarea. */
  contexto: string | null;
  /** Minuto de la transcripción en que se acordó. */
  minuto: string | null;
}

/** Una tarea ya guardada, con lo necesario para seguirla de una reunión a otra. */
export interface TrackedTask extends Task {
  id: string;
  status: TaskStatus;
  /** Cuándo cambió por última vez (al crearla, la fecha del resumen). */
  updatedAt: Date;
}

export interface Decision {
  que: string;
  porQue: string | null;
  alternativasDescartadas: string[];
  quienDecide: string | null;
}

export interface Topic {
  nombre: string;
  /** Minutos en que se empieza y se deja de hablar del tema. */
  desde: string | null;
  hasta: string | null;
}

export interface KeyMoment {
  minuto: string;
  texto: string;
}

/** Estado general: verde (todo bien), amarillo (atención) o rojo (bloqueado). */
export interface TrafficLight {
  estado: TrafficLightState;
  motivo: string;
}

/** Comparación con la reunión anterior de la misma serie. */
export interface ChangesSincePrevious {
  avances: string[];
  retrasos: string[];
  repetidos: string[];
}

// Las reuniones resumidas antes de que existieran titular, semáforo y cambios los tienen a null,
// y las listas nuevas (palabras clave, temas abiertos, bloqueos, riesgos y momentos clave) vacías.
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
  /** null si la reunión no tiene serie o es la primera de su serie. */
  cambios: ChangesSincePrevious | null;
  /** El resumen reescrito en los tonos que ya se han pedido. */
  toneVersions: Partial<Record<RewrittenTone, string>>;
  model: string;
}

/** El resumen tal como está guardado: sus tareas ya tienen id y estado. */
export interface StoredSummary extends Omit<Summary, 'tareas'> {
  tareas: TrackedTask[];
}
