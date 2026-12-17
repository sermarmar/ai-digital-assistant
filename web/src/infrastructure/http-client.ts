// Lo común a los adaptadores que hablan con el servicio api.
// En desarrollo, Vite redirige /api al servicio api (ver vite.config.ts).
const API_BASE = '/api';

export async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, init);
  } catch {
    throw new Error('No se ha podido conectar con el servidor.');
  }
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { error?: string; message?: string } | null;
    // Fastify contesta así cuando la ruta no existe: el api en marcha es anterior a esta web
    if (response.status === 404 && body?.message?.startsWith('Route ')) {
      throw new Error('El servidor en marcha no tiene esta función todavía. Reinicia la app con scripts/start.sh.');
    }
    throw new Error(body?.error ?? `El servidor ha respondido con el error ${response.status}.`);
  }
  return (response.status === 204 ? undefined : await response.json()) as T;
}

export function jsonBody(method: string, body: unknown): RequestInit {
  return { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) };
}

// En JSON las fechas llegan como texto

export function withDate<T extends { createdAt: string }>(json: T): Omit<T, 'createdAt'> & { createdAt: Date } {
  return { ...json, createdAt: new Date(json.createdAt) };
}

export function withUpdatedAt<T extends { updatedAt: string }>(json: T): Omit<T, 'updatedAt'> & { updatedAt: Date } {
  return { ...json, updatedAt: new Date(json.updatedAt) };
}
