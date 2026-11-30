import { eq } from 'drizzle-orm';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { createDb } from '../db/client.ts';
import { groups, runs } from '../db/schema.ts';
import { loadConfig } from './config.ts';
import { getPlayableGroup } from './groups.ts';
import { getPlayableQuiz } from './quizzes.ts';
import { submitRun } from './runs.ts';
import { insertGroup } from './test-groups.ts';

// AK-8: Durchgänge über einen Gruppen-Spiellink zählen zur Gruppe; unbekannte Codes werden abgelehnt.
const db = createDb(loadConfig(process.env).databaseUrl);
const OPEN = 'GRUPPE2OFF';
const CLOSED = 'GRUPPE2ZU7';
let versionId = '';
let answers: Record<string, string> = {};

beforeAll(async () => {
  await insertGroup(db, 'ki-kompetenz-quest', OPEN);
  await insertGroup(db, 'ki-kompetenz-quest', CLOSED, true);
  const quest = await getPlayableQuiz(db, 'ki-kompetenz-quest');
  versionId = quest!.versionId;
  answers = Object.fromEntries(quest!.content.questions.map((q) => [q.id, q.answers[0]!.id]));
});

afterEach(() => vi.restoreAllMocks());
afterAll(async () => {
  for (const code of [OPEN, CLOSED]) await db.orm.delete(groups).where(eq(groups.playCode, code));
  await db.close();
});

describe('Gruppen-Spiellinks', () => {
  it('findet eine offene Gruppe zum passenden Quiz', async () => {
    expect((await getPlayableGroup(db, 'ki-kompetenz-quest', OPEN))?.quiz.title).toBe('KI-Kompetenz-Quest');
  });

  it('findet keine unbekannte, archivierte oder fremde Gruppe', async () => {
    expect(await getPlayableGroup(db, 'ki-kompetenz-quest', 'UNBEKANNT2')).toBeNull();
    expect(await getPlayableGroup(db, 'ki-kompetenz-quest', CLOSED)).toBeNull();
    expect(await getPlayableGroup(db, 'anderes-quiz', OPEN)).toBeNull();
  });

  it('ordnet einen Durchgang mit Spiel-Code der Gruppe zu', async () => {
    const outcome = await submitRun(db, { versionId, answers, playCode: OPEN });
    expect(outcome.status).toBe(201);
    const [group] = await db.orm.select().from(groups).where(eq(groups.playCode, OPEN));
    const saved = await db.orm.select().from(runs).where(eq(runs.groupId, group!.id));
    expect(saved).toHaveLength(1);
  });

  it('lehnt unbekannte und archivierte Codes ab, protokolliert ohne Code', async () => {
    const lines: string[] = [];
    vi.spyOn(console, 'log').mockImplementation((...args: unknown[]) => void lines.push(args.join(' ')));
    expect((await submitRun(db, { versionId, answers, playCode: 'UNBEKANNT2' })).status).toBe(404);
    expect((await submitRun(db, { versionId, answers, playCode: CLOSED })).status).toBe(404);
    expect(lines.filter((l) => l.includes('"reason":"unknown group"'))).toHaveLength(2);
    expect(lines.join('\n')).not.toMatch(/UNBEKANNT2|GRUPPE2ZU7/);
  });

  it('lehnt Codes im falschen Format ab', async () => {
    expect((await submitRun(db, { versionId, answers, playCode: 'abc' })).status).toBe(400);
  });
});
