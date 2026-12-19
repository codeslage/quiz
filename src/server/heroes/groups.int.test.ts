import { randomUUID } from 'node:crypto';
import { eq, sql } from 'drizzle-orm';
import { afterAll, afterEach, beforeEach, expect, it } from 'vitest';
import { createDb } from '../../db/client.ts';
import {
  heroContentVersions,
  heroCustomers,
  heroGroups,
  heroReports,
  heroTallies,
  heroTotals,
} from '../../db/schema.ts';
import { testContent } from '../../domain/heroes/test-content.ts';
import { loadConfig } from '../config.ts';
import { publishContent } from './content.ts';
import { finish } from './finish.ts';
import { archiveGroup, changeGroup, deleteGroup, listGroups } from './groups.ts';
import { playStory } from './play.ts';

const db = createDb(loadConfig(process.env).databaseUrl);
const confirmed = { confirmation: 'Teilnahmeschluss' };
const context = { source: 'test', limiter: { allow: () => true }, burst: { record: () => false } };
let customerId: string;

beforeEach(async () => {
  customerId = randomUUID();
  await db.orm.insert(heroCustomers).values({ id: customerId, label: 'Test Gruppen', engagementEndsOn: '2099-12-31' });
});

afterEach(async () => {
  await db.orm.delete(heroGroups).where(eq(heroGroups.customerId, customerId));
  await db.orm.delete(heroContentVersions).where(eq(heroContentVersions.customerId, customerId));
  await db.orm.delete(heroCustomers).where(eq(heroCustomers.id, customerId));
});

afterAll(() => db.close());

async function openGroup() {
  const version = await publishContent(db.orm, customerId, testContent());
  if (!version.ok) throw new Error('Testinhalt nicht veröffentlichbar');
  expect(await changeGroup(db, customerId, { label: 'Test' })).toMatchObject({ ok: true });
  const [group] = await listGroups(db, customerId);
  if (!group?.playCode) throw new Error('Spiel-Link fehlt');
  return { id: group.id, code: group.playCode, versionId: version.id };
}

const reports = (id: string) => db.orm.select().from(heroReports).where(eq(heroReports.groupId, id));
async function expectNoCounters(id: string) {
  expect(await db.orm.select().from(heroTallies).where(eq(heroTallies.groupId, id))).toEqual([]);
  expect(await db.orm.select().from(heroTotals).where(eq(heroTotals.groupId, id))).toEqual([]);
}

it('AK-30, AK-32: ohne Version, bei Zusatzfeldern oder fremdem Kunden keine Änderung', async () => {
  expect(await changeGroup(db, customerId, { label: 'Test' })).toMatchObject({ ok: false });
  expect(await listGroups(db, customerId)).toEqual([]);
  const { id, code } = await openGroup();
  expect(await changeGroup(db, customerId, { label: 'Test', playCode: code })).toMatchObject({ ok: false });
  expect(await changeGroup(db, randomUUID(), { groupId: id })).toMatchObject({ ok: false });
  for (const input of [{ confirmation: 'Teilnahmeschluss ' }, { ...confirmed, extra: true }]) {
    expect(await archiveGroup(db.orm, id, input)).toMatchObject({ ok: false });
  }
  expect(await listGroups(db, customerId)).toMatchObject([{ id, playCode: code, closedAt: null }]);
  expect(await reports(id)).toEqual([]);
});

it('AK-29, AK-30: Linkwechsel nach neuer Veröffentlichung behält Version 1 und entwertet den alten Code', async () => {
  const { id, code, versionId } = await openGroup();
  expect((await publishContent(db.orm, customerId, testContent())).ok).toBe(true);
  expect(await changeGroup(db, customerId, { groupId: id })).toMatchObject({ ok: true });
  const [group] = await db.orm.select().from(heroGroups).where(eq(heroGroups.id, id));
  expect(group?.contentVersionId).toBe(versionId);
  expect(group?.playCode).toMatch(/^[A-Z2-7]{10}$/);
  expect(await playStory(db, code)).toBeUndefined();
  expect(await finish(db, id, code, [], context)).toBe(404);
  expect(await playStory(db, group!.playCode)).toBeDefined();
});

it('AK-24, AK-25: erst beim Archivieren genau ein unveränderlicher Bericht aus Erstspielen', async () => {
  const { id, code } = await openGroup();
  for (const level of [0, 1] as const) {
    for (let i = 0; i < 5; i++) {
      expect(await finish(db, id, code, [{ role: 'coding', dimension: 'interest', level }], context)).toBe(200);
    }
  }
  expect(await finish(db, id, code, [], context)).toBe(200);
  expect(await reports(id)).toEqual([]);
  expect(await listGroups(db, customerId)).toEqual([{ id, label: 'Test', number: 1, playCode: code, closedAt: null }]);
  expect(await archiveGroup(db.orm, id, confirmed)).toMatchObject({ ok: true });
  const snapshot = await reports(id);
  expect(snapshot).toMatchObject([
    {
      content: {
        kind: 'report',
        firstPlays: 10,
        rows: expect.arrayContaining([{ role: 'coding', dimension: 'interest', shares: [50, 50, 0, 0] }]),
      },
      releasedAt: null,
      tokenHash: null,
    },
  ]);
  expect(await archiveGroup(db.orm, id, confirmed)).toMatchObject({ ok: false });
  expect(await changeGroup(db, customerId, { groupId: id })).toMatchObject({ ok: false });
  expect(await finish(db, id, code, [], context)).toBe(404);
  expect(await playStory(db, code)).toBeUndefined();
  expect(await reports(id)).toEqual(snapshot);
  await expectNoCounters(id);
});

