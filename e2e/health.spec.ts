import { expect, test } from '@playwright/test';

// AK-25: Die mit Compose gestartete Plattform antwortet samt Datenbank.
test('GET /health ist grün', async ({ request }) => {
  const response = await request.get('/health');
  expect(response.status()).toBe(200);
  expect(await response.json()).toEqual({ status: 'ok' });
});
