import { randomUUID } from 'node:crypto';
import { eq, inArray } from 'drizzle-orm';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { createDb } from '../../db/client.ts';
import {
  heroContactShares,
  heroContacts,
  heroContentVersions,
  heroCustomers,
  heroGroups,
  heroReports,
  heroSavedGames,
  heroTallies,
  heroTotals,
} from '../../db/schema.ts';
import { loadConfig } from '../config.ts';
import { hashCode, randomCode } from './codes.ts';
import { createContact } from './contacts.ts';
import { runHeroesRetention } from './retention.ts';

const db = createDb(loadConfig(process.env).databaseUrl);

const DAY_MS = 24 * 60 * 60 * 1000;

// Beratungsende nahe am heutigen Datum, damit die Läufe in Fall 1 die
// 12-Monats-Frist frisch angelegter Kontakte nicht berühren.
const ENDS_ON = isoDay(10);
const LATER_ENDS_ON = isoDay(40);
const FAR_ENDS_ON = '2099-12-31';

const OPEN_CODE = 'FRIST2AAAA';
const ARCHIVED_CODE = 'FRIST2AAAB';
const LATER_CODE = 'FRIST2BBBB';
const CONTACT_CODE = 'FRIST2CCCC';
const PLAY_CODES = [OPEN_CODE, ARCHIVED_CODE, LATER_CODE, CONTACT_CODE, 'FRIST2DDDD', 'FRIST2EEEE'];

const CONTACT_NAME = 'Erika Beispiel';
const CONTACT_EMAIL = 'frist-1@example.org';

interface Fixtures {
  customerId: string;
  laterCustomerId: string;
  contactCustomerId: string;
  openGroupId: string;
  archivedGroupId: string;
  laterGroupId: string;
}

let fx: Fixtures;
// Alles, was nie in der Protokollzeile auftauchen darf; wächst mit den Fixtures.
const forbiddenInLog: string[] = [CONTACT_EMAIL, CONTACT_NAME, ...PLAY_CODES];

function isoDay(offsetDays: number): string {
  return new Date(Date.now() + offsetDays * DAY_MS).toISOString().slice(0, 10);
}

// 11:00 UTC ist 12 bzw. 13 Uhr in Berlin, also sicher derselbe Kalendertag.
function noonBerlin(day: string, offsetDays: number): Date {
  return new Date(new Date(`${day}T11:00:00Z`).getTime() + offsetDays * DAY_MS);
}

function first<T>(rows: T[]): T {
  const row = rows[0];
  if (row === undefined) throw new Error('Fixture-Zeile fehlt');
  return row;
}

async function insertCustomer(label: string, engagementEndsOn: string): Promise<string> {
  const rows = await db.orm
    .insert(heroCustomers)
    .values({ label, engagementEndsOn })
    .returning({ id: heroCustomers.id });
  return first(rows).id;
}

async function insertContentVersion(customerId: string): Promise<string> {
  const rows = await db.orm
    .insert(heroContentVersions)
    .values({ customerId, number: 1, content: {} })
    .returning({ id: heroContentVersions.id });
  return first(rows).id;
}

interface GroupInput {
  customerId: string;
  contentVersionId: string;
  playCode: string;
  closedAt?: Date;
  withReport: boolean;
}

// Gruppe mit Zähler und Gesamtzahl, damit die Kaskade sichtbar geprüft werden kann.
async function insertGroup(input: GroupInput): Promise<string> {
  const { customerId, contentVersionId, playCode, closedAt, withReport } = input;
  const rows = await db.orm
    .insert(heroGroups)
    .values({ customerId, contentVersionId, label: `Gruppe ${playCode}`, playCode, closedAt })
    .returning({ id: heroGroups.id });
  const groupId = first(rows).id;
  await db.orm.insert(heroTallies).values({ groupId, role: 'coding', dimension: 'interest', level: 2, count: 3 });
  await db.orm.insert(heroTotals).values({ groupId, firstPlays: 3 });
  if (withReport) await db.orm.insert(heroReports).values({ groupId, content: { kind: 'too-few' } });
  return groupId;
}

async function createFixtures(): Promise<Fixtures> {
  const customerId = await insertCustomer('Frist Kunde A', ENDS_ON);
  const versionId = await insertContentVersion(customerId);
  const openGroupId = await insertGroup({
    customerId,
    contentVersionId: versionId,
    playCode: OPEN_CODE,
    withReport: false,
  });
  const archivedGroupId = await insertGroup({
    customerId,
    contentVersionId: versionId,
    playCode: ARCHIVED_CODE,
    closedAt: new Date(),
    withReport: true,
  });
  const laterCustomerId = await insertCustomer('Frist Kunde B', LATER_ENDS_ON);
  const laterVersionId = await insertContentVersion(laterCustomerId);
  const laterGroupId = await insertGroup({
    customerId: laterCustomerId,
    contentVersionId: laterVersionId,
    playCode: LATER_CODE,
    withReport: true,
  });
  // Eigener Kunde mit fernem Beratungsende: Der Kontaktfall darf nicht an Gruppenfristen hängen.
  const contactCustomerId = await insertCustomer('Frist Kunde C', FAR_ENDS_ON);
  const contactVersionId = await insertContentVersion(contactCustomerId);
  await insertGroup({
    customerId: contactCustomerId,
    contentVersionId: contactVersionId,
    playCode: CONTACT_CODE,
    withReport: false,
  });
  return { customerId, laterCustomerId, contactCustomerId, openGroupId, archivedGroupId, laterGroupId };
}

