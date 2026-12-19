// Gemeinsame Hilfen für die Abnahmetests von Schritt 8b (keine Tests darin).
import { readFileSync } from 'node:fs';
import { expect, test, type APIRequestContext, type Browser, type Locator, type Page } from '@playwright/test';
import { adminSessionCookie, withSql } from './db.ts';

type Sql = Parameters<Parameters<typeof withSql>[0]>[0];

export interface Fixture {
  customerId: string;
  groupId: string;
  code: string;
  label: string;
}

export interface AnonymousResult {
  status: number;
  referrer: string;
  text: string;
}

export interface RowCounts {
  groups: number;
  tallies: number;
  totals: number;
  reports: number;
}

const TEAM_EMAIL = 'e2e-team@example.org';
const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const DIMENSIONS = ['interest', 'experience', 'competence'] as const;
const RULESET = {
  version: '1.0.0',
  k: 3,
  H: { num: 3, den: 4 },
  V: { num: 2, den: 3 },
  I: { num: 2, den: 3 },
  R: { num: 1, den: 2 },
  max: 48,
};

export const CONTACT_NAME = 'Ansprechperson';

export function makeMarker(prefix: string): string {
  return `${prefix}-${Date.now()}`;
}

export function makePlayCode(index: number): string {
  let rest = Date.now() * 100 + index;
  let code = '';
  while (code.length < 10) {
    code = BASE32.charAt(rest % 32) + code;
    rest = Math.floor(rest / 32);
  }
  return code;
}

function publishedContent(): string {
  const raw = readFileSync(new URL('../seed/ai-heroes-demo/content.json', import.meta.url), 'utf8');
  const seed = JSON.parse(raw) as Record<string, unknown>;
  return JSON.stringify({ ...seed, ruleset: RULESET });
}

function spread(total: number): number[] {
  const base = Math.floor(total / 4);
  return [0, 1, 2, 3].map((level) => base + (level < total % 4 ? 1 : 0));
}

async function insertCustomer(sql: Sql, label: string, content: string): Promise<string> {
  const rows = await sql`
    insert into hero_customers (label, engagement_ends_on, draft)
    values (${label}, '2026-01-31', ${content}::text::jsonb) returning id`;
  return String(rows[0]?.['id']);
}

async function insertVersion(sql: Sql, customerId: string, content: string): Promise<string> {
  const rows = await sql`
    insert into hero_content_versions (customer_id, number, content, published_at)
    values (${customerId}, 1, ${content}::text::jsonb, now()) returning id`;
  return String(rows[0]?.['id']);
}

async function insertGroup(sql: Sql, ids: string[], label: string, code: string): Promise<string> {
  const rows = await sql`
    insert into hero_groups (customer_id, content_version_id, label, play_code)
    values (${ids[0] ?? ''}, ${ids[1] ?? ''}, ${label}, ${code}) returning id`;
  return String(rows[0]?.['id']);
}

async function seedCounts(sql: Sql, groupId: string, firstPlays: number): Promise<void> {
  await sql`insert into hero_totals (group_id, first_plays) values (${groupId}, ${firstPlays})`;
  for (const dimension of DIMENSIONS) {
    for (const [level, count] of spread(firstPlays).entries()) {
      await sql`
        insert into hero_tallies (group_id, role, dimension, level, count)
        values (${groupId}, 'coding', ${dimension}, ${level}, ${count})`;
    }
  }
}

async function insertContact(sql: Sql, customerId: string, marker: string): Promise<void> {
  await sql`
    insert into hero_contacts (customer_id, name, email, wishes, roles, consent_share)
    values (${customerId}, ${`${CONTACT_NAME} ${marker}`}, ${`contact.${marker}@example.org`},
      ${['community']}, ${['coding']}, true)`;
}

// Legt Kunde, veröffentlichte Version, Gruppe, Zähler und einen Kontakt an.
export async function createFixture(marker: string, index: number, firstPlays: number): Promise<Fixture> {
  const content = publishedContent();
  const code = makePlayCode(index);
  const label = `${marker}-g${index}`;
  return withSql(async (sql) => {
    const customerId = await insertCustomer(sql, `${marker}-k${index}`, content);
    const versionId = await insertVersion(sql, customerId, content);
    const groupId = await insertGroup(sql, [customerId, versionId], label, code);
    await seedCounts(sql, groupId, firstPlays);
    await insertContact(sql, customerId, marker);
    return { customerId, groupId, code, label };
  });
}

