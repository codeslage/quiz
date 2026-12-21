import type { APIRoute } from 'astro';
import { createContact } from '../../../server/heroes/contacts.ts';
import { readJsonBody } from '../../../server/json-body.ts';
import { log } from '../../../server/log.ts';
import { clientIp } from '../../../server/client-ip.ts';
import { getDb, getPublicConfig, getRateLimiter } from '../../../server/runtime.ts';

// Name, E-Mail, Wünsche, Rollen und zwei Einwilligungen passen weit unter 4 KiB; alles darüber wird nicht gelesen.
const MAX_BODY_BYTES = 4 * 1024;

const reject = (status: 400 | 413 | 429, reason: string, error: string) => {
  log.info('heroes request rejected', { route: 'contact', reason, status });
  return Response.json({ error }, { status });
};

// Kontaktanfrage nach der Hero Card (Plan 02, „Endpunkte und Seiten“; ADR 0008). Antworten: 201, 400, 413, 429. Die IP-Grenze ist die des Spiels (Bereich „heroes“), die Quelle wird nie protokolliert.
export const POST: APIRoute = async ({ request, clientAddress }) => {
  if (!getRateLimiter('heroes').allow(clientIp(request, clientAddress, getPublicConfig().trustProxy))) {
    return reject(429, 'rate limit', 'Zu viele Anfragen. Bitte später erneut versuchen.');
  }
  const parsed = await readJsonBody(request, MAX_BODY_BYTES);
  if (!parsed.ok) {
    return parsed.reason === 'too large'
      ? reject(413, parsed.reason, 'Anfrage zu groß.')
      : reject(400, parsed.reason, 'Ungültige Anfrage.');
  }
  const outcome = await createContact(getDb(), parsed.body);
  return Response.json(outcome.body, { status: outcome.status });
};
