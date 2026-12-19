import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import type { APIRequestContext, Locator, Page } from '@playwright/test';
import { adminSessionCookie, withSql } from './db.ts';

test.describe.configure({ mode: 'serial' });

// Lauf-Marker im Namen eigener Kunden, damit das Aufräumen nur sie trifft
const marker = `e2e-gruppen-${Date.now()}`;
const seedPath = new URL('../seed/ai-heroes-demo/content.json', import.meta.url);
const seed = JSON.parse(readFileSync(seedPath, 'utf8')) as Record<string, unknown>;
const ruleset = {
  version: '1.0.0',
  k: 3,
  H: { num: 3, den: 4 },
  V: { num: 2, den: 3 },
  I: { num: 2, den: 3 },
  R: { num: 1, den: 2 },
  max: 48,
};
const state = { plain: '', published: '', versionOne: '', versionTwo: '' };
const labels = {
  groupA: `${marker} Gruppe A`,
  groupB: `${marker} Gruppe B`,
  exact80: `${marker} `.padEnd(80, '-'),
  tooLong: `${marker} `.padEnd(81, '-'),
};
const confirmation = 'Teilnahmeschluss';
// Falsche Schreibweise bewusst zur Laufzeit gebildet
const wrongCase = confirmation.toLowerCase();

async function createCustomer(name: string): Promise<string> {
  const draft = JSON.stringify(seed);
  return withSql(async (sql) => {
    const rows = await sql<{ id: string }[]>`
      insert into hero_customers (label, engagement_ends_on, draft)
      values (${`${marker} ${name}`}, '2099-12-31', ${draft}::jsonb)
      returning id`;
    const id = rows[0]?.id;
    if (!id) throw new Error('Kunde nicht angelegt');
    return id;
  });
}

async function publishVersion(customerId: string, versionNumber: number): Promise<string> {
  const content = JSON.stringify({ ...seed, ruleset });
  return withSql(async (sql) => {
    const rows = await sql<{ id: string }[]>`
      insert into hero_content_versions (customer_id, number, content, published_at)
      values (${customerId}, ${versionNumber}, ${content}::jsonb, now())
      returning id`;
    const id = rows[0]?.id;
    if (!id) throw new Error('Version nicht angelegt');
    return id;
  });
}

type GroupRow = { id: string; play_code: string; content_version_id: string };

async function groupByLabel(label: string): Promise<GroupRow> {
  return withSql(async (sql) => {
    const rows = await sql<GroupRow[]>`
      select id, play_code, content_version_id from hero_groups where label = ${label}`;
    const row = rows[0];
    if (!row) throw new Error(`Gruppe fehlt: ${label}`);
    return row;
  });
}

async function groupCount(customerId: string): Promise<number> {
  return withSql(async (sql) => {
    const rows = await sql<{ n: number }[]>`
      select count(*)::int as n from hero_groups where customer_id = ${customerId}`;
    return rows[0]?.n ?? -1;
  });
}

// Zeilen je Tabelle der Gruppe; -1 macht eine fehlende Antwort sichtbar
async function countRows(groupId: string) {
  return withSql(async (sql) => {
    const reports = await sql<{ n: number }[]>`
      select count(*)::int as n from hero_reports where group_id = ${groupId}`;
    const tallies = await sql<{ n: number }[]>`
      select count(*)::int as n from hero_tallies where group_id = ${groupId}`;
    const totals = await sql<{ n: number }[]>`
      select count(*)::int as n from hero_totals where group_id = ${groupId}`;
    return {
      reports: reports[0]?.n ?? -1,
      tallies: tallies[0]?.n ?? -1,
      totals: totals[0]?.n ?? -1,
    };
  });
}

async function cleanup(): Promise<void> {
  const pattern = `${marker}%`;
  await withSql(async (sql) => {
    const own = sql`select g.id from hero_groups g join hero_customers c on c.id = g.customer_id where c.label like ${pattern}`;
    await sql`delete from hero_reports where group_id in (${own})`;
    await sql`delete from hero_tallies where group_id in (${own})`;
    await sql`delete from hero_totals where group_id in (${own})`;
    await sql`delete from hero_groups where customer_id in (select id from hero_customers where label like ${pattern})`;
    await sql`delete from hero_content_versions where customer_id in (select id from hero_customers where label like ${pattern})`;
    await sql`delete from hero_customers where label like ${pattern}`;
  });
}

