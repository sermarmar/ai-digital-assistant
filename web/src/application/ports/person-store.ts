// Quién está usando la app, para enseñarle primero sus tareas. No hay cuentas de usuario,
// así que se recuerda en el navegador.
export interface PersonStore {
  get(): string | null;
  /** null para olvidarlo. */
  set(name: string | null): void;
}
