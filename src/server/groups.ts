import { and, eq, isNull } from 'drizzle-orm';
import type { Db } from '../db/client.ts';
import { groups, quizzes } from '../db/schema.ts';
import { PLAY_CODE } from '../domain/submission.ts';
import { getPlayableQuiz, type PlayableQuiz } from './quizzes.ts';

// Gruppe hinter einem Spiellink (AK-8): offen, zum Quiz des Links gehörend, Quiz spielbar. Sonst null.
export async function findOpenGroup(db: Db, quizId: string | null, playCode: string) {
  if (!PLAY_CODE.test(playCode)) return null;
  const [group] = await db.orm
    .select({ id: groups.id, quizId: groups.quizId })
    .from(groups)
    .where(and(eq(groups.playCode, playCode), isNull(groups.archivedAt)));
  if (!group || (quizId && group.quizId !== quizId)) return null;
  return group;
}

export async function getPlayableGroup(
  db: Db,
  slug: string,
  playCode: string,
): Promise<{ quiz: PlayableQuiz; groupId: string } | null> {
  const quiz = await getPlayableQuiz(db, slug);
  if (!quiz) return null;
  const [owner] = await db.orm.select({ id: quizzes.id }).from(quizzes).where(eq(quizzes.slug, slug));
  const group = await findOpenGroup(db, owner?.id ?? null, playCode);
  return group ? { quiz, groupId: group.id } : null;
}
