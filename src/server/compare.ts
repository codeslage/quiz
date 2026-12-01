import { and, eq, isNull, ne } from 'drizzle-orm';
import type { Db } from '../db/client.ts';
import { runs } from '../db/schema.ts';
import { compare, type Comparison } from '../domain/aggregate.ts';
import type { RunResult } from '../domain/scoring.ts';

// Vergleichsmenge für die Ergebnisseite (AK-9): dieselbe Version, ohne den eigenen Durchgang; mit Gruppe nur die
// Gruppe, sonst nur Durchgänge ohne Gruppe.
export async function getComparison(
  db: Db,
  versionId: string,
  groupId: string | null,
  ownRunId: string,
): Promise<Comparison> {
  const rows = await db.orm
    .select({ result: runs.result })
    .from(runs)
    .where(
      and(
        eq(runs.quizVersionId, versionId),
        groupId ? eq(runs.groupId, groupId) : isNull(runs.groupId),
        ne(runs.id, ownRunId),
      ),
    );
  return compare(rows.map((r) => r.result as RunResult));
}
