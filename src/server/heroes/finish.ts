import { and, eq, isNull, sql } from 'drizzle-orm';
import type { Db } from '../../db/client.ts';
import { heroGroups, heroSavedGames, heroTallies, heroTotals } from '../../db/schema.ts';
import type { TallyCell } from '../../domain/heroes/tally.ts';
import { hashCode } from './codes.ts';

export interface FinishContext {
  source: string;
  limiter: { allow(source: string): boolean };
  burst: { record(groupId: string): boolean };
}

// Dieselbe Gruppe unter Sperre erneut prüfen: Zwischen Nachspielen und Abschluss können
// Archivierung oder Linkwechsel liegen. Auch Wiederholungen zählen für die Meldeschwelle.
export async function finish(
  db: { orm: Pick<Db['orm'], 'transaction'> },
  groupId: string,
  code: string,
  cells: TallyCell[],
  context: FinishContext,
  saveCode?: string,
) {
  if (!context.limiter.allow(context.source)) return 429;
  return db.orm.transaction(async (tx) => {
    const [group] = await tx
      .select({ id: heroGroups.id })
      .from(heroGroups)
      .where(and(eq(heroGroups.id, groupId), eq(heroGroups.playCode, code), isNull(heroGroups.closedAt)))
      .for('update');
    if (!group) return 404;
    if (saveCode) await tx.delete(heroSavedGames).where(eq(heroSavedGames.codeHash, hashCode(saveCode)));
    if (cells.length) {
      await tx
        .insert(heroTallies)
        .values(cells.map((cell) => ({ ...cell, groupId, count: 1 })))
        .onConflictDoUpdate({
          target: [heroTallies.groupId, heroTallies.role, heroTallies.dimension, heroTallies.level],
          set: { count: sql`${heroTallies.count} + 1` },
        });
      await tx
        .insert(heroTotals)
        .values({ groupId, firstPlays: 1 })
        .onConflictDoUpdate({ target: heroTotals.groupId, set: { firstPlays: sql`${heroTotals.firstPlays} + 1` } });
    }
    if (context.burst.record(groupId)) {
      await tx.update(heroGroups).set({ releaseBlocked: true }).where(eq(heroGroups.id, groupId));
    }
    return 200;
  });
}
