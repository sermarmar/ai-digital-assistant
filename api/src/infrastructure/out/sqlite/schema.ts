import { sql } from 'drizzle-orm';
import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';
import { DIAGRAM_TYPES } from '../../../domain/diagram.js';
import { MEETING_STATUSES } from '../../../domain/meeting.js';
import { CHAT_ROLES, NOTEBOOK_ITEM_KINDS, type Citation } from '../../../domain/notebook.js';
import {
  TASK_PRIORITIES,
  TASK_STATUSES,
  type ChangesSincePrevious,
  type Decision,
  type KeyMoment,
  type RewrittenTone,
  type Topic,
  type TrafficLight,
} from '../../../domain/summary.js';
import type { TranscriptSegment } from '../../../domain/transcript.js';

// SQLite no tiene tipos para uuid, fechas ni JSON: los ids son UUID guardados como texto,
// las fechas se guardan en milisegundos y el JSON como texto (Drizzle hace la conversión).

export const meetings = sqliteTable('meetings', {
  id: text('id')
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  title: text('title').notNull(),
  titleIsProvisional: integer('title_is_provisional', { mode: 'boolean' }).notNull().default(false),
  series: text('series'),
  createdAt: integer('created_at', { mode: 'timestamp_ms' })
    .notNull()
    .$defaultFn(() => new Date()),
  durationSeconds: integer('duration_seconds'),
  language: text('language').notNull().default('es'),
  status: text('status', { enum: MEETING_STATUSES }).notNull().default('transcribiendo'),
  errorMessage: text('error_message'),
});

// Las tres tablas siguientes cuelgan de meetings (una fila por reunión como máximo)
// y se borran solas al borrar la reunión (onDelete: 'cascade').

export const transcripts = sqliteTable('transcripts', {
  id: text('id')
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  meetingId: text('meeting_id')
    .notNull()
    .unique()
    .references(() => meetings.id, { onDelete: 'cascade' }),
  text: text('text').notNull(),
  segments: text('segments', { mode: 'json' }).$type<TranscriptSegment[]>().notNull(),
});

// Las tareas del resumen están en su propia tabla (tasks). Las columnas que se añadieron
// después de la primera versión admiten null o tienen una lista vacía por defecto, que es
// lo que tienen las reuniones resumidas antes.
export const summaries = sqliteTable('summaries', {
  id: text('id')
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  meetingId: text('meeting_id')
    .notNull()
    .unique()
    .references(() => meetings.id, { onDelete: 'cascade' }),
  titular: text('titular'),
  palabrasClave: text('palabras_clave', { mode: 'json' }).$type<string[]>().notNull().default(sql`'[]'`),
  semaforo: text('semaforo', { mode: 'json' }).$type<TrafficLight>(),
  resumen: text('resumen').notNull(),
  decisiones: text('decisiones', { mode: 'json' }).$type<Decision[]>().notNull(),
  temas: text('temas', { mode: 'json' }).$type<Topic[]>().notNull(),
  temasAbiertos: text('temas_abiertos', { mode: 'json' }).$type<string[]>().notNull().default(sql`'[]'`),
  bloqueos: text('bloqueos', { mode: 'json' }).$type<string[]>().notNull().default(sql`'[]'`),
  riesgos: text('riesgos', { mode: 'json' }).$type<string[]>().notNull().default(sql`'[]'`),
  momentosClave: text('momentos_clave', { mode: 'json' }).$type<KeyMoment[]>().notNull().default(sql`'[]'`),
  cambios: text('cambios', { mode: 'json' }).$type<ChangesSincePrevious>(),
  toneVersions: text('tone_versions', { mode: 'json' })
    .$type<Partial<Record<RewrittenTone, string>>>()
    .notNull()
    .default(sql`'{}'`),
  model: text('model').notNull(),
});

// Una fila por tarea, en el mismo orden que en el resumen (position). Van en su propia tabla,
// y no como JSON dentro de summaries, para poder seguirlas de una reunión a otra.
export const tasks = sqliteTable(
  'tasks',
  {
    id: text('id')
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    meetingId: text('meeting_id')
      .notNull()
      .references(() => meetings.id, { onDelete: 'cascade' }),
    position: integer('position').notNull(),
    descripcion: text('descripcion').notNull(),
    responsable: text('responsable'),
    fechaLimite: text('fecha_limite'),
    prioridad: text('prioridad', { enum: TASK_PRIORITIES }).notNull().default('media'),
    contexto: text('contexto'),
    minuto: text('minuto'),
    status: text('status', { enum: TASK_STATUSES }).notNull().default('pendiente'),
    /** Cuándo cambió por última vez (al crearla, la fecha del resumen). */
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [index('tasks_meeting_id_idx').on(table.meetingId)],
);

export const diagrams = sqliteTable('diagrams', {
  id: text('id')
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  meetingId: text('meeting_id')
    .notNull()
    .unique()
    .references(() => meetings.id, { onDelete: 'cascade' }),
  type: text('type', { enum: DIAGRAM_TYPES }).notNull(),
  mermaidCode: text('mermaid_code').notNull(),
});

// El cuaderno de cada reunión: la conversación con la IA y los materiales de Studio y notas.
// Varias filas por reunión, que se borran con ella.

export const chatMessages = sqliteTable(
  'chat_messages',
  {
    id: text('id')
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    meetingId: text('meeting_id')
      .notNull()
      .references(() => meetings.id, { onDelete: 'cascade' }),
    role: text('role', { enum: CHAT_ROLES }).notNull(),
    text: text('text').notNull(),
    citations: text('citations', { mode: 'json' }).$type<Citation[]>().notNull().default(sql`'[]'`),
    model: text('model'),
    createdAt: integer('created_at', { mode: 'timestamp_ms' })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [index('chat_messages_meeting_id_idx').on(table.meetingId)],
);

// El contenido depende del tipo (kind) y es el JSON tal como lo devolvió la IA (ver domain/notebook.ts)
export const notebookItems = sqliteTable(
  'notebook_items',
  {
    id: text('id')
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    meetingId: text('meeting_id')
      .notNull()
      .references(() => meetings.id, { onDelete: 'cascade' }),
    kind: text('kind', { enum: NOTEBOOK_ITEM_KINDS }).notNull(),
    title: text('title').notNull(),
    content: text('content', { mode: 'json' }).$type<unknown>().notNull(),
    model: text('model'),
    createdAt: integer('created_at', { mode: 'timestamp_ms' })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [index('notebook_items_meeting_id_idx').on(table.meetingId)],
);
