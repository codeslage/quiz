import { randomInt } from 'node:crypto';
import { and, desc, eq, isNull, ne, sql } from 'drizzle-orm';
import { z } from 'zod';
import type { Db } from '../../db/client.ts';
import {
  heroContentVersions,
  heroCustomers,
  heroGroups,
  heroReports,
  heroTallies,
  heroTotals,
} from '../../db/schema.ts';
import { buildReport } from '../../domain/heroes/report.ts';
import { confirmation, GroupRequest } from '../../domain/heroes/requests.ts';
import { dimensions, roles } from '../../domain/heroes/ruleset.ts';
import { log } from '../log.ts';

const GroupAction = z.union([GroupRequest, z.strictObject({ groupId: z.uuid() })]);
const Archive = confirmation('Teilnahmeschluss');
const Delete = confirmation('Löschen');
const Cells = z.array(
  z.strictObject({
    role: z.enum(roles),
    dimension: z.enum(dimensions),
    level: z.literal([0, 1, 2, 3]),
    count: z.int().nonnegative(),
  }),
);

function reject(status: 400 | 404, message: string) {
  log.info('heroes request rejected', { route: 'group admin', status, reason: message });
  return { ok: false, status, message } as const;
}

function playCode() {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  return Array.from({ length: 10 }, () => alphabet[randomInt(alphabet.length)]).join('');
}

export function listGroups(db: Db, customerId: string) {
  const { id, label, playCode, closedAt, contentVersionId, createdAt } = heroGroups;
  return db.orm
    .select({ id, label, playCode, closedAt, number: heroContentVersions.number })
    .from(heroGroups)
    .innerJoin(heroContentVersions, eq(contentVersionId, heroContentVersions.id))
    .where(eq(heroGroups.customerId, customerId))
    .orderBy(desc(createdAt), id);
}

async function createGroup(db: Db, customerId: string, label: string) {
  return db.orm.transaction(async (tx) => {
    // Dieselbe Kundensperre wie beim Veröffentlichen, bevor die neueste Version gelesen wird.
    const [customer] = await tx
      .select({ id: heroCustomers.id })
      .from(heroCustomers)
      .where(eq(heroCustomers.id, customerId))
      .for('update');
    if (!customer) return reject(404, 'Kunde nicht gefunden.');
    const [version] = await tx
      .select({ id: heroContentVersions.id })
      .from(heroContentVersions)
      .where(eq(heroContentVersions.customerId, customerId))
      .orderBy(desc(heroContentVersions.number))
      .limit(1);
    if (!version) return reject(400, 'Erst veröffentlichen, dann eine Gruppe anlegen.');
    await tx.insert(heroGroups).values({ customerId, label, playCode: playCode(), contentVersionId: version.id });
    return { ok: true } as const;
  });
}

export async function changeGroup(db: Db, customerId: string, input: unknown) {
  if (!z.uuid().safeParse(customerId).success) return reject(404, 'Kunde nicht gefunden.');
  const action = GroupAction.safeParse(input);
  if (!action.success) return reject(400, 'Bitte prüfe die Eingaben. Der Gruppenname muss 1 bis 80 Zeichen haben.');
  if ('label' in action.data) return createGroup(db, customerId, action.data.label);
  const code = playCode();
  const [changed] = await db.orm
    .update(heroGroups)
    .set({ playCode: code })
    .where(
      and(
        eq(heroGroups.id, action.data.groupId),
        eq(heroGroups.customerId, customerId),
        isNull(heroGroups.closedAt),
        ne(heroGroups.playCode, code),
      ),
    )
    .returning({ id: heroGroups.id });
  if (!changed) return reject(404, 'Der Spiel-Link konnte nicht geändert werden.');
  return { ok: true } as const;
}

export async function groupToArchive(db: Db, groupId: string) {
  if (!z.uuid().safeParse(groupId).success) return undefined;
  const { id, label, customerId, closedAt } = heroGroups;
  const [group] = await db.orm
    .select({ label, customerId })
    .from(heroGroups)
    .where(and(eq(id, groupId), isNull(closedAt)));
  return group;
}

export async function archiveGroup(db: Pick<Db['orm'], 'transaction'>, groupId: string, input: unknown) {
  const missing = () => reject(404, 'Offene Gruppe nicht gefunden.');
  if (!z.uuid().safeParse(groupId).success) return missing();
  if (!Archive.safeParse(input).success) return reject(400, 'Bitte gib genau „Teilnahmeschluss“ ein.');
  return db.transaction(async (tx) => {
    // UPDATE sperrt dieselbe Zeile wie finish bis zum Commit. Ein zweiter Versuch findet keine offene Gruppe.
    const [closed] = await tx
      .update(heroGroups)
      .set({ closedAt: sql`now()` })
      .where(and(eq(heroGroups.id, groupId), isNull(heroGroups.closedAt)))
      .returning({ customerId: heroGroups.customerId });
    if (!closed) return missing();
    const totals = eq(heroTotals.groupId, groupId);
    const tallies = eq(heroTallies.groupId, groupId);
    const [total] = await tx.select().from(heroTotals).where(totals);
    const { role, dimension, level, count } = heroTallies;
    const cells = await tx.select({ role, dimension, level, count }).from(heroTallies).where(tallies);
    const content = buildReport({ firstPlays: total?.firstPlays ?? 0, cells: Cells.parse(cells) });
    await tx.insert(heroReports).values({ groupId, content });
    await tx.delete(heroTallies).where(tallies);
    await tx.delete(heroTotals).where(totals);
    return { ok: true, customerId: closed.customerId } as const;
  });
}

export async function groupToDelete(db: Db, groupId: string) {
  if (!z.uuid().safeParse(groupId).success) return undefined;
  const { id, label, customerId } = heroGroups;
  const [group] = await db.orm
    .select({ label, customerId, reportId: heroReports.groupId })
    .from(heroGroups)
    .leftJoin(heroReports, eq(heroReports.groupId, id))
    .where(eq(id, groupId));
  return group;
}

export async function deleteGroup(db: Db, groupId: string, input: unknown) {
  const missing = () => reject(404, 'Gruppe nicht gefunden.');
  if (!z.uuid().safeParse(groupId).success) return missing();
  if (!Delete.safeParse(input).success) return reject(400, 'Bitte gib genau „Löschen“ ein.');
  // Die Fremdschlüssel entfernen Zähler, Gesamtzahl und Bericht in derselben Anweisung.
  const [deleted] = await db.orm
    .delete(heroGroups)
    .where(eq(heroGroups.id, groupId))
    .returning({ customerId: heroGroups.customerId });
  if (!deleted) return missing();
  // Unumkehrbar, deshalb mit Spur im Betrieb; ohne ID und Inhalte (Artikel XVI).
  log.info('heroes group deleted', { route: 'group admin' });
  return { ok: true, customerId: deleted.customerId } as const;
}
