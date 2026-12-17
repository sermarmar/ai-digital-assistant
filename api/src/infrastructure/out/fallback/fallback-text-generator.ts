import type { Logger } from '../../../application/ports/out/logger.js';
import type {
  GeneratedText,
  TextGenerationRequest,
  TextGenerator,
} from '../../../application/ports/out/text-generator.js';

// Después de un fallo del principal, cuánto tiempo se va directo al de respaldo
const COOLDOWN_MS = 5 * 60 * 1000;

export interface NamedTextGenerator {
  /** Para los mensajes del log: "Babel", "Claude". */
  name: string;
  generator: TextGenerator;
}

// Usa el proveedor principal (Babel) y, si falla, el de respaldo (Claude). Tras un fallo va
// directo al de respaldo durante unos minutos: en una reunión larga, troceada en varias llamadas,
// no merece la pena esperar a que el principal vuelva a fallar en cada trozo.
export class FallbackTextGenerator implements TextGenerator {
  private primaryFailedAt: number | null = null;

  constructor(
    private readonly primary: NamedTextGenerator,
    private readonly fallback: NamedTextGenerator,
    private readonly logger: Logger,
    private readonly cooldownMs = COOLDOWN_MS,
  ) {}

  async generate(request: TextGenerationRequest): Promise<GeneratedText> {
    // Es un reintento tras una respuesta inservible del principal: que conteste el de respaldo
    if (request.useFallback) {
      this.logger.warn(`La respuesta de ${this.primary.name} no servía; se reintenta con ${this.fallback.name}.`);
      return this.fallback.generator.generate(request);
    }
    if (this.primaryFailedAt !== null && Date.now() - this.primaryFailedAt < this.cooldownMs) {
      return this.fallback.generator.generate(request);
    }

    try {
      const result = await this.primary.generator.generate(request);
      this.primaryFailedAt = null;
      return result;
    } catch (error) {
      this.primaryFailedAt = Date.now();
      this.logger.warn(
        `${this.primary.name} ha fallado; se usa ${this.fallback.name} durante los próximos ${Math.round(this.cooldownMs / 60_000)} minutos.`,
        error,
      );
      return this.fallback.generator.generate(request);
    }
  }
}
