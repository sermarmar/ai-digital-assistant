import { z } from 'zod';

const envSchema = z.object({
  // Archivo de SQLite; una ruta relativa parte de la carpeta desde la que se arranca la API
  DATABASE_PATH: z.string().min(1).default('./data/reuniones.db'),
  // Carpeta donde espera el archivo subido mientras se transcribe
  UPLOADS_DIR: z.string().min(1).default('./data/uploads'),
  API_PORT: z.coerce.number().int().positive().default(3000),
  STT_URL: z.url(),
  // false desactiva Claude: con Babel configurado, se usa solo Babel y, si falla, no hay respaldo
  CLAUDE_ENABLED: z
    .enum(['true', 'false'])
    .default('true')
    .transform((value) => value === 'true'),
  CLAUDE_PROVIDER: z.enum(['subscription', 'api']).default('subscription'),
  ANTHROPIC_API_KEY: z.string().optional(),
  MODEL_FAST: z.string().min(1).default('claude-haiku-5-5'),
  MODEL_MAIN: z.string().min(1).default('claude-sonnet-5-5'),
  // Babel (proxy LiteLLM de la empresa). Con URL y clave, se usa primero y Claude queda de respaldo;
  // vacías, solo Claude
  BABEL_BASE_URL: z.union([z.literal(''), z.url()]).optional(),
  BABEL_API_KEY: z.string().optional(),
  BABEL_MODEL: z.string().min(1).default('Babel-LLM'),
});

export type Env = z.infer<typeof envSchema>;

export function loadEnv(): Env {
  const result = envSchema.safeParse(process.env);
  if (!result.success) {
    throw new Error(`Variables de entorno no válidas:\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}
