import type { APIContext } from 'astro';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { POST } from './step.ts';

// T-14, AK-32: Grenze des Endpunkts. Kaputtes JSON und zu große Anfragen werden abgelehnt und nur mit Grund und
// Art des Wegs protokolliert; Ablauf und Ausgabe prüft src/server/heroes/play.int.test.ts.
const post = (payload: string) =>
  POST({
    request: new Request('http://127.0.0.1/api/heroes/step', { method: 'POST', body: payload }),
  } as unknown as APIContext) as Promise<Response>;

function captureLog() {
  const lines: string[] = [];
  vi.spyOn(console, 'log').mockImplementation((...args: unknown[]) => void lines.push(args.join(' ')));
  return lines;
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe('POST /api/heroes/step', () => {
  it('lehnt kaputtes JSON mit 400 ab und protokolliert nur den Grund', async () => {
    const lines = captureLog();
    const response = await post('{"code":"DEMOHEROES"');
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: 'Ungültige Anfrage.' });
    expect(lines.map((line) => JSON.parse(line) as unknown)).toEqual([
      { level: 'info', msg: 'heroes request rejected', route: 'step', reason: 'invalid json', status: 400 },
    ]);
  });

  it('lehnt zu große Anfragen mit 413 ab, ohne sie zu prüfen', async () => {
    const lines = captureLog();
    expect((await post('x'.repeat(70 * 1024))).status).toBe(413);
    expect(lines.join('\n')).toContain('"reason":"too large"');
  });

  it('antwortet auf eine gültige Anfrage mit unbekanntem Code mit 404 als JSON', async () => {
    captureLog();
    vi.stubEnv('HEROES_TEAM_EMAILS', 'team@example.org');
    const response = await post(JSON.stringify({ code: 'UNBEKANNT2', rotation: 0, firstPlay: true, answers: [] }));
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: 'Diesen Spiel-Link gibt es nicht oder nicht mehr.' });
  });
});