const customerUrl = (id: string) => `/heroes/admin/customers/${id}`;
const archiveUrl = (id: string) => `/heroes/admin/groups/${id}/archive`;
const alertOf = (page: Page) => page.getByRole('alert').filter({ hasText: /\S/ });

// Innerste Listenzeile einer Gruppe, gefunden über den eindeutigen Namen
function groupItem(page: Page, label: string): Locator {
  return page.locator('li, tr').filter({ hasText: label }).last();
}

async function statusOf(request: APIRequestContext, code: string): Promise<number> {
  return (await request.get(`/heroes/${code}`)).status();
}

async function createGroup(page: Page, customerId: string, name: string): Promise<void> {
  await page.goto(customerUrl(customerId));
  await page.getByLabel('Name der Gruppe').fill(name);
  await page.getByRole('button', { name: 'Gruppe anlegen' }).click();
}

test.beforeAll(async () => {
  state.plain = await createCustomer('ohne Version');
  state.published = await createCustomer('mit Version');
  state.versionOne = await publishVersion(state.published, 1);
});

test.afterAll(async () => {
  await cleanup();
});

test.beforeEach(async ({ page }) => {
  // Awaitable, egal ob der Helfer synchron oder asynchron arbeitet
  const cookie = await Promise.resolve(
    adminSessionCookie('e2e-team@example.org', process.env.BETTER_AUTH_SECRET ?? ''),
  );
  await page.context().addCookies([{ ...cookie, domain: '127.0.0.1', path: '/' }]);
});

