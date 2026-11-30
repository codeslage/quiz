import { count, eq } from 'drizzle-orm';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { createDb } from '../db/client.ts';
import { quizVersions, quizzes, runs } from '../db/schema.ts';
import { scoreRun } from '../domain/scoring.ts';
import { loadConfig } from './config.ts';
import { getPlayableQuiz } from './quizzes.ts';
import { submitRun } from './runs.ts';

// AK-5 (abgeschlossene Durchgänge gespeichert), AK-16 (ältere Versionen), AK-21 (Ungültiges abgelehnt), AK-27.
const db = createDb(loadConfig(process.env).databaseUrl);
const OLD = 'mit-alter-version';
let questId = '';
let best: Record<string, string> = {};

// Protokollzeilen eines Aufrufs mitlesen (XVI: jede Ablehnung wird protokolliert).
function captureLog(): string[] {
  const lines: string[] = [];
  vi.spyOn(console, 'log').mockImplementation((...args: unknown[]) => void lines.push(args.join(' ')));
  return lines;
}

afterEach(() => vi.restoreAllMocks());

const runCount = async () => (await db.orm.select({ n: count() }).from(runs))[0]?.n ?? 0;

beforeAll(async () => {
  await db.orm.delete(quizzes).where(eq(quizzes.slug, OLD));
  const quest = await getPlayableQuiz(db, 'ki-kompetenz-quest');
  questId = quest!.versionId;
  best = Object.fromEntries(
    quest!.content.questions.map((q) => [q.id, q.answers.reduce((a, b) => (b.points > a.points ? b : a)).id]),
  );
});

afterAll(async () => {
  await db.orm.delete(quizzes).where(eq(quizzes.slug, OLD));
  await db.orm.update(quizzes).set({ archivedAt: null }).where(eq(quizzes.slug, 'ki-kompetenz-quest'));
  await db.close();
});

describe('submitRun: Speichern und Prüfen', () => {
  it('speichert einen gültigen Durchgang mit dem auf dem Server berechneten Ergebnis', async () => {
    const before = await runCount();
    const outcome = await submitRun(db, { versionId: questId, answers: best });
    expect(outcome.status).toBe(201);
    expect(await runCount()).toBe(before + 1);
    const [saved] = await db.orm.select().from(runs).orderBy(runs.createdAt).limit(1).offset(before);
    const quest = await getPlayableQuiz(db, 'ki-kompetenz-quest');
    expect(saved?.quizVersionId).toBe(questId);
    expect(saved?.groupId).toBeNull();
    expect(saved?.answers).toEqual(best);
    expect(saved?.result).toEqual(scoreRun(quest!.content, best));
    // Seit T-17 enthält die Antwort zusätzlich den Vergleich mit dem Durchschnitt (AK-9).
    expect(outcome.body).toEqual({
      result: saved?.result,
      comparison: expect.objectContaining({ count: expect.any(Number) }),
    });
  });

  it.each([
    ['kein Objekt', 'kaputt'],
    [
      'zusätzliches Ergebnis',
      { versionId: '00000000-0000-4000-8000-000000000000', answers: {}, result: { percent: 100 } },
    ],
    ['fehlende Antwort', 'fehlt'],
    ['fremde Antwort', 'fremd'],
  ])('lehnt ab und speichert nichts: %s', async (_, input) => {
    const before = await runCount();
    const body =
      input === 'fehlt'
        ? { versionId: questId, answers: { ...best, q15: undefined } }
        : input === 'fremd'
          ? { versionId: questId, answers: { ...best, q15: 'q01-1' } }
          : input;
    const lines = captureLog();
    const outcome = await submitRun(db, JSON.parse(JSON.stringify(body)));
    expect(outcome.status).toBe(400);
    expect(await runCount()).toBe(before);
    expect(lines.some((l) => l.includes('"msg":"run rejected"') && l.includes('"status":400'))).toBe(true);
  });
});

describe('submitRun: Version und Quiz', () => {
  it('antwortet 404 für unbekannte Versionen und archivierte Quizze und protokolliert es', async () => {
    const lines = captureLog();
    expect((await submitRun(db, { versionId: '00000000-0000-4000-8000-000000000000', answers: best })).status).toBe(
      404,
    );
    await db.orm.update(quizzes).set({ archivedAt: new Date() }).where(eq(quizzes.slug, 'ki-kompetenz-quest'));
    expect((await submitRun(db, { versionId: questId, answers: best })).status).toBe(404);
    expect(lines.filter((l) => l.includes('"reason":"unknown version"') && l.includes('"status":404'))).toHaveLength(2);
    await db.orm.update(quizzes).set({ archivedAt: null }).where(eq(quizzes.slug, 'ki-kompetenz-quest'));
  });

  it('nimmt auch eine ältere Version an, wenn inzwischen eine neuere veröffentlicht ist', async () => {
    const quest = await getPlayableQuiz(db, 'ki-kompetenz-quest');
    const [quiz] = await db.orm.insert(quizzes).values({ slug: OLD, title: 'Alt' }).returning();
    const [v1] = await db.orm
      .insert(quizVersions)
      .values({ quizId: quiz!.id, number: 1, content: quest!.content })
      .returning();
    await db.orm.insert(quizVersions).values({ quizId: quiz!.id, number: 2, content: quest!.content });
    expect((await submitRun(db, { versionId: v1!.id, answers: best })).status).toBe(201);
  });
});
