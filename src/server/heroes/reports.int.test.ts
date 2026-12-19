import { createHash, randomBytes } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { afterAll, expect, it } from 'vitest';
import { createDb } from '../../db/client.ts';
import { heroReports } from '../../db/schema.ts';
import { dimensions, roles } from '../../domain/heroes/ruleset.ts';
import { loadConfig } from '../config.ts';
import { changeReport, managementReport, teamReport } from './reports.ts';
import { archivedGroup, release } from './test-report.ts';

const db = createDb(loadConfig(process.env).databaseUrl);
afterAll(() => db.close());

const stored = async (id: string) => {
  const [report] = await db.orm.select().from(heroReports).where(eq(heroReports.groupId, id));
  return report!;
};
const hash = (token: string) => createHash('sha256').update(token).digest('hex');

it.each([
  [9, 0],
  [4, 6],
])('AK-22, AK-24: %i Erstspiele und %i Wiederholungen geben weder Anzahl noch Link frei', async (first, repeats) => {
  const id = await archivedGroup(db, first, repeats);
  expect((await teamReport(db, id))?.content).toEqual({ kind: 'too-few' });
  expect(await changeReport(db, id, { intent: 'release' })).toMatchObject({ ok: false });
  expect(await stored(id)).toMatchObject({ content: { kind: 'too-few' }, releasedAt: null, tokenHash: null });
});

it('AK-20–23: zehn Erstspiele ergeben nur Discovery und Anzahl, ohne Einstufungen, Kunden- oder Kontaktdaten und Filter', async () => {
  const id = await archivedGroup(db);
  const content = {
    kind: 'report',
    firstPlays: 10,
    rows: roles.flatMap((role) => dimensions.map((dimension) => ({ role, dimension, shares: [0, 0, 50, 50] }))),
  };
  expect((await stored(id)).content).toEqual(content);
  expect((await teamReport(db, id))?.content).toEqual(content);
  const token = await release(db, id);
  const expected = { label: 'Pilot', content };
  const page = { params: { token }, url: new URL('https://example.org/heroes/r/' + token) };
  expect(await managementReport(db, page)).toEqual(expected);
  page.url.search = '?role=coding&first_plays=1&from=2099-01-01&groupId=other';
  expect(await managementReport(db, page)).toEqual(expected);
});

it('AK-24: eine gesperrte Freigabe erfordert einen eigenen Prüfschritt', async () => {
  const id = await archivedGroup(db, 10, 0, 10);
  expect(await teamReport(db, id)).toMatchObject({ blocked: true });
  for (const input of [{ intent: 'release' }, { intent: 'review', release: true }]) {
    expect(await changeReport(db, id, input)).toMatchObject({ ok: false });
  }
  expect(await stored(id)).toMatchObject({ reviewedAt: null, releasedAt: null, tokenHash: null });
  expect(await changeReport(db, id, { intent: 'review' })).toMatchObject({ ok: true });
  expect(await stored(id)).toMatchObject({ reviewedAt: expect.any(Date), releasedAt: null, tokenHash: null });
  expect(await teamReport(db, id)).toMatchObject({ blocked: false });
  await release(db, id);
  expect((await stored(id)).releasedAt).toBeInstanceOf(Date);
});

it('AK-25: nur der aktuelle Hash öffnet den freigegebenen Bericht, der Inhalt bleibt gleich', async () => {
  const id = await archivedGroup(db);
  const original = await stored(id);
  const read = (token: string) => managementReport(db, { params: { token } });
  const before = randomBytes(32).toString('base64url');
  await db.orm
    .update(heroReports)
    .set({ tokenHash: hash(before) })
    .where(eq(heroReports.groupId, id));
  expect(await read(before)).toBeUndefined();
  const first = await release(db, id);
  expect((await stored(id)).tokenHash).toBe(hash(first));
  expect(await read(first)).toBeDefined();
  const second = await release(db, id);
  expect(await read(first)).toBeUndefined();
  expect(await read(second)).toEqual({ label: 'Pilot', content: original.content });
  expect(await stored(id)).toEqual({ ...original, tokenHash: hash(second), releasedAt: expect.any(Date) });
});
