import type { APIRoute } from 'astro';
import { createBurstCounter } from '../../../server/heroes/burst.ts';
import { loadBurstLimit } from '../../../server/config.ts';
import { log } from '../../../server/log.ts';
import { playStep } from '../../../server/heroes/play.ts';
import { clientIp } from '../../../server/client-ip.ts';
import { readJsonBody } from '../../../server/json-body.ts';
import { getDb, getPublicConfig, getRateLimiter } from '../../../server/runtime.ts';

let burst: ReturnType<typeof createBurstCounter> | undefined;
function getHeroesBurstCounter() {
  burst ??= createBurstCounter({ limit: loadBurstLimit(process.env), windowMs: 60_000, now: Date.now });
  return burst;
}

// Höchstens 48 Antworten aus je zwei UUIDs; alles darüber wird nicht gelesen.
const MAX_BODY_BYTES = 16 * 1024;

const reject = (status: 400 | 413, reason: string, error: string) => {
  log.info('heroes request rejected', { route: 'step', reason, status });
  return Response.json({ error }, { status });
};

// Ein Schritt des Spiels (Plan 02, „Endpunkte und Seiten“; ADR 0006). Antworten: 200, 400, 404, 413, 429.
export const POST: APIRoute = async ({ request, clientAddress }) => {
  const parsed = await readJsonBody(request, MAX_BODY_BYTES);
  if (!parsed.ok) {
    return parsed.reason === 'too large'
      ? reject(413, parsed.reason, 'Anfrage zu groß.')
      : reject(400, parsed.reason, 'Ungültige Anfrage.');
  }
  const outcome = await playStep(getDb(), parsed.body, {
    source: clientIp(request, clientAddress, getPublicConfig().trustProxy),
    limiter: getRateLimiter('heroes'),
    burst: getHeroesBurstCounter(),
  });
  return Response.json(outcome.body, { status: outcome.status });
};
