import { eq, inArray } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createDb } from '../db/client.ts';
import { quizVersions, quizzes } from '../db/schema.ts';
import { loadConfig } from './config.ts';
import { getPlayableQuiz } from './quizzes.ts';

// AK-1, AK-14, AK-27: spielbar ist nur die neueste veröffentlichte Version eines nicht archivierten Quiz.
const db = createDb(loadConfig(process.env).databaseUrl);
const TEST_SLUGS = ['nur-entwurf', 'zwei-versionen'];

// Reste eines abgebrochenen Laufs zuerst entfernen, damit der eindeutige Slug nicht stört.
beforeAll(() => db.orm.delete(quizzes).where(inArray(quizzes.slug, TEST_SLUGS)));

afterAll(async () => {
  await db.orm.delete(quizzes).where(inArray(quizzes.slug, TEST_SLUGS));
  await db.orm.update(quizzes).set({ archivedAt: null }).where(eq(quizzes.slug, 'ki-kompetenz-quest'));
  await db.close();
});

describe('getPlayableQuiz', () => {
  it('liefert die veröffentlichte Quest', async () => {
    const playable = await getPlayableQuiz(db, 'ki-kompetenz-quest');
    expect(playable?.title).toBe('KI-Kompetenz-Quest');
    expect(playable?.versionNumber).toBe(1);
    expect(playable?.content.questions).toHaveLength(15);
  });

  it('liefert bei mehreren Versionen die neueste', async () => {
    const quest = await getPlayableQuiz(db, 'ki-kompetenz-quest');
    const [quiz] = await db.orm.insert(quizzes).values({ slug: 'zwei-versionen', title: 'Zwei' }).returning();
    const second = { ...quest!.content, intro: 'Version 2' };
    await db.orm.insert(quizVersions).values([
      { quizId: quiz!.id, number: 2, content: second },
      { quizId: quiz!.id, number: 1, content: quest!.content },
    ]);
    const playable = await getPlayableQuiz(db, 'zwei-versionen');
    expect(playable?.versionNumber).toBe(2);
    expect(playable?.content.intro).toBe('Version 2');
  });

  it('liefert nichts für unbekannte Quizze', async () => {
    expect(await getPlayableQuiz(db, 'gibt-es-nicht')).toBeNull();
  });

  it('liefert nichts für Quizze, die nur einen Entwurf haben', async () => {
    await db.orm.insert(quizzes).values({ slug: 'nur-entwurf', title: 'Entwurf' });
    expect(await getPlayableQuiz(db, 'nur-entwurf')).toBeNull();
  });

  it('liefert nichts für archivierte Quizze', async () => {
    await db.orm.update(quizzes).set({ archivedAt: new Date() }).where(eq(quizzes.slug, 'ki-kompetenz-quest'));
    expect(await getPlayableQuiz(db, 'ki-kompetenz-quest')).toBeNull();
  });
});
