import { createHash, randomInt } from 'node:crypto';
import { eq, inArray, sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createDb } from '../../db/client.ts';
import { heroContentVersions, heroCustomers, heroGroups, heroSavedGames } from '../../db/schema.ts';
import type { HeroContent } from '../../domain/heroes/content.ts';
import { testContent } from '../../domain/heroes/test-content.ts';
import { loadConfig } from '../config.ts';
import { createRateLimiter } from '../rate-limit.ts';
import { createBurstCounter } from './burst.ts';
import { publishContent } from './content.ts';
import { playStep } from './play.ts';
import { runHeroesRetention } from './retention.ts';
import { resumeGame, saveGame } from './saved-games.ts';

type Answer = { taskId: string; optionId: string };
type Outcome = { status: number; body: Record<string, unknown> };

const db = createDb(loadConfig(process.env).databaseUrl);
const NOT_FOUND = 'Spielcode nicht gefunden oder abgelaufen.';
const SAVE_CODE = /^[A-Z2-7]{10}$/;
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const DAY_MS = 86_400_000;
const customerIds: string[] = [];
const contentIds: string[] = [];
const groupIds: string[] = [];
const savedHashes: string[] = [];
const fixture = { playCode: '', groupId: '', otherPlayCode: '', answers: [] as Answer[] };

const limits = () => ({
  source: '192.0.2.1',
  limiter: createRateLimiter({ limit: 100, windowMs: 3_600_000 }),
  burst: createBurstCounter({ limit: 50, windowMs: 60_000, now: Date.now }),
});
const denied = () => ({ source: '192.0.2.1', limiter: { allow: () => false } });

// Vertrag: SHA-256 hex über den Code in Großbuchstaben ohne Bindestrich.
const hashOf = (code: string) => createHash('sha256').update(code.replaceAll('-', '').toUpperCase()).digest('hex');

const randomCode = () => Array.from({ length: 10 }, () => ALPHABET[randomInt(32)]).join('');

function first<T>(rows: T[]): T {
  const row = rows[0];
  if (row === undefined) throw new Error('Erwartete Zeile fehlt');
  return row;
}

async function createGroup(label: string) {
  const customer = first(
    await db.orm
      .insert(heroCustomers)
      .values({ label, engagementEndsOn: '2099-12-31' })
      .returning({ id: heroCustomers.id }),
  );
  customerIds.push(customer.id);
  const draft: HeroContent = testContent();
  delete draft.ruleset;
  const published = await publishContent(db.orm, customer.id, draft);
  if (!published.ok) throw new Error('Inhalt wurde nicht veröffentlicht');
  contentIds.push(published.id);
  const playCode = randomCode();
  const group = first(
    await db.orm
      .insert(heroGroups)
      .values({ customerId: customer.id, contentVersionId: published.id, label: 'Offen', playCode })
      .returning({ id: heroGroups.id }),
  );
  groupIds.push(group.id);
  return { playCode, groupId: group.id };
}

async function step(code: string, answers: Answer[], saveCode?: string): Promise<Outcome> {
  const input = { code, rotation: 3, firstPlay: true, answers, ...(saveCode ? { saveCode } : {}) };
  return (await playStep(db, input, limits())) as unknown as Outcome;
}

// Gültige Antworten entstehen nur über echte Schritte, weil der Server sie nachrechnet.
async function collectAnswers(code: string, count: number): Promise<Answer[]> {
  const answers: Answer[] = [];
  while (answers.length < count) {
    const { body } = await step(code, answers);
    const task = body.task as { id: string; options: { id: string }[] };
    answers.push({ taskId: task.id, optionId: first(task.options).id });
  }
  return answers;
}

async function save(input: unknown, now?: Date): Promise<Outcome> {
  const outcome = (await saveGame(db, input, limits(), now)) as unknown as Outcome;
  if (outcome.status === 201) savedHashes.push(hashOf(String(outcome.body.saveCode)));
  return outcome;
}

async function resume(input: unknown, now?: Date): Promise<Outcome> {
  return (await resumeGame(db, input, limits(), now)) as unknown as Outcome;
}

