import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { eq } from 'drizzle-orm';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createDb, type Db } from './client.ts';
import { runMigrations } from './migrate.ts';
import {
  heroContactShares,
  heroContacts,
  heroContentVersions,
  heroCustomers,
  heroGroups,
  heroReports,
  heroTallies,
  heroTotals,
} from './schema.ts';

// T-09: Die Migration der hero_-Tabellen läuft auf einer leeren und auf einer bestehenden Quiz-Datenbank und lässt
// die Quiz-Tabellen unverändert (AK-35). Jeder Fall arbeitet in einer eigenen, danach gelöschten Datenbank.
const testUrl = process.env.DATABASE_URL ?? '';
const drizzleFolder = join(import.meta.dirname, '..', '..', 'drizzle');
const PRE_HEROES_TAG = '0002_dusty_stark_industries';
const heroTables = [
  'hero_contact_shares',
  'hero_contacts',
  'hero_content_versions',
  'hero_customers',
  'hero_groups',
  'hero_reports',
  'hero_saved_games',
  'hero_tallies',
  'hero_totals',
];

const admin = createDb(testUrl);
const scratchNames: string[] = [];

async function freshDatabase(suffix: string): Promise<string> {
  const url = new URL(testUrl);
  const name = `${url.pathname.slice(1)}_${suffix}`;
  await admin.sql.unsafe(`drop database if exists "${name}" with (force)`);
  await admin.sql.unsafe(`create database "${name}"`);
  scratchNames.push(name);
  url.pathname = `/${name}`;
  return url.toString();
}

// Ordner mit den Migrationen bis einschließlich `lastTag`: so entsteht der Stand vor AI Heroes.
function migrationsUntil(lastTag: string): string {
  const folder = mkdtempSync(join(tmpdir(), 'quiz-migrations-'));
  cpSync(drizzleFolder, folder, { recursive: true });
  const journalPath = join(folder, 'meta', '_journal.json');
  const journal = JSON.parse(readFileSync(journalPath, 'utf8')) as { entries: { tag: string }[] };
  const last = journal.entries.findIndex((entry) => entry.tag === lastTag);
  if (last < 0) throw new Error(`Migration ${lastTag} fehlt in drizzle/`);
  writeFileSync(journalPath, JSON.stringify({ ...journal, entries: journal.entries.slice(0, last + 1) }));
  return folder;
}

async function tableNames(db: Db): Promise<string[]> {
  const rows = await db.sql<{ name: string }[]>`
    select table_name as name from information_schema.tables where table_schema = 'public' order by table_name`;
  return rows.map((row) => row.name);
}

async function quizColumns(db: Db): Promise<string[]> {
  const rows = await db.sql<{ column: string }[]>`
    select concat_ws(' ', table_name, column_name, data_type, is_nullable, column_default) as column
    from information_schema.columns
    where table_schema = 'public' and table_name not like 'hero\\_%'
    order by table_name, ordinal_position`;
  return rows.map((row) => row.column);
}

async function quizData(db: Db): Promise<unknown> {
  return {
    quizzes: await db.sql`select id, slug, title, draft from quizzes order by id`,
    versions: await db.sql`select id, quiz_id, number, content from quiz_versions order by id`,
    groups: await db.sql`select id, play_code from groups order by id`,
    runs: await db.sql`select id, answers, result from runs order by id`,
  };
}

async function seedQuizRun(db: Db): Promise<void> {
  const [version] = await db.sql<{ id: string; quiz_id: string }[]>`select id, quiz_id from quiz_versions limit 1`;
  const [group] = await db.sql<{ id: string }[]>`
    insert into groups (quiz_id, label, play_code, report_token_hash)
    values (${version!.quiz_id}, 'Bestand', 'BESTAND234', 'hash-bestand') returning id`;
  await db.sql`
    insert into runs (quiz_version_id, group_id, answers, result)
    values (${version!.id}, ${group!.id}, '{"q1":"a1"}', '{"score":1}')`;
}

let emptyDb: Db;
let existingDb: Db;
let quizBefore: { tables: string[]; columns: string[]; data: unknown };
let preHeroesFolder = '';

beforeAll(async () => {
  const emptyUrl = await freshDatabase('migrate_empty');
  await runMigrations(emptyUrl);
  emptyDb = createDb(emptyUrl);

  const existingUrl = await freshDatabase('migrate_existing');
  existingDb = createDb(existingUrl);
  preHeroesFolder = migrationsUntil(PRE_HEROES_TAG);
  await migrate(existingDb.orm, { migrationsFolder: preHeroesFolder });
  await seedQuizRun(existingDb);
  quizBefore = {
    tables: await tableNames(existingDb),
    columns: await quizColumns(existingDb),
    data: await quizData(existingDb),
  };
  await runMigrations(existingUrl);
});

