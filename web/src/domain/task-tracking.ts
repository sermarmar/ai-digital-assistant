import type { Task } from './meeting';

// Reglas del seguimiento de tareas entre reuniones

/** A partir de cuántos días sin cambios una tarea pendiente merece un aviso (suave). */
export const STALE_AFTER_DAYS = 14;

const DAY_MS = 24 * 60 * 60 * 1000;

/** Días completos desde que la tarea cambió por última vez. */
export function daysSinceUpdate(task: Task, now: Date): number {
  return Math.floor((now.getTime() - task.updatedAt.getTime()) / DAY_MS);
}

/** Pendiente y sin moverse desde hace más de STALE_AFTER_DAYS días. */
export function isStale(task: Task, now: Date): boolean {
  return task.status === 'pendiente' && daysSinceUpdate(task, now) >= STALE_AFTER_DAYS;
}

/** Pendiente y con la fecha límite ya pasada (el mismo día todavía no cuenta). */
export function isOverdue(task: Task, now: Date): boolean {
  return task.status === 'pendiente' && task.fechaLimite !== null && task.fechaLimite < localIsoDay(now);
}

// "2026-10-28" en la hora local, para compararlo con las fechas límite (que no tienen hora)
function localIsoDay(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
