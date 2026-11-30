import { eq } from 'drizzle-orm';
import { afterAll, describe, expect, it } from 'vitest';
import { createDb } from '../db/client.ts';
import { quizzes } from '../db/schema.ts';
import { loadConfig } from './config.ts';
import { getPlayableQuiz } from './quizzes.ts';

// AK-1, AK-14, AK-27: spielbar ist nur die neueste veröffentlichte Version eines nicht archivierten Quiz.
const db = createDb(loadConfig(process.env).databaseUrl);

afterAll(async () => {
  await db.orm.delete(quizzes).where(eq(quizzes.slug, 'nur-entwurf'));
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
