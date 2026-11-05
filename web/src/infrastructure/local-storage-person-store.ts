import type { PersonStore } from '../application/ports/person-store';

const KEY = 'asistente-reuniones.persona';

// localStorage puede fallar (modo privado, almacenamiento bloqueado): en ese caso la app
// funciona igual, solo que no recuerda quién eres
export class LocalStoragePersonStore implements PersonStore {
  get(): string | null {
    try {
      return window.localStorage.getItem(KEY);
    } catch {
      return null;
    }
  }

  set(name: string | null): void {
    try {
      if (name) window.localStorage.setItem(KEY, name);
      else window.localStorage.removeItem(KEY);
    } catch {
      // Sin almacenamiento: se olvida al recargar
    }
  }
}
