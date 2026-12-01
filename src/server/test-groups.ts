import { randomBytes } from 'node:crypto';
import { eq } from 'drizzle-orm';
import type { Db } from '../db/client.ts';
import { groups, quizzes } from '../db/schema.ts';

// Test-Hilfe: Gruppe direkt anlegen, bis die Admin-Oberfläche das kann (T-25).
export async function insertGroup(db: Db, quizSlug: string, playCode: string, archived = false) {
  const [quiz] = await db.orm.select({ id: quizzes.id }).from(quizzes).where(eq(quizzes.slug, quizSlug));
  await db.orm.delete(groups).where(eq(groups.playCode, playCode));
  const [group] = await db.orm
    .insert(groups)
    .values({
      quizId: quiz!.id,
      label: `Test ${playCode}`,
      playCode,
      reportTokenHash: randomBytes(32).toString('hex'),
      archivedAt: archived ? new Date() : null,
    })
    .returning();
  return group!;
}

export async function removeGroup(db: Db, playCode: string): Promise<void> {
  await db.orm.delete(groups).where(eq(groups.playCode, playCode));
}
