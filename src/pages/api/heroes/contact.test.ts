import type { APIContext } from 'astro';
import { expect, it, vi } from 'vitest';
import { POST } from './contact.ts';

// AK-32: Die Kontaktanfrage wird nur bis 4 KiB gelesen; kaputtes JSON wird vor jedem Datenbankzugriff abgelehnt.
const post = (body: string) =>
  POST({ request: new Request('https://example.org/api/heroes/contact', { method: 'POST', body }) } as APIContext);

it.each([
  ['über 4 KiB', 'x'.repeat(4097), 413],
  ['kaputtes JSON', '{', 400],
])('lehnt %s ab und protokolliert nur Grund und Weg', async (_, body, status) => {
  const logs = vi.spyOn(console, 'log').mockImplementation(() => undefined);
  expect((await post(body)).status).toBe(status);
  expect(JSON.parse(String(logs.mock.calls[0]![0]))).toMatchObject({ route: 'contact', status });
});
