// Minutos de la reunión tal como los devuelve Claude: "m:ss" desde el inicio (en reuniones de
// más de una hora los minutos pasan de 59, "75:04"). También acepta "h:mm:ss".

/** "1:15" → 75; "75:04" → 4504; "1:02:03" → 3723. null si no tiene ese formato. */
export function parseTimestamp(timestamp: string): number | null {
  if (!/^(\d+:)?\d+:[0-5]\d$/.test(timestamp)) return null;
  return timestamp.split(':').reduce((total, part) => total * 60 + Number(part), 0);
}
