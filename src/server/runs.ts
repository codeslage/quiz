import { and, eq, isNull } from 'drizzle-orm';
import type { Db } from '../db/client.ts';
import { quizVersions, quizzes, runs } from '../db/schema.ts';
import { PublishableContent } from '../domain/content.ts';
import { scoreRun, type RunResult } from '../domain/scoring.ts';
import { Submission } from '../domain/submission.ts';
import type { Comparison } from '../domain/aggregate.ts';
import { getComparison } from './compare.ts';
import { findOpenGroup } from './groups.ts';
import { log } from './log.ts';

export type SubmitOutcome =
  { status: 201; body: { result: RunResult; comparison: Comparison } } | { status: 400 | 404; body: { error: string } };

function reject(status: 400 | 404, reason: string, error: string): SubmitOutcome {
  // Jede Ablehnung wird protokolliert: nur Grund und Status, ohne IP, Inhalte oder Codes (Plan 01, Endpunkte).
  log.info('run rejected', { reason, status });
  return { status, body: { error } };
}

// Prüft eine Einsendung, rechnet das Ergebnis auf dem Server und speichert den Durchgang (AK-5, AK-21).
// Angenommen wird jede veröffentlichte Version eines nicht archivierten Quiz, auch eine ältere (AK-16).
export async function submitRun(db: Db, input: unknown): Promise<SubmitOutcome> {
  const parsed = Submission.safeParse(input);
  if (!parsed.success) return reject(400, 'invalid submission', 'Ungültige Einsendung.');
  const { versionId, answers, playCode } = parsed.data;
  const [version] = await db.orm
    .select({ content: quizVersions.content, quizId: quizVersions.quizId })
    .from(quizVersions)
    .innerJoin(quizzes, eq(quizzes.id, quizVersions.quizId))
    .where(and(eq(quizVersions.id, versionId), isNull(quizzes.archivedAt)));
  if (!version) return reject(404, 'unknown version', 'Dieses Quiz gibt es nicht oder es ist nicht verfügbar.');
  const content = PublishableContent.parse(version.content);
  const questionIds = content.questions.map((q) => q.id);
  const complete =
    Object.keys(answers).length === questionIds.length &&
    content.questions.every((q) => q.answers.some((a) => a.id === answers[q.id]));
  if (!complete) return reject(400, 'incomplete answers', 'Ungültige Einsendung.');
  const group = playCode ? await findOpenGroup(db, version.quizId, playCode) : null;
  if (playCode && !group) return reject(404, 'unknown group', 'Dieser Gruppen-Link gilt nicht oder nicht mehr.');
  const groupId = group?.id ?? null;
  const result = scoreRun(content, answers);
  const [run] = await db.orm
    .insert(runs)
    .values({ quizVersionId: versionId, groupId, answers, result })
    .returning({ id: runs.id });
  const comparison = await getComparison(db, versionId, groupId, run!.id);
  return { status: 201, body: { result, comparison } };
}
