import type { z } from 'zod';

export type RequestError = { ok: false; message: string; status?: number };

export async function postGame<T>(
  route: 'step' | 'save' | 'resume',
  input: unknown,
  schema: z.ZodType<T>,
  fallback: string,
): Promise<{ ok: true; body: T } | RequestError> {
  try {
    const response = await fetch('/api/heroes/' + route, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(input),
    });
    const body: unknown = await response.json().catch((error: unknown) => {
      if (error instanceof SyntaxError) return undefined;
      throw error;
    });
    if (response.ok) {
      const parsed = schema.safeParse(body);
      return parsed.success ? { ok: true, body: parsed.data } : { ok: false, message: fallback };
    }
    const error = body && typeof body === 'object' && 'error' in body ? body.error : undefined;
    return {
      ok: false,
      status: response.status,
      message: typeof error === 'string' ? error : `${fallback} (Fehler ${response.status})`,
    };
  } catch (error) {
    console.error('heroes request failed', route, error);
    return { ok: false, message: `${fallback} Keine Verbindung zum Server.` };
  }
}
