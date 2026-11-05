// Minutos de la reunión en el formato en que Claude ve la transcripción: "m:ss" desde el
// inicio, sin horas (en una reunión de más de una hora los minutos pasan de 59: "75:04").

/** "m:ss". También acepta "h:mm:ss", por si Claude lo escribe así en reuniones largas. */
export const TIMESTAMP_PATTERN = /^(\d+:)?\d+:[0-5]\d$/;

/** 75.4 → "1:15"; 4504 → "75:04" */
export function formatTimestamp(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = Math.floor(totalSeconds % 60);
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}
