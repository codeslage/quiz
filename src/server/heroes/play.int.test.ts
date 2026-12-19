import { eq, inArray } from 'drizzle-orm';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { createDb } from '../../db/client.ts';
import { heroContentVersions, heroCustomers, heroGroups, heroTallies, heroTotals } from '../../db/schema.ts';
import { heroCard } from '../../domain/heroes/card.ts';
import { HeroDraft, type HeroContent, type HeroTask, type PublishedContent } from '../../domain/heroes/content.ts';
import type { Answer } from '../../domain/heroes/evidence.ts';
import type { Level } from '../../domain/heroes/ruleset.ts';
import { testContent } from '../../domain/heroes/test-content.ts';
import { loadConfig } from '../config.ts';
import { publishContent } from './content.ts';
import { createRateLimiter } from '../rate-limit.ts';
import { createBurstCounter } from './burst.ts';
import { playStep as step, playStory } from './play.ts';

// T-14 (AK-3, AK-7, AK-10, AK-32): Der Server rechnet den Ablauf bei jedem Schritt nach. Die Antwort enthält nur
// Anzeigetexte, nie Rolle, Phase, Dimension, Stufe oder redaktionelle IDs; am Ende dieselbe Card wie heroCard.
const db = createDb(loadConfig(process.env).databaseUrl);
const OPEN = 'OFFEN23456';
const CLOSED = 'ZU23456723';
let groupId = '';
function limits(limit = 100, burstLimit = 50) {
  return {
    source: '192.0.2.1',
    limiter: createRateLimiter({ limit, windowMs: 3600000 }),
    burst: createBurstCounter({ limit: burstLimit, windowMs: 60000, now: Date.now }),
  };
}
const playStep = (connection: typeof db, input: unknown) => step(connection, input, limits());
let customerId = '';
let content: PublishedContent;
let versionNumber = 0;

// Redaktionelle IDs, die Rolle (`coding-comp-1`) und Bewertung (`best`) verraten; Texte neutral, damit nur die IDs
// sie tragen könnten.
function draft(): HeroContent {
  const base: HeroContent = testContent();
  delete base.ruleset;
  const tasks = base.tasks.map((t) =>
    t.id === 'd-coding-competence'
      ? {
          ...t,
          id: 'coding-comp-1',
          text: 'Praxisfall',
          options: t.options.map((o) => ({ ...o, id: o.level === 3 ? 'best' : `antwort-${o.level}`, text: 'Wahl' })),
        }
      : t,
  );
  return { ...base, tasks };
}

// Striktes Ausgabeschema: Zusatzfelder wie role, phase, dimension oder level lassen den Test scheitern.
const Feedback = z.strictObject({ verdict: z.enum(['best', 'good', 'other']), better: z.string(), reason: z.string() });
const TaskBody = z.strictObject({
  kind: z.literal('task'),
  mission: z.strictObject({ number: z.int().min(1).max(3), title: z.string(), intro: z.string() }),
  task: z.strictObject({
    id: z.uuid(),
    text: z.string(),
    options: z.array(z.strictObject({ id: z.uuid(), text: z.string() })),
  }),
  feedback: Feedback.optional(),
});
const CardBody = z.strictObject({ kind: z.literal('card'), card: z.unknown(), feedback: Feedback.optional() });
const Body = z.discriminatedUnion('kind', [TaskBody, CardBody]);

const findTask = (id: string) => content.tasks.find((t) => t.id === id)!;
const choose = (task: HeroTask, level: Level): Answer => ({
  taskId: task.id,
  optionId: task.options.find((o) => o.level === level)!.id,
});
// Profil wie P1: stark in Coding, sonst überall 0.
const codingHero = (task: HeroTask): Level => (task.role === 'coding' ? 3 : 0);
const request = (answers: Answer[], extra: Record<string, unknown> = {}) => ({
  code: OPEN,
  rotation: 3,
  firstPlay: true,
  answers,
  ...extra,
});

