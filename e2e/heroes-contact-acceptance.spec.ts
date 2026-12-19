import { test, expect, type Page, type APIRequestContext } from '@playwright/test';
import { adminSessionCookie, withSql } from './db.ts';
import { DEMO, playToCard } from './heroes.ts';

const SECRET = process.env.BETTER_AUTH_SECRET ?? '';
const TEAM = 'e2e-team@example.org';
const QUIZ_ADMIN = 'e2e-admin@example.org';
const RUN = `ak-kontakt-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const EMAIL_PATTERN = `%${RUN}%@example.org`;

let counter = 0;
function person(vorname: string) {
  counter += 1;
  return {
    name: `${vorname} Testmann ${RUN}-${counter}`,
    email: `${vorname.toLowerCase()}-${RUN}-${counter}@example.org`,
  };
}

async function loginAs(page: Page, email: string) {
  const cookie = await adminSessionCookie(email, SECRET);
  await page.context().addCookies([{ ...cookie, domain: '127.0.0.1', path: '/' }]);
}

async function findContact(email: string) {
  return withSql(async (sql) => sql`select * from hero_contacts where email = ${email}`);
}

async function contactRow(email: string) {
  const [row] = await findContact(email);
  if (!row) throw new Error(`Kein Kontakt mit E-Mail ${email} gespeichert`);
  return row;
}

async function sharesOf(contactId: string) {
  return withSql(async (sql) => sql`select * from hero_contact_shares where contact_id = ${contactId}`);
}

function validBody(name: string, email: string, overrides: Record<string, unknown> = {}) {
  return {
    code: 'DEMOHEROES',
    name,
    email,
    wishes: ['community'],
    roles: ['coding'],
    consentContact: true,
    consentShare: false,
    ...overrides,
  };
}

async function createContact(request: APIRequestContext, consentShare: boolean) {
  const p = person('Greta');
  const res = await request.post('/api/heroes/contact', { data: validBody(p.name, p.email, { consentShare }) });
  expect(res.status()).toBe(201);
  const row = await contactRow(p.email);
  expect(typeof row.id).toBe('string');
  return { ...p, id: String(row.id) };
}

async function openDetail(page: Page, name: string) {
  await loginAs(page, TEAM);
  await page.goto('/heroes/admin/contacts');
  await page.getByRole('link', { name }).click();
}

async function recordShare(page: Page, recipient: string) {
  await page.getByLabel('Empfänger').fill(recipient);
  await page.getByRole('button', { name: 'Weitergabe erfassen' }).click();
  await expect(page.getByText(recipient)).toBeVisible();
}

async function expectNoShareAction(page: Page) {
  const btn = page.getByRole('button', { name: 'Weitergabe erfassen' });
  if ((await btn.count()) > 0) await expect(btn).toBeDisabled();
}

async function openContactStep(page: Page) {
  await page.goto(DEMO);
  await playToCard(page, () => 3);
  await expect(page.getByLabel('E-Mail')).toHaveCount(0);
  await page.getByRole('button', { name: 'Ja, ich möchte mehr erfahren' }).click();
}

test.use({ reducedMotion: 'reduce' });

test.afterAll(async () => {
  await withSql(async (sql) => {
    await sql`delete from hero_contact_shares where contact_id in
      (select id from hero_contacts where email like ${EMAIL_PATTERN})`;
    await sql`delete from hero_contacts where email like ${EMAIL_PATTERN}`;
  });
});

test.describe('Kontaktschritt nach der Hero Card', () => {
  test('AK-18 freiwilliger Schritt: Formular, keine Rolle vorausgewählt, ohne Kontakt-Einwilligung kein Absenden', async ({
    page,
  }) => {
    const p = person('Lena');
    await openContactStep(page);

    await expect(page.getByLabel('Name')).toBeVisible();
    for (const wish of ['Community', 'Begleitung anbieten', 'Begleitung suchen']) {
      await expect(page.getByLabel(wish, { exact: true })).not.toBeChecked();
    }
    await expect(page.getByLabel('Coding Hero', { exact: true })).not.toBeChecked();
    await expect(page.getByLabel('Kontakt erlauben')).not.toBeChecked();

    await page.getByLabel('Name').fill(p.name);
    await page.getByLabel('E-Mail').fill(p.email);
    await page.getByLabel('Community', { exact: true }).check();
    await page.getByRole('button', { name: 'Kontaktanfrage senden' }).click();
    await expect(page.getByText('Kontaktanfrage eingegangen')).toHaveCount(0);
    expect(await findContact(p.email)).toHaveLength(0);

    await page.getByLabel('Kontakt erlauben').check();
    await page.getByRole('button', { name: 'Kontaktanfrage senden' }).click();
    await expect(page.getByText('Kontaktanfrage eingegangen')).toBeVisible();

    const row = await contactRow(p.email);
    expect(row.name).toBe(p.name);
    expect(row.wishes).toEqual(['community']);
    expect(row.roles).toEqual([]);
    expect(row.consent_share).toBe(false);
  });

  test('AK-19 Weitergabe separat freiwillig mit Hinweis vor dem Absenden', async ({ page }) => {
    const p = person('Jonas');
    await openContactStep(page);

    const share = page.getByLabel('Weitergabe erlauben');
    await expect(share).not.toBeChecked();
    await expect(page.getByText(/nicht zurückgeholt/)).toBeVisible();

    await page.getByLabel('Name').fill(p.name);
    await page.getByLabel('E-Mail').fill(p.email);
    await page.getByLabel('Begleitung suchen', { exact: true }).check();
    await page.getByLabel('Coding Hero', { exact: true }).check();
    await page.getByLabel('Kontakt erlauben').check();
    await share.check();
    await page.getByRole('button', { name: 'Kontaktanfrage senden' }).click();
    await expect(page.getByText('Kontaktanfrage eingegangen')).toBeVisible();

    const row = await contactRow(p.email);
    expect(row.consent_share).toBe(true);
    expect(row.roles).toEqual(['coding']);
  });
});

test.describe('POST /api/heroes/contact', () => {
  test('AK-32 gültige Anfrage legt Kontakt ohne Spielbezug an (201)', async ({ request }) => {
    const p = person('Marie');
    const res = await request.post('/api/heroes/contact', { data: validBody(p.name, p.email) });
    expect(res.status()).toBe(201);

    const row = await contactRow(p.email);
    expect(row).toMatchObject({ name: p.name, email: p.email, consent_share: false, share_revoked_at: null });
    expect(row.wishes).toEqual(['community']);
    expect(row.roles).toEqual(['coding']);
    expect(new Date(row.created_at).getTime()).toBe(new Date(row.last_contact_at).getTime());

    const columns = await withSql(
      async (sql) => sql`select column_name from information_schema.columns where table_name = 'hero_contacts'`,
    );
    expect(columns.map((c) => c.column_name).sort()).toEqual(
      [
        'consent_share',
        'created_at',
        'customer_id',
        'email',
        'id',
        'last_contact_at',
        'name',
        'roles',
        'share_revoked_at',
        'wishes',
      ].sort(),
    );
  });

  const invalid: Array<[string, Record<string, unknown>]> = [
    ['mit Antworten', { answers: [1, 2, 3] }],
    ['mit Hero Card', { card: 'coding' }],
    ['ohne Kontakt-Einwilligung', { consentContact: false }],
    ['mit Einwilligung als Text', { consentShare: 'true' }],
  ];
  for (const [label, override] of invalid) {
    test(`AK-32 lehnt Anfrage ${label} ab (400)`, async ({ request }) => {
      const p = person('Paul');
      const res = await request.post('/api/heroes/contact', { data: validBody(p.name, p.email, override) });
      expect(res.status()).toBe(400);
      expect(await findContact(p.email)).toHaveLength(0);
    });
  }
});

test.describe('Kontaktverwaltung des Beratungsteams', () => {
  test('AK-20 AK-26 ohne Sitzung Weiterleitung zum Login', async ({ page }) => {
    await page.goto('/heroes/admin/contacts');
    await expect(page).toHaveURL(/\/heroes\/admin\/login/);
  });

  test('AK-20 AK-26 Quiz-Admin wird zum Login weitergeleitet', async ({ page }) => {
    await loginAs(page, QUIZ_ADMIN);
    await page.goto('/heroes/admin/contacts');
    await expect(page).toHaveURL(/\/heroes\/admin\/login/);
  });

  test('AK-20 AK-26 Beratungsteam sieht Liste und Detailseite', async ({ page, request }) => {
    const c = await createContact(request, false);
    await openDetail(page, c.name);
    await expect(page).not.toHaveURL(/\/heroes\/admin\/contacts\/?$/);
    await expect(page.getByText(c.email)).toBeVisible();
  });

  test('AK-19 ohne Zustimmung keine Weitergabe erfassbar', async ({ page, request }) => {
    const c = await createContact(request, false);
    await openDetail(page, c.name);
    await expectNoShareAction(page);
  });

  test('AK-19 Weitergabe erfassen, Zustimmung widerrufen, Empfänger informieren', async ({ page, request }) => {
    const c = await createContact(request, true);
    await openDetail(page, c.name);

    await recordShare(page, 'Beratungsstelle Nord');
    await recordShare(page, 'Gründungszentrum Süd');
    expect(await sharesOf(c.id)).toHaveLength(2);

    await page.getByRole('button', { name: 'Zustimmung widerrufen' }).click();
    await expectNoShareAction(page);
    await expect(page.getByRole('button', { name: 'Empfänger informiert' })).toHaveCount(2);

    const row = await contactRow(c.email);
    expect(row.share_revoked_at).not.toBeNull();
  });

  test('AK-34 Kontakt endgültig löschen entfernt Kontakt und Weitergaben', async ({ page, request }) => {
    const c = await createContact(request, true);
    await openDetail(page, c.name);
    await recordShare(page, 'Netzwerk Mitte');
    expect(await sharesOf(c.id)).toHaveLength(1);

    // AK-19: Vor dem Löschen werden Empfänger früherer Weitergaben informiert und das dokumentiert; sonst ginge der
    // Nachweis mit dem Kontakt verloren (Review PR-06, Befund 3). Deshalb erst widerrufen und informieren.
    await page.getByRole('button', { name: 'Zustimmung widerrufen' }).click();
    await page.getByRole('button', { name: 'Empfänger informiert' }).click();
    await expect(page.getByRole('button', { name: 'Empfänger informiert' })).toHaveCount(0);

    await page.getByRole('button', { name: 'Kontakt löschen' }).click();
    await page.getByRole('button', { name: 'Endgültig löschen' }).click();

    await expect.poll(async () => (await findContact(c.email)).length).toBe(0);
    expect(await sharesOf(c.id)).toHaveLength(0);
    await page.goto('/heroes/admin/contacts');
    await expect(page.getByRole('link', { name: c.name })).toHaveCount(0);
  });
});