async function savedCode(answers = fixture.answers): Promise<string> {
  const outcome = await save({ code: fixture.playCode, rotation: 3, answers });
  expect(outcome.status).toBe(201);
  return String(outcome.body.saveCode);
}

const rowsFor = (code: string) =>
  db.orm
    .select()
    .from(heroSavedGames)
    .where(eq(heroSavedGames.codeHash, hashOf(code)));

beforeAll(async () => {
  const own = await createGroup('Test Spielcode');
  const other = await createGroup('Test Spielcode anderer Kunde');
  Object.assign(fixture, { ...own, otherPlayCode: other.playCode });
  fixture.answers = await collectAnswers(own.playCode, 3);
});

afterAll(async () => {
  if (savedHashes.length > 0) {
    await db.orm.delete(heroSavedGames).where(inArray(heroSavedGames.codeHash, savedHashes));
  }
  await db.orm.delete(heroGroups).where(inArray(heroGroups.id, groupIds));
  await db.orm.delete(heroContentVersions).where(inArray(heroContentVersions.id, contentIds));
  await db.orm.delete(heroCustomers).where(inArray(heroCustomers.id, customerIds));
  await db.close();
});

describe('Stand speichern', () => {
  it('AK-39 speichern liefert 201 und einen Spielcode aus 10 Zeichen', async () => {
    const outcome = await save({ code: fixture.playCode, rotation: 3, answers: fixture.answers });
    expect(outcome.status).toBe(201);
    expect(String(outcome.body.saveCode)).toMatch(SAVE_CODE);
  });

  it('AK-33 die Zeile enthält nur Hash, Rotation, Antworten und Ablauf', async () => {
    const now = new Date();
    const outcome = await save({ code: fixture.playCode, rotation: 3, answers: fixture.answers }, now);
    const code = String(outcome.body.saveCode);
    const row = first(await rowsFor(code));
    expect(Object.keys(row).sort()).toEqual(['answers', 'codeHash', 'expiresAt', 'rotation']);
    expect(row.codeHash).toBe(hashOf(code));
    expect(row.rotation).toBe(3);
    expect(row.answers).toEqual(fixture.answers);
    expect(Math.abs(row.expiresAt.getTime() - (now.getTime() + 7 * DAY_MS))).toBeLessThan(1000);
    const json = JSON.stringify(row);
    expect(json).not.toContain(code);
    expect(json).not.toContain(fixture.groupId);
    expect(json).not.toContain(fixture.playCode);
  });

  it('AK-33 die Tabelle hat genau vier Spalten und keinen Fremdschlüssel', async () => {
    const columns = (await db.orm.execute(
      sql`select column_name from information_schema.columns where table_name = 'hero_saved_games'`,
    )) as unknown as { column_name: string }[];
    expect(columns.map((c) => c.column_name).sort()).toEqual(['answers', 'code_hash', 'expires_at', 'rotation']);
    const foreignKeys = (await db.orm.execute(
      sql`select constraint_name from information_schema.table_constraints
          where table_name = 'hero_saved_games' and constraint_type = 'FOREIGN KEY'`,
    )) as unknown as unknown[];
    expect(foreignKeys).toHaveLength(0);
  });

  it('AK-39 erneutes Speichern mit saveCode überschreibt denselben Stand', async () => {
    const code = await savedCode(fixture.answers.slice(0, 2));
    const again = await save({ code: fixture.playCode, rotation: 3, answers: fixture.answers, saveCode: code });
    expect(again.status).toBe(201);
    expect(again.body.saveCode).toBe(code);
    const rows = await rowsFor(code);
    expect(rows).toHaveLength(1);
    expect(first(rows).answers).toEqual(fixture.answers);
  });
});