// Spielt über den Server bis zur Card und hält jede Antwort des Servers fest.
async function playThrough(rule: (task: HeroTask) => Level, context = limits()) {
  const answers: Answer[] = [];
  const bodies: z.infer<typeof Body>[] = [];
  for (let i = 0; i <= content.ruleset.max; i++) {
    const outcome = await step(db, request(answers), context);
    expect(outcome.status).toBe(200);
    const body = Body.parse(outcome.body);
    bodies.push(body);
    if (body.kind === 'card') return { answers, bodies };
    answers.push(choose(findTask(body.task.id), rule(findTask(body.task.id))));
  }
  throw new Error('Spiel endet nicht');
}

beforeAll(async () => {
  const [customer] = await db.orm
    .insert(heroCustomers)
    .values({ label: 'Test Spielen', engagementEndsOn: '2099-12-31' })
    .returning({ id: heroCustomers.id });
  customerId = customer!.id;
  const published = await publishContent(db.orm, customerId, draft());
  if (!published.ok) throw new Error('Testinhalt nicht veröffentlichbar');
  versionNumber = published.number;
  const [row] = await db.orm
    .select({ content: heroContentVersions.content })
    .from(heroContentVersions)
    .where(eq(heroContentVersions.id, published.id));
  const parsed = HeroDraft.parse(row!.content);
  content = { ...parsed, ruleset: parsed.ruleset! };
  const [open] = await db.orm
    .insert(heroGroups)
    .values([
      { customerId, contentVersionId: published.id, label: 'Offen', playCode: OPEN },
      { customerId, contentVersionId: published.id, label: 'Geschlossen', playCode: CLOSED, closedAt: new Date() },
    ])
    .returning({ id: heroGroups.id });
  groupId = open!.id;
});

afterEach(() => vi.restoreAllMocks());

afterAll(async () => {
  await db.orm.delete(heroGroups).where(inArray(heroGroups.playCode, [OPEN, CLOSED]));
  await db.orm.delete(heroContentVersions).where(eq(heroContentVersions.customerId, customerId));
  await db.orm.delete(heroCustomers).where(eq(heroCustomers.id, customerId));
  await db.close();
});

describe('playStep: Ablauf', () => {
  it('liefert nur Anzeigetexte, Rückmeldung nach Praxisfällen und am Ende dieselbe Card wie heroCard', async () => {
    const { answers, bodies } = await playThrough(codingHero);
    expect(bodies.at(-1)).toMatchObject({ kind: 'card', card: heroCard(content, answers, String(versionNumber)) });
    // Rückmeldung genau nach Kompetenzaufgaben, mit deren Text (AK-8).
    bodies.forEach((body, i) => {
      const previous = i === 0 ? undefined : findTask(answers[i - 1]!.taskId);
      expect(body.feedback).toEqual(
        previous?.dimension === 'competence'
          ? { ...previous.feedback, verdict: codingHero(previous) === 3 ? 'best' : 'other' }
          : undefined,
      );
    });
    // Optionen ohne Stufe, in der Reihenfolge des Inhaltsstands.
    const first = bodies[0]!;
    if (first.kind !== 'task') throw new Error('erste Antwort ist keine Aufgabe');
    expect(first.task.options).toEqual(findTask(first.task.id).options.map(({ id, text }) => ({ id, text })));
  });

  it('gibt die redaktionellen IDs best und coding-comp-1 nie heraus', async () => {
    const { bodies } = await playThrough(() => 3);
    // Nur das Urteil darf „best“ heißen, niemals eine redaktionelle ID (AK-7, AK-8).
    const text = JSON.stringify(bodies);
    const verdicts = bodies.filter((body) => body.feedback?.verdict === 'best');
    expect(text.match(/"best"/g)).toHaveLength(verdicts.length);
    expect(text).not.toContain('coding-comp-1');
  });

  it('AK-8: nennt nur das Urteil zur zuletzt gewählten Option, auch bei aufeinanderfolgenden Praxisfällen', async () => {
    const levels = [0, 1, 2, 3] as const;
    const verdicts = ['other', 'other', 'good', 'best'];
    let index = 0;
    const { answers, bodies } = await playThrough((task) =>
      task.dimension === 'competence' ? levels[index++ % levels.length]! : 0,
    );
    expect(index).toBeGreaterThanOrEqual(levels.length);
    expect(bodies[0]!.feedback).toBeUndefined();
    answers.forEach(({ taskId, optionId }, i) => {
      const task = findTask(taskId);
      const level = task.options.find((option) => option.id === optionId)!.level;
      const expected = task.dimension === 'competence' ? { ...task.feedback, verdict: verdicts[level] } : undefined;
      expect(bodies[i + 1]!.feedback).toEqual(expected);
    });
  });

  it('protokolliert erfolgreiche Schritte nicht', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await playThrough(codingHero);
    expect(log).not.toHaveBeenCalled();
    expect(error).not.toHaveBeenCalled();
  });
});

