import { expect, test, type BrowserContext } from '@playwright/test';
import { adminSessionCookie, withSql } from './db.ts';
import { makePlayCode } from './heroes-bericht-helpers.ts';
import { withHeroGroup } from './heroes-db.ts';
import { demoContent } from './heroes.ts';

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
    // AK-19: Solange die Zustimmung besteht oder ein Empfänger nicht informiert ist, wird nichts gelöscht.
    await page.goto(`${page.url()}?confirm=delete`);
    await expect(page.getByText('Löschen noch nicht möglich')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Endgültig löschen' })).toHaveCount(0);
    await page.getByRole('link', { name: 'Zurück' }).click();
    await page.getByRole('button', { name: 'Zustimmung widerrufen' }).click();
    await page.goto(`${page.url()}?confirm=delete`);
    await expect(page.getByText('Zuerst alle Empfänger über den Widerruf informieren')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Endgültig löschen' })).toHaveCount(0);
    await page.getByRole('link', { name: 'Zurück' }).click();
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

// AK-19, AK-32: Direkte Formular-POSTs mit Team-Sitzung und Markierungen in Namen und Empfängern.
const stamp = Date.now();
const emails = [`hardening-a-${stamp}@example.org`, `hardening-b-${stamp}@example.org`];
const marker = '<img src=x onerror="window.__xss=1"><script>window.__xss=1</script>';
const base = { code: 'DEMOHEROES', wishes: [], roles: [], consentContact: true };

test.afterAll(async () => {
  await withSql(async (sql) => {
    await sql`delete from hero_contacts where email in ${sql(emails)}`;
  });
});

async function idOf(email: string): Promise<string> {
  return withSql(async (sql) => {
    const [row] = await sql<{ id: string }[]>`select id from hero_contacts where email = ${email}`;
    return row!.id;
  });
}

async function expectTextOnly(page: import('@playwright/test').Page): Promise<void> {
  await expect(page.locator('main :is(img, script)')).toHaveCount(0);
  expect(await page.evaluate(() => '__xss' in window)).toBe(false);
}

test('AK-19 direkter POST einer Weitergabe ohne Zustimmung wird mit 409 abgelehnt', async ({
  page,
  context,
  request,
}) => {
  const body = { ...base, name: `Ohne Zustimmung ${stamp}`, email: emails[0], consentShare: false };
  expect((await request.post('/api/heroes/contact', { data: body })).status()).toBe(201);
  await signIn(context, TEAM);
  const id = await idOf(emails[0]!);
  await page.goto(`/heroes/admin/contacts/${id}`);
  // Wie das Formular: gleiche Herkunft, URL-kodierter Body, ohne die Schaltfläche der Seite (die es nicht gibt).
  const status = await page.evaluate(async () => {
    const response = await fetch(location.href, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ intent: 'share', recipient: 'Teamleitung' }),
    });
    return response.status;
  });
  expect(status).toBe(409);
  const shares = await withSql(async (sql) => sql`select 1 from hero_contact_shares where contact_id = ${id}`);
  expect(shares).toHaveLength(0);
});

test('AK-32 HTML im Namen und im Empfänger bleibt in Liste und Detail reiner Text', async ({
  page,
  context,
  request,
}) => {
  const name = `Mia ${marker} ${stamp}`;
  const body = { ...base, name, email: emails[1], consentShare: true };
  expect((await request.post('/api/heroes/contact', { data: body })).status()).toBe(201);
  await signIn(context, TEAM);
  const id = await idOf(emails[1]!);

  await page.goto('/heroes/admin/contacts');
  await expect(page.getByText(name)).toBeVisible();
  await expectTextOnly(page);

  await page.goto(`/heroes/admin/contacts/${id}`);
  await expect(page.getByText(name).first()).toBeVisible();
  await expectTextOnly(page);

  await page.getByLabel('Empfänger').fill(marker);
  await page.getByRole('button', { name: 'Weitergabe erfassen' }).click();
  // Erst das Ergebnis der Formular-Navigation abwarten, dann neu laden (sonst trifft reload eine laufende Navigation).
  await expect(page.getByText(marker, { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText(marker, { exact: true })).toBeVisible();
  await expectTextOnly(page);
});

// Bei einer archivierten Gruppe ist der Spiel-Link bereits vor dem Löschen ungültig.
test('AK-31: Abbrechen erhält den offenen Spiel-Link, endgültiges Löschen entwertet ihn', async ({
  page,
  context,
  request,
}) => {
  const code = makePlayCode(1);
  await withHeroGroup(code, demoContent, async () => {
    const [group] = await withSql(
      async (sql) => sql<{ id: string }[]>`select id from hero_groups where play_code = ${code}`,
    );
    await signIn(context, TEAM);
    const path = `/heroes/admin/groups/${group!.id}/delete`;
    await page.goto(path);
    await expect(page.getByText('Bericht nicht vorhanden.')).toBeVisible();
    await page.getByRole('link', { name: 'Abbrechen' }).click();
    await expect(page.getByRole('heading', { name: 'Redaktion' })).toBeVisible();
    expect((await request.get('/heroes/' + code)).status()).toBe(200);
    await page.goto(path);
    await page.getByLabel('Bestätigung').fill('Löschen');
    await page.getByRole('button', { name: 'Endgültig löschen' }).click();
    await expect(page.getByRole('status')).toHaveText('Gruppe gelöscht');
    expect((await request.get('/heroes/' + code)).status()).toBe(404);
  });
});