describe('Stand speichern, Fehlerfälle', () => {
  it('AK-39 eine manipulierte Antwort ergibt 409', async () => {
    const forged = [
      ...fixture.answers.slice(0, 2),
      { taskId: first(fixture.answers).taskId, optionId: crypto.randomUUID() },
    ];
    const outcome = await save({ code: fixture.playCode, rotation: 3, answers: forged });
    expect(outcome.status).toBe(409);
    expect(outcome.body.error).toEqual(expect.any(String));
  });

  it('AK-39 eine ungültige Form ergibt 400', async () => {
    for (const input of [
      null,
      { code: fixture.playCode, rotation: 'drei', answers: 'keine' },
      { code: fixture.playCode, rotation: 9, answers: [] },
    ]) {
      const outcome = await save(input);
      expect(outcome.status).toBe(400);
    }
  });

  it('AK-39 ein unbekannter Spiel-Code ergibt 404', async () => {
    const outcome = await save({ code: randomCode(), rotation: 3, answers: [] });
    expect(outcome.status).toBe(404);
  });

  it('AK-39 ein verweigernder Limiter ergibt 429 beim Speichern', async () => {
    const input = { code: fixture.playCode, rotation: 3, answers: fixture.answers };
    const outcome = (await saveGame(db, input, denied())) as unknown as Outcome;
    expect(outcome.status).toBe(429);
  });
});

describe('Spielstand fortsetzen', () => {
  it('AK-39 fortsetzen liefert dieselbe Rotation und dieselben Antworten', async () => {
    const code = await savedCode();
    const outcome = await resume({ code: fixture.playCode, saveCode: code });
    expect(outcome).toEqual({ status: 200, body: { rotation: 3, answers: fixture.answers } });
  });

  it('AK-39 der Spielcode gilt auch klein geschrieben und mit Bindestrich', async () => {
    const code = await savedCode();
    const dashed = `${code.slice(0, 5)}-${code.slice(5)}`;
    for (const variant of [code.toLowerCase(), dashed, dashed.toLowerCase()]) {
      const outcome = await resume({ code: fixture.playCode, saveCode: variant });
      expect(outcome.status).toBe(200);
    }
  });

  it('AK-39 unbekannt, falsches Format, fremde Gruppe und abgelaufen ergeben dieselbe Meldung', async () => {
    const code = await savedCode();
    const cases: [unknown, Date?][] = [
      [{ code: fixture.playCode, saveCode: randomCode() }],
      [{ code: fixture.playCode, saveCode: 'kein code!' }],
      [{ code: fixture.playCode }],
      [{ code: randomCode(), saveCode: code }],
      [{ code: fixture.otherPlayCode, saveCode: code }],
      [{ code: fixture.playCode, saveCode: code }, new Date(Date.now() + 8 * DAY_MS)],
    ];
    for (const [input, now] of cases) {
      expect(await resume(input, now)).toEqual({ status: 404, body: { error: NOT_FOUND } });
    }
  });

  it('AK-39 ein verweigernder Limiter ergibt 429 beim Fortsetzen', async () => {
    const code = await savedCode();
    const outcome = (await resumeGame(db, { code: fixture.playCode, saveCode: code }, denied())) as unknown as Outcome;
    expect(outcome.status).toBe(429);
  });
});

describe('Spielstand beim Abschluss löschen', () => {
  it('AK-39 der Abschluss mit saveCode löscht den Stand', async () => {
    const code = await savedCode();
    const answers = [...fixture.answers];
    let outcome = await step(fixture.playCode, answers, code);
    // Obergrenze verhindert eine Endlosschleife, falls nie eine Card kommt.
    for (let turn = 0; outcome.body.kind === 'task' && turn < 60; turn += 1) {
      const task = outcome.body.task as { id: string; options: { id: string }[] };
      answers.push({ taskId: task.id, optionId: first(task.options).id });
      outcome = await step(fixture.playCode, answers, code);
    }
    expect(outcome.body.kind).toBe('card');
    expect(await rowsFor(code)).toHaveLength(0);
    expect((await resume({ code: fixture.playCode, saveCode: code })).status).toBe(404);
  });
});

// Muss als Letztes laufen: Der Löschlauf wirkt global auf alle abgelaufenen Daten.
describe('Löschlauf', () => {
  it('AK-39 der Löschlauf entfernt Stände nach 7 Tagen', async () => {
    const code = await savedCode();
    const result = await runHeroesRetention(db, new Date(Date.now() + 8 * DAY_MS));
    expect(result.savedGames).toBeGreaterThanOrEqual(1);
    expect(await rowsFor(code)).toHaveLength(0);
  });
});