const lines: string[] = [];
function captureLog() {
  lines.length = 0;
  vi.spyOn(console, 'log').mockImplementation((...args: unknown[]) => void lines.push(args.join(' ')));
}

// Die ersten gültigen Antworten (überall Stufe 0), Ausgangspunkt für manipulierte Anfragen.
async function validPrefix(length: number) {
  const answers: Answer[] = [];
  while (answers.length < length) {
    const body = TaskBody.parse((await playStep(db, request(answers))).body);
    answers.push(choose(findTask(body.task.id), 0));
  }
  return answers;
}

describe('playStep: Ablehnungen (AK-32)', () => {
  it('lehnt Zusatzfelder ab, oben wie in einer Antwort', async () => {
    captureLog();
    const [first] = await validPrefix(1);
    expect((await playStep(db, request([first!], { role: 'coding' }))).status).toBe(400);
    expect((await playStep(db, request([{ ...first!, level: 3 } as Answer]))).status).toBe(400);
  });

  it('lehnt Antworten in falscher Reihenfolge ab', async () => {
    captureLog();
    const [a, b] = await validPrefix(2);
    expect(await playStep(db, request([b!, a!]))).toEqual({ status: 400, body: { error: 'Ungültige Anfrage.' } });
  });

  it('lehnt eine Option ab, die zu einer anderen Aufgabe gehört', async () => {
    captureLog();
    const [a, b] = await validPrefix(2);
    expect((await playStep(db, request([a!, { taskId: b!.taskId, optionId: a!.optionId }]))).status).toBe(400);
  });

  it('lehnt eine Antwort nach dem Ende ab', async () => {
    captureLog();
    const { answers } = await playThrough(codingHero);
    const extra = content.tasks.find((t) => !answers.some((a) => a.taskId === t.id))!;
    expect((await playStep(db, request([...answers, choose(extra, 0)]))).status).toBe(400);
  });

  it('antwortet auf unbekannte und geschlossene Codes mit 404', async () => {
    captureLog();
    for (const code of ['UNBEKANNT2', CLOSED]) {
      expect(await playStep(db, request([], { code }))).toEqual({
        status: 404,
        body: { error: 'Diesen Spiel-Link gibt es nicht oder nicht mehr.' },
      });
    }
  });

  it('protokolliert Ablehnungen nur mit Grund und Art des Wegs, ohne Code und Antworten', async () => {
    captureLog();
    const [a, b] = await validPrefix(2);
    await playStep(db, request([b!, a!]));
    await playStep(db, request([], { code: CLOSED }));
    await playStep(db, { code: OPEN });
    expect(lines.map((line) => JSON.parse(line) as unknown)).toEqual([
      { level: 'info', msg: 'heroes request rejected', route: 'step', reason: 'unexpected task', status: 400 },
      { level: 'info', msg: 'heroes request rejected', route: 'step', reason: 'unknown group', status: 404 },
      { level: 'info', msg: 'heroes request rejected', route: 'step', reason: 'invalid request', status: 400 },
    ]);
    const text = lines.join('\n');
    for (const secret of [OPEN, CLOSED, a!.taskId, a!.optionId]) expect(text).not.toContain(secret);
  });
});

