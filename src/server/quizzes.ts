import { and, desc, eq, isNull } from 'drizzle-orm';
import type { Db } from '../db/client.ts';
import { quizVersions, quizzes } from '../db/schema.ts';
import { PublishableContent, type QuizContent } from '../domain/content.ts';

export interface PlayableQuiz {
  quizId: string;
  title: string;
  versionId: string;
  versionNumber: number;
  content: QuizContent;
}

// Spielbar ist die neueste veröffentlichte Version eines nicht archivierten Quiz (AK-1, AK-14, AK-27).
// Der gespeicherte Inhalt wird beim Lesen erneut geprüft, damit nie ungeprüfte Daten an die Seite gehen.
export async function getPlayableQuiz(db: Db, slug: string): Promise<PlayableQuiz | null> {
  const [row] = await db.orm
    .select({
      quizId: quizzes.id,
      title: quizzes.title,
      versionId: quizVersions.id,
      number: quizVersions.number,
      content: quizVersions.content,
    })
    .from(quizzes)
    .innerJoin(quizVersions, eq(quizVersions.quizId, quizzes.id))
    .where(and(eq(quizzes.slug, slug), isNull(quizzes.archivedAt)))
    .orderBy(desc(quizVersions.number))
    .limit(1);
  if (!row) return null;
  return {
    quizId: row.quizId,
    title: row.title,
    versionId: row.versionId,
    versionNumber: row.number,
    content: PublishableContent.parse(row.content),
  };
}
