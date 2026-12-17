import {
  TextGenerationError,
  type GeneratedText,
  type ModelTier,
  type TextGenerationRequest,
  type TextGenerator,
} from '../../../application/ports/out/text-generator.js';

// Babel: el modelo de IA de la empresa, servido por un proxy LiteLLM con la API de OpenAI
// (POST /chat/completions). Tiene un solo modelo; "fast" y "main" cambian cuánto razona.
const REASONING_EFFORT: Record<ModelTier, string> = { fast: 'low', main: 'high' };
// El razonamiento cuenta dentro de este límite, así que hay que dejar margen para la respuesta
const MAX_TOKENS = 16_000;
// Un resumen con razonamiento alto tarda alrededor de un minuto
const TIMEOUT_MS = 3 * 60 * 1000;
// Babel a veces cuela caracteres chinos, japoneses o coreanos en mitad de un texto en español
const FOREIGN_SCRIPT = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uac00-\ud7af]/;
// Lo que da Node cuando no se fía del certificado, por ejemplo si un proxy de la empresa
// (Netskope) lo firma con una CA que Node no conoce
const CERTIFICATE_ERRORS = new Set([
  'SELF_SIGNED_CERT_IN_CHAIN',
  'DEPTH_ZERO_SELF_SIGNED_CERT',
  'UNABLE_TO_GET_ISSUER_CERT_LOCALLY',
  'UNABLE_TO_VERIFY_LEAF_SIGNATURE',
]);

export interface BabelConfig {
  /** Termina en /v1, por ejemplo https://...azurecontainerapps.io/v1 */
  baseUrl: string;
  apiKey: string;
  model: string;
}

// fetch envuelve el error de red: TypeError "fetch failed" con el de verdad en cause (y su código)
function networkErrorCode(error: unknown): string | undefined {
  let current: unknown = error;
  while (current instanceof Error) {
    const code = (current as Error & { code?: unknown }).code;
    if (typeof code === 'string') return code;
    current = current.cause;
  }
  return undefined;
}

// Solo lo que se usa de la respuesta de /chat/completions
interface ChatCompletion {
  model?: string;
  choices?: { finish_reason?: string; message?: { content?: string | null } }[];
}

export class BabelTextGenerator implements TextGenerator {
  constructor(private readonly config: BabelConfig) {}

  async generate({ tier, system, prompt }: TextGenerationRequest): Promise<GeneratedText> {
    let response: Response;
    try {
      response = await fetch(`${this.config.baseUrl.replace(/\/+$/, '')}/chat/completions`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${this.config.apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: this.config.model,
          reasoning_effort: REASONING_EFFORT[tier],
          max_tokens: MAX_TOKENS,
          messages: [
            { role: 'system', content: system },
            { role: 'user', content: prompt },
          ],
        }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (error) {
      if (CERTIFICATE_ERRORS.has(networkErrorCode(error) ?? '')) {
        throw new TextGenerationError(
          'No se ha podido conectar con Babel: Node no se fía del certificado (la red de la empresa inspecciona el tráfico con su propia CA). Arranca con scripts/start.sh, que usa los certificados del sistema.',
          { cause: error },
        );
      }
      // Sin red o sin VPN, el nombre no se resuelve o se ha agotado el tiempo
      throw new TextGenerationError('No se ha podido conectar con Babel.', { cause: error });
    }

    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      // El proxy limita cuántas peticiones seguidas acepta (por ejemplo, al crear varios materiales a la vez)
      if (response.status === 429) {
        throw new TextGenerationError(
          'Babel está recibiendo demasiadas peticiones seguidas (error 429). Espera un minuto y vuelve a intentarlo.',
          { cause: detail.slice(0, 500) },
        );
      }
      throw new TextGenerationError(`Babel ha respondido con el error ${response.status}.`, {
        cause: detail.slice(0, 500),
      });
    }

    let body: ChatCompletion;
    try {
      body = (await response.json()) as ChatCompletion;
    } catch (error) {
      throw new TextGenerationError('Babel ha devuelto una respuesta que no se puede leer.', { cause: error });
    }

    const choice = body.choices?.[0];
    if (choice?.finish_reason === 'length') {
      throw new TextGenerationError('La respuesta de Babel se ha cortado por ser demasiado larga.');
    }
    const text = choice?.message?.content?.trim() ?? '';
    if (!text) throw new TextGenerationError('Babel ha devuelto una respuesta vacía.');
    if (FOREIGN_SCRIPT.test(text)) {
      throw new TextGenerationError('Babel ha devuelto texto con caracteres de otro alfabeto.');
    }
    return { text, model: body.model ?? this.config.model };
  }
}
