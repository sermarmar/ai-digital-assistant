import type { ReadingPreferences } from '../ports/reading-preferences';

const SCALES = [0.9, 1, 1.15, 1.3, 1.5, 1.75];

// El tamaño del texto de la transcripción y el chat, por pasos y recordado en el navegador
export class AdjustTextSize {
  constructor(private readonly preferences: ReadingPreferences) {}

  current(): number {
    const saved = this.preferences.getTextScale();
    return SCALES.reduce((closest, scale) => (Math.abs(scale - saved) < Math.abs(closest - saved) ? scale : closest));
  }

  /** step: +1 para agrandar, -1 para reducir. Devuelve la nueva escala. */
  execute(step: 1 | -1): number {
    const index = SCALES.indexOf(this.current());
    const next = SCALES[Math.min(SCALES.length - 1, Math.max(0, index + step))] ?? 1;
    this.preferences.setTextScale(next);
    return next;
  }

  canGrow(scale: number): boolean {
    return scale < (SCALES[SCALES.length - 1] ?? 1);
  }

  canShrink(scale: number): boolean {
    return scale > (SCALES[0] ?? 1);
  }
}
