export interface Logger {
  error(message: string, error: unknown): void;
  /** Algo que no ha ido como se esperaba pero que se ha resuelto (por ejemplo, pasar al proveedor de respaldo). */
  warn(message: string, error?: unknown): void;
}
