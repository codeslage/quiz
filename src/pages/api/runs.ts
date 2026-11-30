import type { APIRoute } from 'astro';
import { clientIp } from '../../server/client-ip.ts';
import { log } from '../../server/log.ts';
import { submitRun } from '../../server/runs.ts';
import { getDb, getPublicConfig, getRateLimiter } from '../../server/runtime.ts';

const reject = (status: 400 | 429, reason: string, error: string) => {
  log.info('run rejected', { reason, status });
  return Response.json({ error }, { status });
};

// Einsendung eines abgeschlossenen Durchgangs (Plan 01, Endpunkte). Antworten: 201, 400, 404, 429. Die Grenze des
// Rate-Limits hängt davon ab, ob über einen Gruppen-Link gespielt wurde (AK-20).
export const POST: APIRoute = async ({ request, clientAddress }) => {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return reject(400, 'invalid json', 'Ungültige Einsendung.');
  }
  const kind = typeof body === 'object' && body !== null && 'playCode' in body ? 'group' : 'public';
  const source = clientIp(request, clientAddress, getPublicConfig().trustProxy);
  if (!getRateLimiter(kind).allow(source)) {
    return reject(429, 'rate limit', 'Zu viele Einsendungen. Bitte später noch einmal versuchen.');
  }
  const outcome = await submitRun(getDb(), body);
  return Response.json(outcome.body, { status: outcome.status });
};
