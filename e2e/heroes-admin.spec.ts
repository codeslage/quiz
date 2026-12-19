import { expect, test, type BrowserContext } from '@playwright/test';
import { adminSessionCookie } from './db.ts';

// AK-26, ADR 0005: Die Redaktion von AI Heroes öffnet sich nur mit einer Sitzung des Beratungsteams
// (HEROES_TEAM_EMAILS aus playwright.config.ts). Sitzungen entstehen direkt in der E2E-Datenbank.
const secret = process.env.BETTER_AUTH_SECRET ?? '';
const TEAM = 'e2e-team@example.org';

async function signIn(context: BrowserContext, email: string): Promise<void> {
  const cookie = await adminSessionCookie(email, secret);
  await context.addCookies([{ ...cookie, domain: '127.0.0.1', path: '/' }]);
}

test('mit Sitzung des Beratungsteams öffnet sich die Startseite der Redaktion', async ({ page, context }) => {
  await signIn(context, TEAM);
  await page.goto('/heroes/admin');
  await expect(page).toHaveTitle('AI Heroes');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Redaktion');
  await expect(page.locator('[data-account]')).toHaveText(`Angemeldet als ${TEAM}`);
});

test('ohne Anmeldung leitet die Redaktion zu ihrer Anmeldeseite um', async ({ page }) => {
  await page.goto('/heroes/admin');
  await expect(page).toHaveURL(/\/heroes\/admin\/login$/);
  await expect(page.getByRole('button', { name: 'Mit Google anmelden' })).toBeVisible();
});

test('ohne Anmeldung antworten Aktionen der Redaktion mit 401', async ({ request }) => {
  expect((await request.get('/api/heroes/admin/irgendwas')).status()).toBe(401);
  expect((await request.post('/api/heroes/admin/customers', { data: {} })).status()).toBe(401);
});

for (const [who, email] of [
  ['Quiz-Admins', 'e2e-admin@example.org'],
  ['fremden Kontos', 'fremd@example.org'],
] as const) {
  test(`mit Sitzung eines ${who} bleibt die Redaktion zu`, async ({ page, context }) => {
    await signIn(context, email);
    await page.goto('/heroes/admin');
    await expect(page).toHaveURL(/\/heroes\/admin\/login$/);
    expect((await context.request.get('/api/heroes/admin/irgendwas')).status()).toBe(401);
  });
}

test('mit Sitzung des Beratungsteams bleibt die Quiz-Admin-Oberfläche zu', async ({ page, context }) => {
  await signIn(context, TEAM);
  await page.goto('/admin');
  await expect(page).toHaveURL(/\/admin\/login$/);
});