afterAll(async () => {
  await emptyDb?.close();
  await existingDb?.close();
  for (const name of scratchNames) await admin.sql.unsafe(`drop database if exists "${name}" with (force)`);
  await admin.close();
  if (preHeroesFolder) rmSync(preHeroesFolder, { recursive: true, force: true });
});

describe('Migration der AI-Heroes-Tabellen', () => {
  it('legt auf einer leeren Datenbank alle hero_-Tabellen und das Quiz an', async () => {
    const names = await tableNames(emptyDb);
    expect(names.filter((name) => name.startsWith('hero_'))).toEqual(heroTables);
    expect(names).toEqual(expect.arrayContaining(['quizzes', 'quiz_versions', 'groups', 'runs']));
  });

  it('ergänzt eine bestehende Quiz-Datenbank, ohne Quiz-Tabellen oder -Daten zu ändern', async () => {
    expect(quizBefore.tables.filter((name) => name.startsWith('hero_'))).toEqual([]);
    const names = await tableNames(existingDb);
    expect(names.filter((name) => name.startsWith('hero_'))).toEqual(heroTables);
    expect(await quizColumns(existingDb)).toEqual(quizBefore.columns);
    expect(await quizData(existingDb)).toEqual(quizBefore.data);
  });

  it('erzeugt auf beiden Wegen dasselbe Schema', async () => {
    expect(await quizColumns(existingDb)).toEqual(await quizColumns(emptyDb));
    expect(await tableNames(existingDb)).toEqual(await tableNames(emptyDb));
  });
});

// Kunde, Inhaltsstand und Gruppe als Grundlage der Regeltests.
async function insertGroup(code: string) {
  const [customer] = await emptyDb.orm
    .insert(heroCustomers)
    .values({ label: 'Testkunde', engagementEndsOn: '2027-06-30' })
    .returning();
  const [version] = await emptyDb.orm
    .insert(heroContentVersions)
    .values({ customerId: customer!.id, number: 1, content: {} })
    .returning();
  const [group] = await emptyDb.orm
    .insert(heroGroups)
    .values({ customerId: customer!.id, contentVersionId: version!.id, label: 'Team', playCode: code })
    .returning();
  return { customerId: customer!.id, versionId: version!.id, groupId: group!.id };
}

describe('Regeln der hero_-Tabellen', () => {
  it('löscht mit der Gruppe Zähler, Gesamtzahl und Bericht (AK-31)', async () => {
    const { groupId } = await insertGroup('KASKADE234');
    await emptyDb.orm
      .insert(heroTallies)
      .values({ groupId, role: 'coding', dimension: 'interest', level: 2, count: 1 });
    await emptyDb.orm.insert(heroTotals).values({ groupId, firstPlays: 1 });
    await emptyDb.orm.insert(heroReports).values({ groupId, content: {} });

    await emptyDb.orm.delete(heroGroups).where(eq(heroGroups.id, groupId));

    expect(await emptyDb.orm.select().from(heroTallies).where(eq(heroTallies.groupId, groupId))).toEqual([]);
    expect(await emptyDb.orm.select().from(heroTotals).where(eq(heroTotals.groupId, groupId))).toEqual([]);
    expect(await emptyDb.orm.select().from(heroReports).where(eq(heroReports.groupId, groupId))).toEqual([]);
  });

  it('lehnt doppelte Spiel-Codes, doppelte Versionsnummern und Stufen außerhalb 0–3 ab', async () => {
    const { customerId, versionId, groupId } = await insertGroup('EINDEUTIG2');
    const group = { customerId, contentVersionId: versionId, label: 'Zweite', playCode: 'EINDEUTIG2' };
    await expect(emptyDb.orm.insert(heroGroups).values(group)).rejects.toThrow();
    const version = { customerId, number: 1, content: {} };
    await expect(emptyDb.orm.insert(heroContentVersions).values(version)).rejects.toThrow();
    const tally = { groupId, role: 'data', dimension: 'competence', level: 4, count: 1 };
    await expect(emptyDb.orm.insert(heroTallies).values(tally)).rejects.toThrow();
  });

  it('setzt last_contact_at beim Anlegen auf created_at und löscht Weitergaben mit dem Kontakt', async () => {
    const { customerId } = await insertGroup('KONTAKT234');
    const [contact] = await emptyDb.orm
      .insert(heroContacts)
      .values({ customerId, name: 'Erika Beispiel', email: 'erika@example.org', wishes: ['community'] })
      .returning();
    expect(contact!.lastContactAt).toEqual(contact!.createdAt);
    await emptyDb.orm.insert(heroContactShares).values({ contactId: contact!.id, recipient: 'Teamleitung' });

    await emptyDb.orm.delete(heroContacts).where(eq(heroContacts.id, contact!.id));

    const shares = await emptyDb.orm
      .select()
      .from(heroContactShares)
      .where(eq(heroContactShares.contactId, contact!.id));
    expect(shares).toEqual([]);
  });
});
