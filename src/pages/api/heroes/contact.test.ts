import type { APIContext } from 'astro';
import { beforeEach, expect, it, vi } from 'vitest';
import { POST } from './contact.ts';

// AK-32: Die Kontaktanfrage wird nur bis 4 KiB gelesen; kaputtes JSON wird vor jedem Datenbankzugriff abgelehnt.
// Wie der Spielabschluss hat der Weg eine IP-Grenze im Bereich „heroes“ (ADR 0004); die Quelle wird nie protokolliert.
const SOURCE = '203.0.113.7';
const allow = vi.fn<(source: string) => boolean>();
const createContact = vi.fn();

vi.mock('../../../server/runtime.ts', () => ({
  getDb: () => ({}),
  getPublicConfig: () => ({ trustProxy: false }),
  getRateLimiter: (kind: string) => (kind === 'heroes' ? { allow } : undefined),
}));
vi.mock('../../../server/heroes/contacts.ts', () => ({
  createContact: (...args: unknown[]) => createContact(...args),
}));

const post = (body: string) =>
  POST({
    request: new Request('https://example.org/api/heroes/contact', { method: 'POST', body }),
    clientAddress: SOURCE,
  } as APIContext);

beforeEach(() => {
  allow.mockReset().mockReturnValue(true);
  createContact.mockReset().mockResolvedValue({ status: 201, body: {} });
});

it.each([
  ['über 4 KiB', 'x'.repeat(4097), 413],
  ['kaputtes JSON', '{', 400],
])('lehnt %s ab und protokolliert nur Grund und Weg', async (_, body, status) => {
  const logs = vi.spyOn(console, 'log').mockImplementation(() => undefined);
  expect((await post(body)).status).toBe(status);
  expect(JSON.parse(String(logs.mock.calls[0]![0]))).toMatchObject({ route: 'contact', status });
});

it('zählt die Anfrage je Quelle im Bereich „heroes“ und legt sie an', async () => {
  expect((await post('{"a":1}')).status).toBe(201);
  expect(allow).toHaveBeenCalledWith(SOURCE);
  expect(createContact).toHaveBeenCalledOnce();
});

it('antwortet über der Grenze mit 429, ohne etwas anzulegen, und protokolliert weder Quelle noch Inhalt', async () => {
  allow.mockReturnValue(false);
  const logs = vi.spyOn(console, 'log').mockImplementation(() => undefined);
  expect((await post('{"name":"Erika"}')).status).toBe(429);
  expect(createContact).not.toHaveBeenCalled();
  expect(logs).toHaveBeenCalledOnce();
  const line = String(logs.mock.calls[0]![0]);
  expect(JSON.parse(line)).toMatchObject({ route: 'contact', status: 429 });
  expect(line).not.toContain(SOURCE);
  expect(line).not.toContain('Erika');
});
