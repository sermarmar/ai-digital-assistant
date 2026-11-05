// Formatos de fecha y duración en español, compartidos por la interfaz y las exportaciones

const dateFormatter = new Intl.DateTimeFormat('es-ES', { dateStyle: 'medium', timeStyle: 'short' });

export function formatDate(date: Date): string {
  return dateFormatter.format(date);
}

const dayFormatter = new Intl.DateTimeFormat('es-ES', { dateStyle: 'medium' });

/** "2026-10-30" → "30 oct 2026". Se lee como fecha local, sin hora, para que no cambie de día. */
export function formatDay(isoDate: string): string {
  const [year, month, day] = isoDate.split('-').map(Number);
  return dayFormatter.format(new Date(year ?? 0, (month ?? 1) - 1, day ?? 1));
}

/** Como formatDate, pero sin la hora: "28 oct 2026". */
export function formatDateOnly(date: Date): string {
  return dayFormatter.format(date);
}

/** 3725 → "1 h 2 min"; 95 → "1 min 35 s" */
export function formatDuration(totalSeconds: number): string {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = Math.floor(totalSeconds % 60);
  if (hours > 0) return `${hours} h ${minutes} min`;
  if (minutes > 0) return `${minutes} min ${seconds} s`;
  return `${seconds} s`;
}

/** Para cifras que tienen que caber en poco sitio. 3725 → "1 h 2 min"; 1530 → "25 min"; 40 → "40 s" */
export function formatShortDuration(totalSeconds: number): string {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.round((totalSeconds % 3600) / 60);
  if (hours > 0) return minutes > 0 ? `${hours} h ${minutes} min` : `${hours} h`;
  if (totalSeconds >= 60) return `${minutes} min`;
  return `${Math.round(totalSeconds)} s`;
}

/** countLabel(1, 'bloqueo', 'bloqueos') → "1 bloqueo"; con 0 o más de 1, el plural */
export function countLabel(count: number, singular: string, plural: string): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

/** 75.4 → "01:15"; 3725 → "1:02:05" */
export function formatClock(totalSeconds: number): string {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = Math.floor(totalSeconds % 60);
  const mmss = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  return hours > 0 ? `${hours}:${mmss}` : mmss;
}