it('AK-25: ein gleichzeitiger Abschluss wartet auf die Archivierung und wird danach abgelehnt', async () => {
  const { id, code } = await openGroup();
  let pending: ReturnType<typeof finish> | undefined;
  await db.orm.transaction(async (tx) => {
    // Die äußere Transaktion hält die Gruppensperre nach dem Archivieren bis zum wartenden Abschluss.
    expect(await archiveGroup(tx, id, confirmed)).toMatchObject({ ok: true });
    const [session] = await tx.execute<{ pid: number }>(sql`select pg_backend_pid() as pid`);
    pending = finish(db, id, code, [{ role: 'data', dimension: 'experience', level: 2 }], context);
    await expectWaiting(session!.pid);
  });
  expect(await pending).toBe(404);
  expect((await reports(id)).map((r) => r.content)).toEqual([{ kind: 'too-few' }]);
  await expectNoCounters(id);
});

it('AK-25: scheitert der Bericht, bleiben Gruppe und Zähler unverändert', async () => {
  const { id, code } = await openGroup();
  const cell = { groupId: id, role: 'unbekannt', dimension: 'interest', level: 1, count: 10 };
  await db.orm.insert(heroTallies).values(cell);
  await db.orm.insert(heroTotals).values({ groupId: id, firstPlays: 10 });
  await expect(archiveGroup(db.orm, id, confirmed)).rejects.toThrow();
  expect(await playStory(db, code)).toBeDefined();
  expect(await reports(id)).toEqual([]);
  expect(await db.orm.select().from(heroTallies).where(eq(heroTallies.groupId, id))).toEqual([cell]);
  expect(await db.orm.select().from(heroTotals).where(eq(heroTotals.groupId, id))).toEqual([
    { groupId: id, firstPlays: 10 },
  ]);
});

async function expectWaiting(pid: number) {
  await expect
    .poll(async () => {
      const [row] = await db.sql`select exists (
        select from pg_stat_activity where ${pid} = any(pg_blocking_pids(pid))
      ) as waiting`;
      return row?.waiting;
    })
    .toBe(true);
}

it('AK-25: Abschluss hält die Sperre, Archivieren wartet und zählt ihn mit', async () => {
  const { id, code } = await openGroup();
  const cell = { role: 'coding', dimension: 'interest' } as const;
  for (let i = 0; i < 9; i++) {
    expect(await finish(db, id, code, [{ ...cell, level: i < 5 ? 0 : 1 }], context)).toBe(200);
  }
  let pending: ReturnType<typeof archiveGroup> | undefined;
  await db.orm.transaction(async (tx) => {
    expect(await finish({ orm: tx }, id, code, [{ ...cell, level: 1 }], context)).toBe(200);
    const [session] = await tx.execute<{ pid: number }>(sql`select pg_backend_pid() as pid`);
    pending = archiveGroup(db.orm, id, confirmed);
    await expectWaiting(session!.pid);
  });
  expect(await pending).toMatchObject({ ok: true });
  expect(await reports(id)).toMatchObject([
    {
      content: {
        firstPlays: 10,
        rows: expect.arrayContaining([{ ...cell, shares: [50, 50, 0, 0] }]),
      },
    },
  ]);
  await expectNoCounters(id);
});

it('AK-31: fehlende, falsche oder erweiterte Bestätigung löscht nichts', async () => {
  const { id, code } = await openGroup();
  for (const input of [{}, { confirmation: 'Löschen ' }, { confirmation: 'Löschen', extra: true }]) {
    expect(await deleteGroup(db, id, input)).toMatchObject({ ok: false, status: 400 });
    expect(await playStory(db, code)).toBeDefined();
  }
});

it.each([false, true])('AK-31: Kaskade entfernt alle abhängigen Daten (archiviert: %s)', async (closed) => {
  const { id, code } = await openGroup();
  expect(await finish(db, id, code, [{ role: 'coding', dimension: 'interest', level: 1 }], context)).toBe(200);
  expect(await db.orm.select().from(heroTallies).where(eq(heroTallies.groupId, id))).toHaveLength(1);
  expect(await db.orm.select().from(heroTotals).where(eq(heroTotals.groupId, id))).toHaveLength(1);
  if (closed) {
    expect(await archiveGroup(db.orm, id, confirmed)).toMatchObject({ ok: true });
    expect(await reports(id)).toHaveLength(1);
  }
  expect(await deleteGroup(db, id, { confirmation: 'Löschen' })).toEqual({ ok: true, customerId });
  expect(await listGroups(db, customerId)).toEqual([]);
  await expectNoCounters(id);
  expect(await reports(id)).toEqual([]);
});
