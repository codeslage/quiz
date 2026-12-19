import { expect, test, type BrowserContext } from '@playwright/test';
import { adminSessionCookie, withSql } from './db.ts';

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

// T-26 (AK-19, AK-34): Ergänzt die Abnahmetests in heroes-contact-acceptance.spec.ts um den Vermerk „Empfänger
// informiert“ und das Abbrechen beim Löschen.
test.describe('Kontaktanfragen', () => {
  const email = `kontakt-admin-${Date.now()}@example.org`;
  const name = `Ines Vermerk ${Date.now()}`;

  test.afterAll(async () => {
    await withSql(async (sql) => {
      await sql`delete from hero_contacts where email = ${email}`;
    });
  });

  test('Beratungsteam vermerkt „Empfänger informiert“ und kann das Löschen abbrechen', async ({
    page,
    context,
    request,
  }) => {
    const body = { code: 'DEMOHEROES', name, email, wishes: [], roles: [], consentContact: true, consentShare: true };
    expect((await request.post('/api/heroes/contact', { data: body })).status()).toBe(201);
    await signIn(context, TEAM);
    await page.goto('/heroes/admin');
    await page.getByRole('link', { name: 'Kontaktanfragen' }).click();
    await page.getByRole('link', { name }).click();
    await expect(page.getByText('keine Angabe')).toHaveCount(2);

    await page.getByLabel('Empfänger').fill('Teamleitung');
    await page.getByRole('button', { name: 'Weitergabe erfassen' }).click();
    await page.getByRole('button', { name: 'Zustimmung widerrufen' }).click();
    await page.getByRole('button', { name: 'Empfänger informiert' }).click();
    await expect(page.getByRole('button', { name: 'Empfänger informiert' })).toHaveCount(0);
    await expect(page.getByText(/über den Widerruf informiert am/)).toBeVisible();

    await page.getByRole('button', { name: 'Kontakt löschen' }).click();
    await expect(page.getByText('1 erfasste Weitergabe(n)')).toBeVisible();
    await page.getByRole('link', { name: 'Abbrechen' }).click();
    await expect(page.getByRole('button', { name: 'Endgültig löschen' })).toHaveCount(0);
    await expect(page.getByText(email)).toBeVisible();
  });
});