test.describe('Ohne veröffentlichte Version', () => {
  test('AK-30: ohne Version steht der Hinweis „Erst veröffentlichen“ und es gibt keinen Knopf zum Anlegen', async ({
    page,
  }) => {
    await page.goto(customerUrl(state.plain));
    await expect(page.getByRole('heading', { name: 'Gruppen', exact: true })).toBeVisible();
    await expect(page.getByText('Erst veröffentlichen').first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Gruppe anlegen' })).toHaveCount(0);
  });
});

test.describe('Gruppe anlegen', () => {
  test('AK-30: leerer Name und Name mit 81 Zeichen legen keine Gruppe an', async ({ page }) => {
    const before = await groupCount(state.published);
    await page.goto(customerUrl(state.published));
    await page.getByRole('button', { name: 'Gruppe anlegen' }).click();
    await createGroup(page, state.published, labels.tooLong);
    await page.waitForLoadState('networkidle');
    expect(await groupCount(state.published)).toBe(before);
  });

  test('AK-30: ein Name mit genau 80 Zeichen wird angenommen', async ({ page }) => {
    expect(labels.exact80).toHaveLength(80);
    const before = await groupCount(state.published);
    await createGroup(page, state.published, labels.exact80);
    await expect.poll(() => groupCount(state.published)).toBe(before + 1);
  });

  test('AK-30: neue Gruppe zeigt Name, Version 1, offen und einen erreichbaren Spiel-Link', async ({
    page,
    request,
  }) => {
    await createGroup(page, state.published, labels.groupA);
    const item = groupItem(page, labels.groupA);
    await expect(item).toContainText('Version 1');
    await expect(item).toContainText(/\boffen\b/);
    const group = await groupByLabel(labels.groupA);
    await expect(item).toContainText(`/heroes/${group.play_code}`);
    expect(await statusOf(request, group.play_code)).toBe(200);
  });
});

test.describe('Link neu erzeugen', () => {
  test('AK-30: neuer Link antwortet 200, der alte Link 404', async ({ page, request }) => {
    const oldCode = (await groupByLabel(labels.groupA)).play_code;
    await page.goto(customerUrl(state.published));
    await groupItem(page, labels.groupA).getByRole('button', { name: 'Link neu erzeugen' }).click();
    await expect.poll(async () => (await groupByLabel(labels.groupA)).play_code).not.toBe(oldCode);
    const newCode = (await groupByLabel(labels.groupA)).play_code;
    expect(await statusOf(request, oldCode)).toBe(404);
    expect(await statusOf(request, newCode)).toBe(200);
    await page.reload();
    await expect(groupItem(page, labels.groupA)).toContainText(`/heroes/${newCode}`);
  });
});

test.describe('Bindung an die Version', () => {
  test('AK-29: nach dem Linkwechsel bleibt die Gruppe bei Version 1', async ({ page }) => {
    const group = await groupByLabel(labels.groupA);
    expect(group.content_version_id).toBe(state.versionOne);
    await page.goto(customerUrl(state.published));
    await expect(groupItem(page, labels.groupA)).toContainText('Version 1');
  });

  test('AK-29: nach einer neuen Version 2 zeigt die Gruppe weiter Version 1', async ({ page }) => {
    state.versionTwo = await publishVersion(state.published, 2);
    await page.goto(customerUrl(state.published));
    const item = groupItem(page, labels.groupA);
    await expect(item).toContainText('Version 1');
    await expect(item).not.toContainText('Version 2');
    expect((await groupByLabel(labels.groupA)).content_version_id).toBe(state.versionOne);
  });

  test('AK-29: eine neue Gruppe wird an die neueste Version 2 gebunden', async ({ page }) => {
    await createGroup(page, state.published, labels.groupB);
    await expect(groupItem(page, labels.groupB)).toContainText('Version 2');
    expect((await groupByLabel(labels.groupB)).content_version_id).toBe(state.versionTwo);
  });
});

test.describe('Archivieren abgelehnt', () => {
  test('AK-25: vor dem Archivieren gibt es keinen Bericht, Zähler und Gesamtzahl sind da', async () => {
    const group = await groupByLabel(labels.groupA);
    await withSql(async (sql) => {
      await sql`insert into hero_totals (group_id, first_plays) values (${group.id}, 12)`;
      await sql`insert into hero_tallies (group_id, role, dimension, level, count)
        values (${group.id}, 'coding', 'interest', 1, 12)`;
    });
    expect(await countRows(group.id)).toEqual({ reports: 0, tallies: 1, totals: 1 });
  });

  test('AK-30: Archivieren mit leerer oder falscher Bestätigung wird abgelehnt', async ({ page, request }) => {
    const group = await groupByLabel(labels.groupA);
    for (const attempt of ['', wrongCase, 'Teilnahme']) {
      await page.goto(archiveUrl(group.id));
      await page.getByLabel('Bestätigung').fill(attempt);
      await page.getByRole('button', { name: 'Endgültig archivieren' }).click();
      await expect(alertOf(page).first()).toBeVisible();
    }
    expect(await countRows(group.id)).toEqual({ reports: 0, tallies: 1, totals: 1 });
    expect(await statusOf(request, group.play_code)).toBe(200);
  });
});

test.describe('Archivieren erfolgreich', () => {
  test('AK-25: richtige Bestätigung erzeugt genau einen Bericht und löscht Zähler und Gesamtzahl', async ({ page }) => {
    const group = await groupByLabel(labels.groupA);
    await page.goto(archiveUrl(group.id));
    await page.getByLabel('Bestätigung').fill(confirmation);
    await page.getByRole('button', { name: 'Endgültig archivieren' }).click();
    await expect.poll(async () => (await countRows(group.id)).reports).toBe(1);
    expect(await countRows(group.id)).toEqual({ reports: 1, tallies: 0, totals: 0 });
  });

  test('AK-30: archivierte Gruppe ist archiviert, ohne Link und ohne Aktionen, der alte Link 404', async ({
    page,
    request,
  }) => {
    const group = await groupByLabel(labels.groupA);
    await page.goto(customerUrl(state.published));
    const item = groupItem(page, labels.groupA);
    await expect(item).toContainText('archiviert');
    await expect(item).not.toContainText(/\boffen\b/);
    await expect(item).not.toContainText(`/heroes/${group.play_code}`);
    await expect(item.getByRole('button', { name: 'Link neu erzeugen' })).toHaveCount(0);
    await expect(item.getByRole('link', { name: 'Archivieren', exact: true })).toHaveCount(0);
    expect(await statusOf(request, group.play_code)).toBe(404);
  });
});
