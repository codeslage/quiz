import type { APIContext } from 'astro';
import { afterEach, expect, it, vi } from 'vitest';
import { POST as resume } from './resume.ts';
import { POST as save } from './save.ts';

const source = '192.0.2.10';
const allow = vi.fn<(source: string) => boolean>();
const limiter = vi.fn<(kind: string) => { allow: typeof allow }>(() => ({ allow }));

vi.mock('../../../server/runtime.ts', () => ({
  getDb: () => ({}),
  getPublicConfig: () => ({ trustProxy: false }),
  getRateLimiter: (kind: string) => limiter(kind),
}));

afterEach(() => {
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

for (const [route, post, invalid] of [
  ['save', save, 400],
  ['resume', resume, 404],
] as const) {
  const send = (body: string) =>
    post({
      request: new Request('https://example.org/api/heroes/' + route, { method: 'POST', body }),
      clientAddress: source,
    } as APIContext);

  it(`AK-39: ${route} begrenzt auf 16 KiB und behandelt ungültiges JSON wie eine ungültige Form`, async () => {
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
    allow.mockReturnValue(true);
    expect((await send('ä'.repeat(8193))).status).toBe(413);
    const response = await send('ä'.repeat(8192));
    expect(response.status).toBe(invalid);
    if (route === 'resume')
      expect(await response.json()).toEqual({ error: 'Spielcode nicht gefunden oder abgelaufen.' });
  });

  it(`AK-33, AK-39: ${route} begrenzt je IP und protokolliert weder IP noch Code`, async () => {
    const logs = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    allow.mockReturnValue(false);
    expect((await send('{"saveCode":"ABCDE23456"}')).status).toBe(429);
    expect(limiter).toHaveBeenCalledWith(route);
    expect(allow).toHaveBeenCalledWith(source);
    expect(logs).toHaveBeenCalledOnce();
    expect(JSON.stringify(logs.mock.calls)).not.toContain(source);
    expect(JSON.stringify(logs.mock.calls)).not.toContain('ABCDE23456');
  });
}
