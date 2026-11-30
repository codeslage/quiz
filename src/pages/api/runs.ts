import type { APIRoute } from 'astro';
import { clientIp } from '../../server/client-ip.ts';
import { log } from '../../server/log.ts';
import { submitRun } from '../../server/runs.ts';
import { getDb, getPublicConfig, getRateLimiter } from '../../server/runtime.ts';

// Einsendung eines abgeschlossenen Durchgangs (Plan 01, Endpunkte). Antworten: 201, 400, 404, 429.
export const POST: APIRoute = async ({ request, clientAddress }) => {
  const source = clientIp(request, clientAddress, getPublicConfig().trustProxy);
  if (!getRateLimiter().allow(source)) {
    log.info('run rejected', { reason: 'rate limit', status: 429 });
    return Response.json({ error: 'Zu viele Einsendungen. Bitte später noch einmal versuchen.' }, { status: 429 });
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    log.info('run rejected', { reason: 'invalid json', status: 400 });
    return Response.json({ error: 'Ungültige Einsendung.' }, { status: 400 });
  }
  const outcome = await submitRun(getDb(), body);
  return Response.json(outcome.body, { status: outcome.status });
};
