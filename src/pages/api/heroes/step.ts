import type { APIRoute } from 'astro';
import { log } from '../../../server/log.ts';
import { playStep } from '../../../server/heroes/play.ts';
import { getDb } from '../../../server/runtime.ts';

// Höchstens 48 Antworten aus je zwei UUIDs; alles darüber wird nicht gelesen.
const MAX_BODY_BYTES = 16 * 1024;

const reject = (status: 400 | 413, reason: string, error: string) => {
  log.info('heroes request rejected', { route: 'step', reason, status });
  return Response.json({ error }, { status });
};

function parse(text: string): { ok: true; body: unknown } | { ok: false } {
  try {
    return { ok: true, body: JSON.parse(text) };
  } catch {
    return { ok: false };
  }
}

// Ein Schritt des Spiels (Plan 02, „Endpunkte und Seiten“; ADR 0006). Antworten: 200, 400, 404, 413.
export const POST: APIRoute = async ({ request }) => {
  if (Number(request.headers.get('content-length') ?? 0) > MAX_BODY_BYTES) {
    return reject(413, 'too large', 'Anfrage zu groß.');
  }
  const text = await request.text();
  if (text.length > MAX_BODY_BYTES) return reject(413, 'too large', 'Anfrage zu groß.');
  const parsed = parse(text);
  if (!parsed.ok) return reject(400, 'invalid json', 'Ungültige Anfrage.');
  const outcome = await playStep(getDb(), parsed.body);
  return Response.json(outcome.body, { status: outcome.status });
};