async function groupState(groupId: string) {
  const [groups, tallies, totals, reports] = await Promise.all([
    db.orm.select().from(heroGroups).where(eq(heroGroups.id, groupId)),
    db.orm.select().from(heroTallies).where(eq(heroTallies.groupId, groupId)),
    db.orm.select().from(heroTotals).where(eq(heroTotals.groupId, groupId)),
    db.orm.select().from(heroReports).where(eq(heroReports.groupId, groupId)),
  ]);
  return {
    groups: groups.length,
    tallies: tallies.length,
    totals: totals.length,
    reports: reports.length,
  };
}

async function contactState(contactId: string) {
  const [contacts, shares] = await Promise.all([
    db.orm.select().from(heroContacts).where(eq(heroContacts.id, contactId)),
    db.orm.select().from(heroContactShares).where(eq(heroContactShares.contactId, contactId)),
  ]);
  return { contacts: contacts.length, shares: shares.length };
}

// Jeder Lauf geht hierüber, damit das Protokoll (genau eine Zeile, ohne Inhalte)
// bei jedem Lauf geprüft wird, auch bei denen, die tatsächlich etwas löschen.
async function runLogged(now: Date) {
  const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
  const result = await runHeroesRetention(db, now);
  expect(log).toHaveBeenCalledTimes(1);
  const line = String(log.mock.calls[0]?.[0]);
  expect(JSON.parse(line)).toEqual({
    level: 'info',
    msg: 'heroes retention',
    groups: result.groups,
    contacts: result.contacts,
    savedGames: result.savedGames,
  });
  for (const text of forbiddenInLog) expect(line).not.toContain(text);
  log.mockRestore();
  return result;
}

const contactBody = {
  code: CONTACT_CODE,
  name: CONTACT_NAME,
  email: CONTACT_EMAIL,
  wishes: ['community', 'mentoring'],
  roles: ['coding'],
  consentContact: true,
  consentShare: true,
};

async function createContactWithShare() {
  expect(await createContact(db, contactBody)).toEqual({ status: 201, body: {} });
  const row = first(
    await db.orm
      .select({ id: heroContacts.id, lastContactAt: heroContacts.lastContactAt })
      .from(heroContacts)
      .where(eq(heroContacts.email, CONTACT_EMAIL)),
  );
  await db.orm.insert(heroContactShares).values({ contactId: row.id, recipient: 'Team Beispiel' });
  forbiddenInLog.push(row.id);
  return row;
}

function oneYearAfter(date: Date, offsetMs: number): Date {
  const shifted = new Date(date.getTime());
  shifted.setUTCFullYear(shifted.getUTCFullYear() + 1);
  return new Date(shifted.getTime() + offsetMs);
}

const WINTER_PLAY_CODE = 'FRIST2DDDD';
const SUMMER_PLAY_CODE = 'FRIST2EEEE';
const edgeCustomerIds: string[] = [];

async function insertEdgeGroup(label: string, engagementEndsOn: string, playCode: string): Promise<string> {
  const customerId = await insertCustomer(label, engagementEndsOn);
  edgeCustomerIds.push(customerId);
  const contentVersionId = await insertContentVersion(customerId);
  return insertGroup({ customerId, contentVersionId, playCode, withReport: true });
}

beforeAll(async () => {
  fx = await createFixtures();
  forbiddenInLog.push(fx.customerId, fx.openGroupId, fx.archivedGroupId, fx.laterGroupId);
});

afterEach(() => {
  vi.restoreAllMocks();
});

afterAll(async () => {
  const customerIds = [fx.customerId, fx.laterCustomerId, fx.contactCustomerId, ...edgeCustomerIds];
  await db.orm.delete(heroContacts).where(eq(heroContacts.email, CONTACT_EMAIL));
  await db.orm.delete(heroGroups).where(inArray(heroGroups.playCode, PLAY_CODES));
  await db.orm.delete(heroContentVersions).where(inArray(heroContentVersions.customerId, customerIds));
  await db.orm.delete(heroCustomers).where(inArray(heroCustomers.id, customerIds));
  await db.close();
});

