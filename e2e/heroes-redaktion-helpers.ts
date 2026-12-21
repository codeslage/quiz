// Gemeinsame Hilfen für die Abnahmetests Schritt 7 (AI Heroes). Keine Tests.
import { readFileSync } from 'node:fs';
import { expect, type Locator, type Page } from '@playwright/test';
import { adminSessionCookie, withSql } from './db.ts';

export const LIST = '/heroes/admin/customers';
export const TEAM = 'e2e-team@example.org';
export const QUIZ_ADMIN = 'e2e-admin@example.org';

const SECRET = process.env.BETTER_AUTH_SECRET ?? '';
const SEED_TEXT = readFileSync(new URL('../seed/ai-heroes-demo/content.json', import.meta.url), 'utf8');

export interface SeedDraft {
  story: Record<string, unknown>;
  missions: unknown[];
  contexts: unknown[];
  tasks: unknown[];
  roles: unknown[];
}

export function seedDraft(): SeedDraft {
  return JSON.parse(SEED_TEXT) as SeedDraft;
}

// Sichert Array-Zugriffe und andere Werte, die undefined sein könnten.
export function must<T>(value: T | undefined | null, what = 'Wert'): T {
  if (value === undefined || value === null) throw new Error(`${what} fehlt`);
  return value;
}

export interface Env {
  run: string;
  endDate: string;
  createCustomer: (label: string, draft?: unknown) => Promise<string>;
  countCustomers: () => Promise<number>;
  cleanup: () => Promise<void>;
}

// Jede Testdatei bekommt einen eigenen Lauf-Marker und ein eigenes Beratungsende,
// damit das Aufräumen die Kunden der anderen Datei nicht berührt.
export function makeEnv(endDate: string): Env {
  const run = `e2e${Date.now().toString(36)}`;
  return {
    run,
    endDate,
    createCustomer: (label, draft = seedDraft()) =>
      withSql(async (sql) => {
        const rows = await sql`
          insert into hero_customers (label, engagement_ends_on, draft)
          values (${label}, ${endDate}, ${sql.json(draft as never)})
          returning id`;
        return must(rows[0], 'neuer Kunde').id as string;
      }),
    countCustomers: () =>
      withSql(async (sql) => {
        const rows = await sql`select count(*)::int as n from hero_customers where engagement_ends_on = ${endDate}`;
        return must(rows[0]).n as number;
      }),
    cleanup: () =>
      withSql(async (sql) => {
        const found =
          await sql`select id from hero_customers where label like ${run + '%'} or engagement_ends_on = ${endDate}`;
        const ids = found.map((r) => r.id as string);
        if (ids.length === 0) return;
        await sql`delete from hero_groups where customer_id in ${sql(ids)}`;
        await sql`delete from hero_content_versions where customer_id in ${sql(ids)}`;
        await sql`delete from hero_customers where id in ${sql(ids)}`;
      }),
  };
}

export interface VersionRow {
  number: number;
  content: string;
  published: string;
}

export function versionsOf(customerId: string): Promise<VersionRow[]> {
  return withSql(async (sql) => {
    const rows = await sql`
      select number, content::text as content, published_at::text as published
      from hero_content_versions where customer_id = ${customerId} order by number`;
    return rows.map((r) => ({
      number: r.number as number,
      content: r.content as string,
      published: r.published as string,
    }));
  });
}

export async function countVersions(customerId: string): Promise<number> {
  return (await versionsOf(customerId)).length;
}

export async function countGroups(customerId: string): Promise<number> {
  return withSql(async (sql) => {
    const rows = await sql`select count(*)::int as n from hero_groups where customer_id = ${customerId}`;
    return must(rows[0]).n as number;
  });
}

export async function login(page: Page, email: string): Promise<void> {
  const cookie = await adminSessionCookie(email, SECRET);
  await page.context().addCookies([{ ...cookie, domain: '127.0.0.1', path: '/' }]);
}

export async function openCustomer(page: Page, id: string): Promise<void> {
  await page.goto(`${LIST}/${id}`);
  await expect(page.getByRole('heading', { name: 'Story' })).toBeVisible();
}

export async function saveDraft(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Entwurf speichern' }).click();
  await expect(page.getByText('Entwurf gespeichert')).toBeVisible();
}

export async function submitNewCustomer(page: Page, env: Env, name: string): Promise<void> {
  await page.goto(LIST);
  await page.getByLabel('Name des Kunden').fill(name);
  await page.getByLabel('Beratungsende').fill(env.endDate);
  await page.getByRole('button', { name: 'Kunde anlegen' }).click();
}

export async function realOptionValues(select: Locator): Promise<string[]> {
  return select
    .locator('option')
    .evaluateAll((os) => (os as HTMLOptionElement[]).map((o) => o.value).filter((v) => v !== ''));
}

// Nichts aus eingegebenem HTML oder Script darf ausgeführt oder als Element eingefügt sein.
export async function expectNoExecution(page: Page): Promise<void> {
  const flag = await page.evaluate(() => (window as unknown as { __xss?: unknown }).__xss);
  expect(flag).toBeUndefined();
  await expect(page.locator('img[src="x"]')).toHaveCount(0);
  await expect(page.locator('script', { hasText: '__xss' })).toHaveCount(0);
}
