import { eq, inArray } from 'drizzle-orm';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { createDb } from '../../db/client.ts';
import { heroContentVersions, heroCustomers, heroGroups } from '../../db/schema.ts';
import { heroCard } from '../../domain/heroes/card.ts';
import { HeroDraft, type HeroContent, type HeroTask, type PublishedContent } from '../../domain/heroes/content.ts';
import type { Answer } from '../../domain/heroes/evidence.ts';
import type { Level } from '../../domain/heroes/ruleset.ts';
import { testContent } from '../../domain/heroes/test-content.ts';
import { loadConfig } from '../config.ts';
import { publishContent } from './content.ts';
import { playStep, playStory } from './play.ts';

// T-14 (AK-3, AK-7, AK-10, AK-32): Der Server rechnet den Ablauf bei jedem Schritt nach. Die Antwort enthält nur
// Anzeigetexte, nie Rolle, Phase, Dimension, Stufe oder redaktionelle IDs; am Ende dieselbe Card wie heroCard.
const db = createDb(loadConfig(process.env).databaseUrl);
const OPEN = 'OFFEN23456';
const CLOSED = 'ZU23456723';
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
const Feedback = z.strictObject({ better: z.string(), reason: z.string() });
const TaskBody = z.strictObject({
  kind: z.literal('task'),
  mission: z.strictObject({ title: z.string(), intro: z.string() }),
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
async function playThrough(rule: (task: HeroTask) => Level) {
  const answers: Answer[] = [];
  const bodies: z.infer<typeof Body>[] = [];
  for (let i = 0; i <= content.ruleset.max; i++) {
    const outcome = await playStep(db, request(answers));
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
  await db.orm.insert(heroGroups).values([
    { customerId, contentVersionId: published.id, label: 'Offen', playCode: OPEN },
    { customerId, contentVersionId: published.id, label: 'Geschlossen', playCode: CLOSED, closedAt: new Date() },
  ]);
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
      expect(body.feedback).toEqual(previous?.dimension === 'competence' ? previous.feedback : undefined);
    });
    // Optionen ohne Stufe, in der Reihenfolge des Inhaltsstands.
    const first = bodies[0]!;
    if (first.kind !== 'task') throw new Error('erste Antwort ist keine Aufgabe');
    expect(first.task.options).toEqual(findTask(first.task.id).options.map(({ id, text }) => ({ id, text })));
  });

  it('gibt die redaktionellen IDs best und coding-comp-1 nie heraus', async () => {
    const { bodies } = await playThrough(() => 3);
    const text = JSON.stringify(bodies);
    expect(text).not.toContain('"best"');
    expect(text).not.toContain('coding-comp-1');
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
