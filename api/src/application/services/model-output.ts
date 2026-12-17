import { z } from 'zod';
import { InvalidModelResponseError } from '../errors.js';
import type { TextGenerationRequest, TextGenerator } from '../ports/out/text-generator.js';

// Quita el bloque ```...``` si el modelo envuelve la respuesta en uno aunque se le pida que no
export function stripCodeFence(text: string): string {
  const match = text.trim().match(/^```[\w-]*\n([\s\S]*?)\n?```$/);
  return (match?.[1] ?? text).trim();
}

/**
 * Pide un JSON y lo valida con el esquema. Si no cumple, reintenta una sola vez, y ese reintento
 * lo contesta el proveedor de respaldo si lo hay (useFallback). Devuelve también qué modelo contestó.
 */
export async function generateValidatedJson<T>(
  textGenerator: TextGenerator,
  request: TextGenerationRequest,
  schema: z.ZodType<T>,
): Promise<{ value: T; model: string }> {
  const first = await textGenerator.generate(request);
  const firstResult = parseJson(first.text, schema);
  if (firstResult.ok) return { value: firstResult.value, model: first.model };

  const retryPrompt = `${request.prompt}\n\nTu respuesta anterior no era válida (${firstResult.error}). Devuelve únicamente el JSON con la forma indicada.`;
  const second = await textGenerator.generate({ ...request, prompt: retryPrompt, useFallback: true });
  const secondResult = parseJson(second.text, schema);
  if (secondResult.ok) return { value: secondResult.value, model: second.model };

  throw new InvalidModelResponseError(secondResult.error);
}

type ParseResult<T> = { ok: true; value: T } | { ok: false; error: string };

function parseJson<T>(text: string, schema: z.ZodType<T>): ParseResult<T> {
  let json: unknown;
  try {
    json = JSON.parse(stripCodeFence(text));
  } catch {
    return { ok: false, error: 'no es JSON' };
  }
  const result = schema.safeParse(json);
  return result.success
    ? { ok: true, value: result.data }
    : { ok: false, error: z.prettifyError(result.error) };
}
