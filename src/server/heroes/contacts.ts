import { and, asc, desc, eq, isNull } from 'drizzle-orm';
import { z } from 'zod';
import type { Db } from '../../db/client.ts';
import { heroContactShares, heroContacts, heroCustomers, heroGroups } from '../../db/schema.ts';
import { ContactAction, ContactRequest } from '../../domain/heroes/requests.ts';
import { log } from '../log.ts';

// Kontaktanfragen, Weitergaben, Widerruf und Löschen auf Wunsch (Plan 02, Schritt 6; ADR 0008; AK-18–AK-20, AK-34).
// Gespeichert wird nur der Bezug zum Kunden, nie Gruppe, Inhaltsstand oder Spiel-Code. Erfolgreiche Anfragen werden
// nicht protokolliert, Ablehnungen nur mit Grund und Art des Wegs. Diese Datei kennt die Berichte nicht (AK-20).
type CreateOutcome = { status: 201; body: Record<string, never> } | { status: 400; body: { error: string } };
type ActionOutcome = { ok: true; deleted?: true } | { ok: false; status: 400 | 404 | 409; error: string };

const isId = (id: string) => z.uuid().safeParse(id).success;

function rejectRequest(reason: string): CreateOutcome {
  log.info('heroes request rejected', { route: 'contact', reason, status: 400 });
  return { status: 400, body: { error: 'Die Kontaktanfrage ist unvollständig oder ungültig.' } };
}

function rejectAction(status: 400 | 404 | 409, reason: string, error: string): ActionOutcome {
  log.info('heroes request rejected', { route: 'contact admin', reason, status });
  return { ok: false, status, error };
}

// Der Spiel-Code dient nur dazu, den Kunden zu finden; auch nach dem Teilnahmeschluss bleibt das Beratungsteam
// ansprechbar.
async function customerOf(db: Db, code: string) {
  const [group] = await db.orm
    .select({ customerId: heroGroups.customerId })
    .from(heroGroups)
    .where(eq(heroGroups.playCode, code));
  return group?.customerId;
}

export async function createContact(db: Db, input: unknown): Promise<CreateOutcome> {
  const parsed = ContactRequest.safeParse(input);
  if (!parsed.success) return rejectRequest('invalid request');
  const { code, name, email, wishes, roles, consentShare } = parsed.data;
  const customerId = await customerOf(db, code);
  if (!customerId) return rejectRequest('unknown group');
  // created_at und last_contact_at kommen aus demselben now() (Schema), die Löschfrist startet beim Anlegen.
  await db.orm.insert(heroContacts).values({ customerId, name, email, wishes, roles, consentShare });
  return { status: 201, body: {} };
}

export function listContacts(db: Db) {
  return db.orm
    .select({
      id: heroContacts.id,
      name: heroContacts.name,
      customer: heroCustomers.label,
      createdAt: heroContacts.createdAt,
      consentShare: heroContacts.consentShare,
      shareRevokedAt: heroContacts.shareRevokedAt,
    })
    .from(heroContacts)
    .innerJoin(heroCustomers, eq(heroCustomers.id, heroContacts.customerId))
    .orderBy(desc(heroContacts.createdAt));
}

export async function getContact(db: Db, id: string) {
  if (!isId(id)) return undefined;
  const [contact] = await db.orm
    .select({
      id: heroContacts.id,
      name: heroContacts.name,
      email: heroContacts.email,
      wishes: heroContacts.wishes,
      roles: heroContacts.roles,
      consentShare: heroContacts.consentShare,
      shareRevokedAt: heroContacts.shareRevokedAt,
      createdAt: heroContacts.createdAt,
      customer: heroCustomers.label,
    })
    .from(heroContacts)
    .innerJoin(heroCustomers, eq(heroCustomers.id, heroContacts.customerId))
    .where(eq(heroContacts.id, id));
  if (!contact) return undefined;
  const shares = await db.orm
    .select()
    .from(heroContactShares)
    .where(eq(heroContactShares.contactId, id))
    .orderBy(asc(heroContactShares.sharedAt), asc(heroContactShares.id));
  // Nach einem Widerruf muss jede frühere Weitergabe als „Empfänger informiert“ vermerkt werden (AK-19).
  const revoked = contact.shareRevokedAt !== null;
  const open = shares.filter((s) => s.revocationNotifiedAt === null);
  return {
    ...contact,
    shares: shares.map((s) => ({ ...s, noticeDue: revoked && s.revocationNotifiedAt === null })),
    // Löschen geht erst, wenn kein Empfänger mehr ohne Nachricht ist: erst widerrufen, dann Empfänger informieren.
    deleteBlock: open.length === 0 ? undefined : revoked ? ('inform' as const) : ('revoke' as const),
  };
}

type Tx = Parameters<Parameters<Db['orm']['transaction']>[0]>[0];

