import { and, eq, isNull } from 'drizzle-orm';
import type { Db } from '../db/client.ts';
import { groups } from '../db/schema.ts';
import { PLAY_CODE } from '../domain/submission.ts';
import { getPlayableQuiz, type PlayableQuiz } from './quizzes.ts';

// Gruppe hinter einem Spiellink (AK-8): offen und zum angegebenen Quiz gehörend. Sonst null.
export async function findOpenGroup(db: Db, quizId: string, playCode: string) {
  if (!PLAY_CODE.test(playCode)) return null;
  const [group] = await db.orm
    .select({ id: groups.id })
    .from(groups)
    .where(and(eq(groups.playCode, playCode), eq(groups.quizId, quizId), isNull(groups.archivedAt)));
  return group ?? null;
}

export async function getPlayableGroup(
  db: Db,
  slug: string,
  playCode: string,
): Promise<{ quiz: PlayableQuiz; groupId: string } | null> {
  const quiz = await getPlayableQuiz(db, slug);
  const group = quiz ? await findOpenGroup(db, quiz.quizId, playCode) : null;
  return quiz && group ? { quiz, groupId: group.id } : null;
}