describe('runHeroesRetention', () => {
  it('AK-34: Gruppen bleiben bis zum Beratungsende und werden danach samt Zählern, Gesamtzahl und Bericht gelöscht', async () => {
    await runLogged(noonBerlin(ENDS_ON, -1));
    expect(await groupState(fx.openGroupId)).toEqual({ groups: 1, tallies: 1, totals: 1, reports: 0 });
    expect(await groupState(fx.archivedGroupId)).toEqual({ groups: 1, tallies: 1, totals: 1, reports: 1 });

    const result = await runLogged(noonBerlin(ENDS_ON, 1));
    expect(result.groups).toBeGreaterThanOrEqual(2);
    const gone = { groups: 0, tallies: 0, totals: 0, reports: 0 };
    expect(await groupState(fx.openGroupId)).toEqual(gone);
    expect(await groupState(fx.archivedGroupId)).toEqual(gone);

    // Kunde und Inhaltsstand sind keine Gruppenaggregate und bleiben.
    const customers = await db.orm.select().from(heroCustomers).where(eq(heroCustomers.id, fx.customerId));
    expect(customers).toHaveLength(1);
    const versions = await db.orm
      .select()
      .from(heroContentVersions)
      .where(eq(heroContentVersions.customerId, fx.customerId));
    expect(versions).toHaveLength(1);
    expect(await groupState(fx.laterGroupId)).toEqual({ groups: 1, tallies: 1, totals: 1, reports: 1 });
  });

  it('AK-34: Kontaktanfragen bleiben 12 Monate ab letztem Kontakt und werden danach samt Weitergabe gelöscht', async () => {
    const contact = await createContactWithShare();

    await runLogged(oneYearAfter(contact.lastContactAt, -DAY_MS));
    expect(await contactState(contact.id)).toEqual({ contacts: 1, shares: 1 });

    const result = await runLogged(oneYearAfter(contact.lastContactAt, DAY_MS));
    expect(result.contacts).toBeGreaterThanOrEqual(1);
    expect(await contactState(contact.id)).toEqual({ contacts: 0, shares: 0 });
  });

  it('AK-34, AK-39: löscht Spielstände erst nach Ablauf und protokolliert nur die Anzahl', async () => {
    const expiresAt = new Date();
    const codeHash = hashCode(randomCode());
    forbiddenInLog.push(codeHash);
    const saved = () => db.orm.select().from(heroSavedGames).where(eq(heroSavedGames.codeHash, codeHash));
    await db.orm.insert(heroSavedGames).values({ codeHash, rotation: 0, answers: [], expiresAt });
    await runLogged(expiresAt);
    expect(await saved()).toHaveLength(1);
    const result = await runLogged(new Date(expiresAt.getTime() + 1));
    expect(result.savedGames).toBeGreaterThanOrEqual(1);
    expect(await saved()).toHaveLength(0);
  });

  it('AK-34: Ein Lauf ohne eigene Löschkandidaten protokolliert genau eine Zeile ohne Inhalte', async () => {
    // Die Inhaltsprüfung läuft in runLogged; hier zusätzlich ein Lauf zum heutigen Zeitpunkt.
    const result = await runLogged(new Date());
    expect(result.groups).toBeGreaterThanOrEqual(0);
    expect(result.contacts).toBeGreaterThanOrEqual(0);
    expect(result.savedGames).toBeGreaterThanOrEqual(0);
  });
});

// Läuft als letzter Block: Die Läufe im Jahr 2030 löschen alle Daten mit früheren Fristen.
describe('runHeroesRetention an der Tagesgrenze', () => {
  it('AK-34: Frist endet um Mitternacht in Europe/Berlin, nicht in UTC (Winter- und Sommerzeit)', async () => {
    forbiddenInLog.push(WINTER_PLAY_CODE, SUMMER_PLAY_CODE);
    const winterId = await insertEdgeGroup('Fristgrenze Winter', '2030-01-15', WINTER_PLAY_CODE);
    const summerId = await insertEdgeGroup('Fristgrenze Sommer', '2030-07-15', SUMMER_PLAY_CODE);
    const gone = await groupState(randomUUID());
    const winterKept = await groupState(winterId);
    const summerKept = await groupState(summerId);
    expect(winterKept).not.toEqual(gone);
    expect(summerKept).not.toEqual(gone);

    // Winter (MEZ, UTC+1): Berlin 23:59 am 15. bleibt, 00:01 am 16. wird gelöscht
    await runLogged(new Date('2030-01-15T22:59:00Z'));
    expect(await groupState(winterId)).toEqual(winterKept);
    await runLogged(new Date('2030-01-15T23:01:00Z'));
    expect(await groupState(winterId)).toEqual(gone);
    expect(await groupState(summerId)).toEqual(summerKept);

    // Sommer (MESZ, UTC+2): Berlin 23:59 am 15. bleibt, 00:01 am 16. wird gelöscht
    await runLogged(new Date('2030-07-15T21:59:00Z'));
    expect(await groupState(summerId)).toEqual(summerKept);
    await runLogged(new Date('2030-07-15T22:01:00Z'));
    expect(await groupState(summerId)).toEqual(gone);
  });
});
