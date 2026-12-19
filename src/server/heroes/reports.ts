import { createHash, randomBytes } from 'node:crypto';
import { and, eq, isNotNull } from 'drizzle-orm';
import { z } from 'zod';
import type { Db } from '../../db/client.ts';
import { heroGroups, heroReports } from '../../db/schema.ts';
import { minimumFirstPlays } from '../../domain/heroes/report.ts';
import { dimensions, roles } from '../../domain/heroes/ruleset.ts';
import { log } from '../log.ts';

const Action = z.strictObject({ intent: z.enum(['review', 'release']) });
const Token = z.string().regex(/^[A-Za-z0-9_-]{43}$/);
const hash = (token: string) => createHash('sha256').update(token).digest('hex');
const Row = z.strictObject({
  role: z.enum(roles),
  dimension: z.enum(dimensions),
  shares: z.array(z.int().min(0).max(100).nullable()).length(4),
});
const Content = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('too-few') }),
  z.strictObject({
    kind: z.literal('report'),
    firstPlays: z.int().min(minimumFirstPlays),
    rows: z.array(Row).length(roles.length * dimensions.length),
  }),
]);

function reject(status: 400 | 404 | 409, message: string) {
  log.info('heroes request rejected', { route: 'report admin', status, reason: message });
  return { ok: false, status, message } as const;
}

async function readReport(db: Pick<Db['orm'], 'select'>, groupId: string, lock: boolean) {
  const { label, customerId, releaseBlocked, closedAt, id } = heroGroups;
  const { content, reviewedAt, releasedAt } = heroReports;
  const query = db
    .select({ label, customerId, releaseBlocked, content, reviewedAt, releasedAt })
    .from(heroGroups)
    .innerJoin(heroReports, eq(id, heroReports.groupId))
    .where(and(eq(id, groupId), isNotNull(closedAt)));
  const [row] = await (lock ? query.for('update') : query);
  if (!row) return undefined;
  return {
    label: row.label,
    customerId: row.customerId,
    content: Content.parse(row.content),
    blocked: row.releaseBlocked && !row.reviewedAt,
    released: !!row.releasedAt,
  };
}

export async function teamReport(db: Db, groupId: string) {
  if (!z.uuid().safeParse(groupId).success) return undefined;
  return readReport(db.orm, groupId, false);
}

export async function changeReport(db: Db, groupId: string, input: unknown) {
  const missing = () => reject(404, 'Bericht nicht gefunden.');
  if (!z.uuid().safeParse(groupId).success) return missing();
  const action = Action.safeParse(input);
  if (!action.success) return reject(400, 'Ungültige Aktion.');
  return db.orm.transaction(async (tx) => {
    // Prüfung und Änderung unter derselben Sperre. Nur Metadaten ändern, nie den Abschlussbericht.
    const report = await readReport(tx, groupId, true);
    if (!report) return missing();
    const target = eq(heroReports.groupId, groupId);
    if (action.data.intent === 'review') {
      if (!report.blocked) return reject(409, 'Keine Prüfung offen.');
      await tx.update(heroReports).set({ reviewedAt: new Date() }).where(target);
      return { ok: true, token: undefined } as const;
    }
    if (report.blocked || report.content.kind === 'too-few') return reject(409, 'Freigabe nicht möglich.');
    const token = randomBytes(32).toString('base64url');
    await tx
      .update(heroReports)
      .set({ releasedAt: new Date(), tokenHash: hash(token) })
      .where(target);
    return { ok: true, token } as const;
  });
}

// Nur der Pfadparameter zählt. Die öffentliche Ansicht ignoriert Abfrageparameter.
export async function managementReport(db: Db, { params }: { params: Record<string, string | undefined> }) {
  const token = Token.safeParse(params.token);
  if (!token.success) return undefined;
  const { tokenHash, releasedAt, groupId, content } = heroReports;
  const [row] = await db.orm
    .select({ label: heroGroups.label, content })
    .from(heroReports)
    .innerJoin(heroGroups, eq(heroGroups.id, groupId))
    .where(and(eq(tokenHash, hash(token.data)), isNotNull(releasedAt), isNotNull(heroGroups.closedAt)));
  if (!row) return undefined;
  const report = Content.parse(row.content);
  if (report.kind === 'too-few') return undefined;
  return { label: row.label, content: report };
}
