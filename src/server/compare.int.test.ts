import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createDb } from '../db/client.ts';
import { quizVersions, quizzes, runs } from '../db/schema.ts';
import { scoreRun, type RunResult } from '../domain/scoring.ts';
import { getComparison } from './compare.ts';
import { loadConfig } from './config.ts';
import { getPlayableQuiz } from './quizzes.ts';
import { insertGroup } from './test-groups.ts';

// AK-9: Vergleich nur mit derselben Version, ohne den eigenen Durchgang; mit Gruppe nur die Gruppe, sonst nur
// Durchgänge ohne Gruppe.
const db = createDb(loadConfig(process.env).databaseUrl);
const SLUG = 'vergleich-test';
const CODE = 'VERGLEICH2';
let v1 = '';
let v2 = '';
let groupId = '';
let template: RunResult;

async function addRuns(versionId: string, percent: number, n: number, group: string | null = null) {
  const rows = Array.from({ length: n }, () => ({
    quizVersionId: versionId,
    groupId: group,
    answers: {},
    result: { ...template, percent },
  }));
  return db.orm.insert(runs).values(rows).returning({ id: runs.id });
}

beforeAll(async () => {
  await db.orm.delete(quizzes).where(eq(quizzes.slug, SLUG));
  const quest = await getPlayableQuiz(db, 'ki-kompetenz-quest');
  template = scoreRun(
    quest!.content,
    Object.fromEntries(quest!.content.questions.map((q) => [q.id, q.answers[0]!.id])),
  );
  const [quiz] = await db.orm.insert(quizzes).values({ slug: SLUG, title: 'Vergleich' }).returning();
  const versions = await db.orm
    .insert(quizVersions)
    .values([1, 2].map((number) => ({ quizId: quiz!.id, number, content: quest!.content })))
    .returning();
  v1 = versions[0]!.id;
  v2 = versions[1]!.id;
  groupId = (await insertGroup(db, SLUG, CODE)).id;
});

afterAll(async () => {
  await db.orm.delete(quizzes).where(eq(quizzes.slug, SLUG));
  await db.close();
});

describe('getComparison', () => {
  it('zählt nur dieselbe Version, ohne eigenen Durchgang, öffentlich ohne Gruppen', async () => {
    await addRuns(v1, 90, 4);
    await addRuns(v2, 10, 10);
    await addRuns(v1, 10, 10, groupId);
    const [own] = await addRuns(v1, 100, 1);
    expect(await getComparison(db, v1, null, own!.id)).toEqual({ count: 4, average: null });
    const [fifth] = await addRuns(v1, 90, 1);
    const shown = await getComparison(db, v1, null, fifth!.id);
    expect(shown.count).toBe(5);
    expect(shown.average?.percent).toBe(90);
  });

  it('vergleicht mit Gruppe nur innerhalb der Gruppe', async () => {
    const [own] = await addRuns(v1, 100, 1, groupId);
    const result = await getComparison(db, v1, groupId, own!.id);
    expect(result.count).toBe(10);
    expect(result.average?.percent).toBe(10);
  });
});
