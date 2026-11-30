import type { APIRoute } from 'astro';
import { clientIp } from '../../server/client-ip.ts';
import { log } from '../../server/log.ts';
import { submitRun } from '../../server/runs.ts';
import { getDb, getPublicConfig, getRateLimiter } from '../../server/runtime.ts';

// Eine Einsendung ist klein (Antwort-IDs); alles darüber wird nicht gelesen (Review PR-5).
const MAX_BODY_BYTES = 64 * 1024;

const reject = (status: 400 | 413 | 429, reason: string, error: string) => {
  log.info('run rejected', { reason, status });
  return Response.json({ error }, { status });
};

function parse(text: string): { ok: true; body: unknown } | { ok: false } {
  try {
    return { ok: true, body: JSON.parse(text) };
  } catch {
    return { ok: false };
  }
}

// Einsendung eines abgeschlossenen Durchgangs (Plan 01, Endpunkte). Antworten: 201, 400, 404, 413, 429. Die Grenze
// des Rate-Limits hängt davon ab, ob über einen Gruppen-Link gespielt wurde (AK-20); kaputtes JSON zählt öffentlich.
export const POST: APIRoute = async ({ request, clientAddress }) => {
  if (Number(request.headers.get('content-length') ?? 0) > MAX_BODY_BYTES) {
    return reject(413, 'too large', 'Einsendung zu groß.');
  }
  const text = await request.text();
  if (text.length > MAX_BODY_BYTES) return reject(413, 'too large', 'Einsendung zu groß.');
  const parsed = parse(text);
  const isGroup = parsed.ok && typeof parsed.body === 'object' && parsed.body !== null && 'playCode' in parsed.body;
  const source = clientIp(request, clientAddress, getPublicConfig().trustProxy);
  if (!getRateLimiter(isGroup ? 'group' : 'public').allow(source)) {
    return reject(429, 'rate limit', 'Zu viele Einsendungen. Bitte später noch einmal versuchen.');
  }
  if (!parsed.ok) return reject(400, 'invalid json', 'Ungültige Einsendung.');
  const outcome = await submitRun(getDb(), parsed.body);
  return Response.json(outcome.body, { status: outcome.status });
};
