import type { ReadingPreferences } from '../application/ports/reading-preferences';

const TEXT_SCALE_KEY = 'asistente-reuniones.escala-texto';

// Si localStorage falla, la app funciona igual: solo que no recuerda el tamaño elegido
export class LocalStorageReadingPreferences implements ReadingPreferences {
  getTextScale(): number {
    try {
      const saved = Number(window.localStorage.getItem(TEXT_SCALE_KEY));
      return Number.isFinite(saved) && saved > 0 ? saved : 1;
    } catch {
      return 1;
    }
  }

  setTextScale(scale: number): void {
    try {
      window.localStorage.setItem(TEXT_SCALE_KEY, String(scale));
    } catch {
      // Sin almacenamiento: se olvida al recargar
    }
  }
}
