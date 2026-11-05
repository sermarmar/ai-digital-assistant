import type { PersonStore } from '../ports/person-store';

// "Soy…": la persona cuyas tareas se enseñan primero
export class RememberPerson {
  constructor(private readonly store: PersonStore) {}

  current(): string | null {
    return this.store.get();
  }

  execute(name: string | null): void {
    this.store.set(name?.trim() || null);
  }
}