// Abhängige Zeilen zuerst, dann Kontakte, Gruppen, Versionen, Kunden.
export async function cleanup(marker: string): Promise<void> {
  const pattern = `${marker}%`;
  await withSql(async (sql) => {
    for (const table of ['hero_reports', 'hero_tallies', 'hero_totals']) {
      await sql`delete from ${sql(table)} where group_id in (
        select g.id from hero_groups g join hero_customers c on c.id = g.customer_id
        where c.label like ${pattern})`;
    }
    for (const table of ['hero_groups', 'hero_content_versions', 'hero_contacts']) {
      await sql`delete from ${sql(table)} where customer_id in (
        select id from hero_customers where label like ${pattern})`;
    }
    await sql`delete from hero_customers where label like ${pattern}`;
  });
}

export async function setReleaseBlocked(groupId: string): Promise<void> {
  await withSql(async (sql) => {
    await sql`update hero_groups set release_blocked = true where id = ${groupId}`;
  });
}

export async function reportCount(groupId: string): Promise<number> {
  return withSql(async (sql) => {
    const rows = await sql`select count(*)::int as n from hero_reports where group_id = ${groupId}`;
    return Number(rows[0]?.['n'] ?? 0);
  });
}

export async function countGroupRows(groupId: string): Promise<RowCounts> {
  return withSql(async (sql) => {
    const [groups, tallies, totals, reports] = await Promise.all([
      sql`select count(*)::int as n from hero_groups where id = ${groupId}`,
      sql`select count(*)::int as n from hero_tallies where group_id = ${groupId}`,
      sql`select count(*)::int as n from hero_totals where group_id = ${groupId}`,
      sql`select count(*)::int as n from hero_reports where group_id = ${groupId}`,
    ]);
    const n = (rows: typeof groups): number => Number(rows[0]?.['n'] ?? 0);
    return { groups: n(groups), tallies: n(tallies), totals: n(totals), reports: n(reports) };
  });
}

export function customerPath(fx: Fixture): string {
  return `/heroes/admin/customers/${fx.customerId}`;
}

export function reportPath(fx: Fixture): string {
  return `/heroes/admin/groups/${fx.groupId}/report`;
}

export function deletePath(fx: Fixture): string {
  return `/heroes/admin/groups/${fx.groupId}/delete`;
}

export async function loginAdmin(page: Page): Promise<void> {
  const cookie = await adminSessionCookie(TEAM_EMAIL, process.env.BETTER_AUTH_SECRET ?? '');
  await page.context().addCookies([{ ...cookie, domain: '127.0.0.1', path: '/' }]);
}

export function groupRow(page: Page, fx: Fixture): Locator {
  return page.locator('li, tr').filter({ hasText: fx.label }).last();
}

export async function gotoReport(page: Page, fx: Fixture): Promise<void> {
  await page.goto(reportPath(fx));
}

// Archiviert über die Oberfläche; dabei entsteht der Bericht.
export async function archiveGroup(page: Page, fx: Fixture): Promise<void> {
  await page.goto(`/heroes/admin/groups/${fx.groupId}/archive`);
  await page.getByLabel('Bestätigung').fill('Teilnahmeschluss');
  await page.getByRole('button', { name: 'Endgültig archivieren' }).click();
  await expect.poll(() => reportCount(fx.groupId)).toBe(1);
}

function extractPath(text: string): string | null {
  return /\/heroes\/r\/[\w-]+/.exec(text)?.[0] ?? null;
}

// Gibt frei und liefert den angezeigten Management-Pfad; `previous` ist der bisherige Link.
export async function releaseGroup(page: Page, fx: Fixture, previous: string | null = null): Promise<string> {
  await gotoReport(page, fx);
  await page.getByRole('button', { name: 'Freigeben', exact: true }).click();
  const read = async (): Promise<string | null> => extractPath(await page.locator('body').innerText());
  await expect.poll(read).not.toBe(previous);
  const path = await read();
  if (!path) {
    throw new Error('Kein Management-Link nach der Freigabe sichtbar');
  }
  return path;
}

export async function statusOf(request: APIRequestContext, path: string): Promise<number> {
  const response = await request.get(path, { maxRedirects: 0 });
  return response.status();
}

// Ruft eine Seite in einem frischen Browser-Kontext ohne Anmeldung ab.
export async function fetchAnonymous(browser: Browser, path: string): Promise<AnonymousResult> {
  const baseURL = test.info().project.use.baseURL;
  const context = await browser.newContext(baseURL ? { baseURL } : {});
  try {
    const page = await context.newPage();
    const response = await page.goto(path);
    return {
      status: response?.status() ?? 0,
      referrer: response?.headers()['referrer-policy'] ?? '',
      text: await page.locator('body').innerText(),
    };
  } finally {
    await context.close();
  }
}
