/**
 * Para qué se usa el modelo. Cada adaptador decide qué modelo concreto es: en Claude, Haiku
 * para "fast" y Sonnet para "main"; en Babel, el mismo modelo con más o menos razonamiento.
 */
export type ModelTier = 'fast' | 'main';

export interface TextGenerationRequest {
  tier: ModelTier;
  system: string;
  prompt: string;
  /**
   * Pide que conteste el proveedor de respaldo, si lo hay. Se usa al reintentar después de una
   * respuesta inservible (por ejemplo, un JSON que no cumple el esquema). Sin respaldo no cambia nada.
   */
  useFallback?: boolean;
}

export interface GeneratedText {
  text: string;
  /** El modelo que ha contestado, para guardarlo con el resumen. */
  model: string;
}

export interface TextGenerator {
  generate(request: TextGenerationRequest): Promise<GeneratedText>;
}

// Los adaptadores traducen sus errores a estos dos, con un mensaje que se puede enseñar al usuario.

export class TextGenerationError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'TextGenerationError';
  }
}

export class UsageLimitError extends TextGenerationError {
  constructor(options?: ErrorOptions) {
    super('Se ha alcanzado el límite de uso de Claude. Inténtalo de nuevo más tarde.', options);
    this.name = 'UsageLimitError';
  }
}
