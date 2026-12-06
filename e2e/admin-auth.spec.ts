import { expect, test } from '@playwright/test';
import { adminSessionCookie } from './db.ts';

// AK-13: Admin-Oberfläche und ihre Aktionen nur nach Anmeldung des erlaubten Kontos.
const secret = process.env.BETTER_AUTH_SECRET ?? '';

test('ohne Anmeldung leitet /admin zur Anmeldeseite um', async ({ page }) => {
  await page.goto('/admin');
  await expect(page).toHaveURL(/\/admin\/login$/);
  await expect(page.getByRole('button', { name: 'Mit Google anmelden' })).toBeVisible();
});

test('ohne Anmeldung antworten Admin-Aktionen mit 401', async ({ request }) => {
  expect((await request.get('/api/admin/irgendwas')).status()).toBe(401);
  expect((await request.post('/api/admin/quizzes', { data: {} })).status()).toBe(401);
});

test('mit Sitzung des erlaubten Kontos öffnet sich die Admin-Startseite', async ({ page, context }) => {
  const cookie = await adminSessionCookie('e2e-admin@example.org', secret);
  await context.addCookies([{ ...cookie, domain: '127.0.0.1', path: '/' }]);
  await page.goto('/admin');
  await expect(page.locator('[data-admin]')).toHaveText('Angemeldet als e2e-admin@example.org');
});

test('mit Sitzung eines nicht erlaubten Kontos bleibt die Admin-Oberfläche zu', async ({ page, context }) => {
  const cookie = await adminSessionCookie('fremd@example.org', secret);
  await context.addCookies([{ ...cookie, domain: '127.0.0.1', path: '/' }]);
  await page.goto('/admin');
  await expect(page).toHaveURL(/\/admin\/login$/);
});

test('eine abgelehnte Anmeldung zeigt den Hinweis', async ({ page }) => {
  await page.goto('/admin/login?error=unable_to_create_user');
  await expect(page.getByRole('alert')).toHaveText('Dieses Konto ist für die Admin-Oberfläche nicht freigeschaltet.');
});

test('ein anderer Anmeldefehler zeigt einen allgemeinen Hinweis', async ({ page }) => {
  await page.goto('/admin/login?error=access_denied');
  await expect(page.getByRole('alert')).toHaveText('Die Anmeldung hat nicht geklappt. Bitte noch einmal versuchen.');
});

test('scheitert das Abmelden, bleibt die Seite stehen und zeigt den Fehler', async ({ page, context }) => {
  const cookie = await adminSessionCookie('e2e-admin@example.org', secret);
  await context.addCookies([{ ...cookie, domain: '127.0.0.1', path: '/' }]);
  await page.route('**/api/auth/sign-out', (route) => route.fulfill({ status: 500, json: {} }));
  await page.goto('/admin');
  await page.getByRole('button', { name: 'Abmelden' }).click();
  await expect(page.getByRole('alert')).toContainText('Abmelden ist fehlgeschlagen');
  await expect(page).toHaveURL(/\/admin$/);
});