// T-15 (AK-1): Die Startseite zeigt die Story nur für offene Gruppen; alles andere ergibt dieselbe 404.
describe('playStory', () => {
  it('liefert die Story einer offenen Gruppe', async () => {
    expect(await playStory(db, OPEN)).toEqual(content.story);
  });

  it.each(['UNBEKANNT2', CLOSED, 'offen23456', 'ZU KURZ'])('liefert für %s nichts', async (code) => {
    expect(await playStory(db, code)).toBeUndefined();
  });
});

// Auch neue hero_-Tabellen einbeziehen. Der veröffentlichte Inhalt enthält selbst alle Options-IDs,
// deshalb vergleichen wir den gesamten Bestand vor und nach dem Spiel.
async function snapshot() {
  const tables = await db.sql<{ table_name: string }[]>`select table_name from information_schema.tables
    where table_schema = current_schema() and starts_with(table_name, 'hero_') order by table_name`;
  const rows: Record<string, string[]> = {};
  for (const { table_name } of tables) {
    if (table_name === 'hero_tallies' || table_name === 'hero_totals') continue;
    const data = await db.sql<
      { row: string }[]
    >`select to_jsonb(t)::text as row from ${db.sql(table_name)} t order by 1`;
    rows[table_name] = data.map((r) => r.row);
  }
  return rows;
}

describe('Abschluss (AK-24, AK-33)', () => {
  beforeEach(async () => {
    await db.orm.delete(heroTallies).where(eq(heroTallies.groupId, groupId));
    await db.orm.delete(heroTotals).where(eq(heroTotals.groupId, groupId));
    await db.orm.update(heroGroups).set({ releaseBlocked: false }).where(eq(heroGroups.id, groupId));
  });
  const cells = () => db.orm.select().from(heroTallies).where(eq(heroTallies.groupId, groupId));
  const totals = () => db.orm.select().from(heroTotals).where(eq(heroTotals.groupId, groupId));
  const blocked = async () =>
    (await db.orm.select().from(heroGroups).where(eq(heroGroups.id, groupId)))[0]!.releaseBlocked;

  it('speichert nur 24 Discovery-Zellen und die Gesamtzahl, ohne Log', async () => {
    captureLog();
    const before = await snapshot();
    let i = 0;
    const { answers } = await playThrough(() => ([3, 1, 0, 2, 2, 0, 3] as const)[i++ % 7]!);
    expect(await snapshot()).toEqual(before);
    expect(await totals()).toEqual([{ groupId, firstPlays: 1 }]);
    const counts = await cells();
    expect(counts).toHaveLength(24);
    for (const answer of answers.slice(0, 24)) {
      const task = findTask(answer.taskId);
      const level = task.options.find((o) => o.id === answer.optionId)!.level;
      expect(counts).toContainEqual({ groupId, role: task.role, dimension: task.dimension, level, count: 1 });
    }
    expect(lines).toEqual([]);
  });

  it('zählt vier Erstspiele und bezieht sechs Wiederholungen nur in die Meldeschwelle ein', async () => {
    const context = limits(100, 10);
    const { answers } = await playThrough(codingHero, context);
    const finish = (firstPlay: boolean) => step(db, request(answers, { firstPlay }), context);
    const outcomes = await Promise.all(Array.from({ length: 8 }, (_, i) => finish(i < 3)));
    expect(outcomes.every((o) => o.status === 200)).toBe(true);
    expect(await blocked()).toBe(false);
    expect((await finish(false)).status).toBe(200);
    expect(await blocked()).toBe(true);
    expect(await totals()).toEqual([{ groupId, firstPlays: 4 }]);
    expect((await cells()).map((c) => c.count)).toEqual(Array(24).fill(4));
  });

  it('begrenzt nur Abschlüsse je IP, einschließlich Wiederholungen', async () => {
    captureLog();
    const { answers } = await playThrough(codingHero);
    const context = limits(1);
    expect((await step(db, request([]), context)).status).toBe(200);
    expect((await step(db, request(answers, { firstPlay: false }), context)).status).toBe(200);
    expect((await step(db, request(answers), context)).status).toBe(429);
    expect((await step(db, request(answers), { ...context, source: '192.0.2.2' })).status).toBe(200);
    expect(await totals()).toEqual([{ groupId, firstPlays: 2 }]);
  });
});