// Sperrt den Kontakt für die Dauer der Transaktion, damit Weitergabe und Widerruf nicht gleichzeitig laufen.
async function lockContact(tx: Tx, id: string) {
  const [contact] = await tx
    .select({ consentShare: heroContacts.consentShare, shareRevokedAt: heroContacts.shareRevokedAt })
    .from(heroContacts)
    .where(eq(heroContacts.id, id))
    .for('update');
  return contact;
}

const NOT_FOUND = 'Diesen Kontakt gibt es nicht oder nicht mehr.';

function recordShare(db: Db, id: string, recipient: string): Promise<ActionOutcome> {
  return db.orm.transaction(async (tx) => {
    const contact = await lockContact(tx, id);
    if (!contact) return rejectAction(404, 'unknown contact', NOT_FOUND);
    if (!contact.consentShare) return rejectAction(409, 'no consent', 'Ohne Zustimmung keine Weitergabe.');
    if (contact.shareRevokedAt) {
      return rejectAction(409, 'consent revoked', 'Die Zustimmung wurde widerrufen. Keine Weitergabe mehr.');
    }
    await tx.insert(heroContactShares).values({ contactId: id, recipient });
    return { ok: true };
  });
}

function revokeShare(db: Db, id: string): Promise<ActionOutcome> {
  return db.orm.transaction(async (tx) => {
    const contact = await lockContact(tx, id);
    if (!contact) return rejectAction(404, 'unknown contact', NOT_FOUND);
    if (!contact.consentShare || contact.shareRevokedAt) {
      return rejectAction(409, 'nothing to revoke', 'Es gibt keine Zustimmung, die widerrufen werden kann.');
    }
    await tx.update(heroContacts).set({ shareRevokedAt: new Date() }).where(eq(heroContacts.id, id));
    return { ok: true };
  });
}

function markInformed(db: Db, id: string, shareId: string): Promise<ActionOutcome> {
  return db.orm.transaction(async (tx) => {
    const contact = await lockContact(tx, id);
    if (!contact) return rejectAction(404, 'unknown contact', NOT_FOUND);
    if (!contact.shareRevokedAt) {
      return rejectAction(409, 'not revoked', 'Empfänger werden erst nach einem Widerruf informiert.');
    }
    const [share] = await tx
      .select({ notifiedAt: heroContactShares.revocationNotifiedAt })
      .from(heroContactShares)
      .where(and(eq(heroContactShares.id, shareId), eq(heroContactShares.contactId, id)));
    if (!share) return rejectAction(404, 'unknown share', 'Diese Weitergabe gibt es nicht.');
    if (share.notifiedAt) return rejectAction(409, 'already informed', 'Dieser Empfänger ist bereits informiert.');
    await tx
      .update(heroContactShares)
      .set({ revocationNotifiedAt: new Date() })
      .where(and(eq(heroContactShares.id, shareId), isNull(heroContactShares.revocationNotifiedAt)));
    return { ok: true };
  });
}

// Löschen auf Wunsch der Person (AK-34); die Weitergaben gehen per Kaskade mit. Ohne den Vermerk, dass die Empfänger
// vom Widerruf wissen, bliebe nicht nachweisbar, dass sie informiert wurden (AK-19, Art. 17 Abs. 2, Art. 19 DSGVO).
function deleteContact(db: Db, id: string): Promise<ActionOutcome> {
  return db.orm.transaction(async (tx) => {
    const contact = await lockContact(tx, id);
    if (!contact) return rejectAction(404, 'unknown contact', NOT_FOUND);
    const [open] = await tx
      .select({ id: heroContactShares.id })
      .from(heroContactShares)
      .where(and(eq(heroContactShares.contactId, id), isNull(heroContactShares.revocationNotifiedAt)))
      .limit(1);
    if (open && contact.shareRevokedAt) {
      return rejectAction(
        409,
        'recipients not informed',
        'Erst alle Empfänger über den Widerruf informieren und vermerken.',
      );
    }
    if (open) {
      return rejectAction(409, 'share consent active', 'Erst die Zustimmung widerrufen und die Empfänger informieren.');
    }
    await tx.delete(heroContacts).where(eq(heroContacts.id, id));
    // Ohne ID und Inhalte (Artikel XVI).
    log.info('heroes contact deleted', { route: 'contact admin' });
    return { ok: true, deleted: true };
  });
}

// Formular der Detailseite: erst das Schema (AK-32), dann die Aktion.
export async function applyContactAction(db: Db, id: string, input: unknown): Promise<ActionOutcome> {
  if (!isId(id)) return rejectAction(404, 'unknown contact', NOT_FOUND);
  const parsed = ContactAction.safeParse(input);
  if (!parsed.success) return rejectAction(400, 'invalid form', 'Die Eingabe ist ungültig.');
  const action = parsed.data;
  switch (action.intent) {
    case 'share':
      return recordShare(db, id, action.recipient);
    case 'revoke':
      return revokeShare(db, id);
    case 'informed':
      return markInformed(db, id, action.shareId);
    case 'delete':
      return deleteContact(db, id);
  }
}
