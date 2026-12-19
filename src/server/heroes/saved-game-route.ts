import type { APIRoute } from 'astro';
import { clientIp } from '../client-ip.ts';
import { readJsonBody } from '../json-body.ts';
import { errorKind, log } from '../log.ts';
import { getDb, getPublicConfig, getRateLimiter } from '../runtime.ts';
import { resumeGame, saveGame } from './saved-games.ts';

const actions = { save: saveGame, resume: resumeGame };

export function savedGameRoute(route: keyof typeof actions): APIRoute {
  return async ({ request, clientAddress }) => {
    const parsed = await readJsonBody(request, 16 * 1024);
    if (!parsed.ok && parsed.reason === 'too large') {
      log.info('heroes request rejected', { route, reason: parsed.reason, status: 413 });
      return Response.json({ error: 'Anfrage zu groß.' }, { status: 413 });
    }
    try {
      // Auch ungültiges JSON unterliegt dem Limit und der einheitlichen Ablehnung beim Fortsetzen.
      const outcome = await actions[route](getDb(), parsed.ok ? parsed.body : undefined, {
        source: clientIp(request, clientAddress, getPublicConfig().trustProxy),
        limiter: getRateLimiter(route),
      });
      return Response.json(outcome.body, { status: outcome.status, headers: { 'cache-control': 'no-store' } });
    } catch (error) {
      log.error('heroes request failed', { route, error: errorKind(error) });
      return Response.json({ error: 'Serverfehler. Bitte später erneut versuchen.' }, { status: 500 });
    }
  };
}
