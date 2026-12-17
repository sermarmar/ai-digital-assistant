import type { Logger } from '../../../application/ports/out/logger.js';

export class ConsoleLogger implements Logger {
  error(message: string, error: unknown): void {
    console.error(message, error);
  }

  // Sin la traza: el aviso ya dice qué ha pasado, basta con el motivo
  warn(message: string, error?: unknown): void {
    if (error === undefined) return console.warn(message);
    const reason = error instanceof Error ? error.message : String(error);
    const cause = error instanceof Error && error.cause !== undefined ? describe(error.cause) : '';
    console.warn(`${message} Motivo: ${reason}${cause ? ` (${cause})` : ''}`);
  }
}

function describe(cause: unknown): string {
  if (cause instanceof Error) return [cause.message, describe(cause.cause)].filter(Boolean).join(': ');
  return typeof cause === 'string' ? cause : '';
}
