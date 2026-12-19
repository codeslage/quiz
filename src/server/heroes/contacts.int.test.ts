import { eq, inArray } from 'drizzle-orm';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { createDb } from '../../db/client.ts';
import { heroContactShares, heroContacts, heroContentVersions, heroCustomers, heroGroups } from '../../db/schema.ts';
import { loadConfig } from '../config.ts';
import { applyContactAction, createContact, getContact, listContacts } from './contacts.ts';

// T-25, T-26 (AK-18, AK-19, AK-32, AK-34; ADR 0008): Kontaktanfragen nur mit Bezug zum Kunden, strikt geprüft, ohne
// Protokoll bei Erfolg; Weitergaben nur mit Zustimmung und ohne Widerruf, nach dem Widerruf „Empfänger informiert“.
const db = createDb(loadConfig(process.env).databaseUrl);
const OPEN = 'KONTAKTE23';
const CLOSED = 'ZU2KONTAKT';
const EMAIL_SUFFIX = '-contacts@example.org';
let customerId = '';
let counter = 0;

function valid(overrides: Record<string, unknown> = {}) {
  counter += 1;
  return {
    code: OPEN,
    name: `Erika Beispiel ${counter}`,
    email: `person-${counter}${EMAIL_SUFFIX}`,
    wishes: ['community', 'mentoring'],
    roles: ['coding'],
    consentContact: true,
    consentShare: false,
    ...overrides,
  };
}

const rowsByEmail = (email: unknown) =>
  db.orm
    .select()
    .from(heroContacts)
    .where(eq(heroContacts.email, String(email)));

async function created(overrides: Record<string, unknown> = {}) {
  const body = valid(overrides);
  expect((await createContact(db, body)).status).toBe(201);
  const [row] = await rowsByEmail(String(body.email).trim());
  return row!;
}

const countContacts = async () =>
  (await db.orm.select({ id: heroContacts.id }).from(heroContacts).where(eq(heroContacts.customerId, customerId)))
    .length;

const sharesOf = (contactId: string) =>
  db.orm.select().from(heroContactShares).where(eq(heroContactShares.contactId, contactId));

beforeAll(async () => {
  const [customer] = await db.orm
    .insert(heroCustomers)
    .values({ label: 'Test Kontakte', engagementEndsOn: '2099-12-31' })
    .returning({ id: heroCustomers.id });
  customerId = customer!.id;
  const [version] = await db.orm
    .insert(heroContentVersions)
    .values({ customerId, number: 1, content: {} })
    .returning({ id: heroContentVersions.id });
  await db.orm.insert(heroGroups).values([
    { customerId, contentVersionId: version!.id, label: 'Offen', playCode: OPEN },
    { customerId, contentVersionId: version!.id, label: 'Geschlossen', playCode: CLOSED, closedAt: new Date() },
  ]);
});

afterEach(() => vi.restoreAllMocks());

afterAll(async () => {
  await db.orm.delete(heroContacts).where(eq(heroContacts.customerId, customerId));
  await db.orm.delete(heroGroups).where(inArray(heroGroups.playCode, [OPEN, CLOSED]));
  await db.orm.delete(heroContentVersions).where(eq(heroContentVersions.customerId, customerId));
  await db.orm.delete(heroCustomers).where(eq(heroCustomers.id, customerId));
  await db.close();
});

describe('createContact', () => {
  it('legt den Kontakt nur mit Kunde an, ohne Gruppe, Inhaltsstand oder Code, und protokolliert nichts', async () => {
    const logs = vi.spyOn(console, 'log');
    const body = valid({ consentShare: true });
    expect(await createContact(db, body)).toEqual({ status: 201, body: {} });

    const [row] = await rowsByEmail(body.email);
    expect(Object.keys(row!).sort()).toEqual(
      [
        'consentShare',
        'createdAt',
        'customerId',
        'email',
        'id',
        'lastContactAt',
        'name',
        'roles',
        'shareRevokedAt',
        'wishes',
      ].sort(),
    );
    expect(row).toMatchObject({
      customerId,
      name: body.name,
      email: body.email,
      wishes: ['community', 'mentoring'],
      roles: ['coding'],
      consentShare: true,
      shareRevokedAt: null,
    });
    expect(row!.lastContactAt).toEqual(row!.createdAt);
    expect(JSON.stringify(row)).not.toContain(OPEN);
    expect(logs).not.toHaveBeenCalled();
  });
});

describe('createContact: Rollen, Code und Leerzeichen', () => {
  it('übernimmt Rollen nur, wenn die Person sie selbst wählt', async () => {
    expect((await created({ roles: [] })).roles).toEqual([]);
    const withoutRoles = valid();
    delete (withoutRoles as Partial<typeof withoutRoles>).roles;
    expect((await createContact(db, withoutRoles)).status).toBe(201);
    expect((await rowsByEmail(withoutRoles.email))[0]!.roles).toEqual([]);
    expect((await created({ roles: ['data', 'guardian'] })).roles).toEqual(['data', 'guardian']);
  });

  it('nimmt auch den Code einer geschlossenen Gruppe zum Ermitteln des Kunden', async () => {
    expect((await created({ code: CLOSED })).customerId).toBe(customerId);
  });

  it('übernimmt Name und E-Mail ohne umgebende Leerzeichen', async () => {
    const row = await created({ name: '  Erika Leer  ', email: `  blank${EMAIL_SUFFIX} ` });
    expect(row).toMatchObject({ name: 'Erika Leer', email: `blank${EMAIL_SUFFIX}` });
  });
});

describe('createContact: Ablehnung', () => {
  const invalid: [string, Record<string, unknown>][] = [
    ['mit Antworten', { answers: [{ taskId: 'a', optionId: 'b' }] }],
    ['mit Hero Card', { card: { profile: { kind: 'open' } } }],
    ['mit Gruppe', { groupId: '00000000-0000-4000-8000-000000000000' }],
    ['mit Inhaltsstand', { contentVersion: '1' }],
    ['ohne Kontakt-Einwilligung', { consentContact: false }],
    ['mit Einwilligung als Text', { consentShare: 'true' }],
    ['ohne Angabe zur Weitergabe', { consentShare: undefined }],
    ['mit unbekannter Rolle', { roles: ['hacker'] }],
    ['mit doppelter Rolle', { roles: ['coding', 'coding'] }],
    ['mit unbekanntem Wunsch', { wishes: ['gehaltserhoehung'] }],
    ['mit doppeltem Wunsch', { wishes: ['community', 'community'] }],
    ['ohne Namen', { name: '   ' }],
    ['mit zu langem Namen', { name: 'x'.repeat(101) }],
    ['mit ungültiger E-Mail', { email: 'keine-adresse' }],
    ['mit ungültigem Code', { code: 'demo' }],
    ['mit unbekanntem Code', { code: 'UNBEKANNT2' }],
  ];
  it.each(invalid)('lehnt eine Anfrage %s ab und speichert nichts', async (_, override) => {
    const logs = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    const before = await countContacts();
    const body = valid(override);
    expect(await createContact(db, body)).toEqual({ status: 400, body: { error: expect.any(String) } });
    expect(await countContacts()).toBe(before);
    // Abgelehnt wird mit Grund und Art des Wegs, ohne Name, E-Mail oder Code (ADR 0008).
    expect(logs).toHaveBeenCalledOnce();
    const line = String(logs.mock.calls[0]![0]);
    expect(JSON.parse(line)).toMatchObject({ msg: 'heroes request rejected', route: 'contact', status: 400 });
    expect(line).not.toContain('Erika');
    expect(line).not.toContain(EMAIL_SUFFIX);
    expect(line).not.toContain(OPEN);
  });
});

describe('Kontakte für das Beratungsteam', () => {
  it('listet Kontakte mit Kunde und zeigt sie im Detail mit Weitergaben', async () => {
    const row = await created();
    const list = await listContacts(db);
    expect(list.find((c) => c.id === row.id)).toMatchObject({ name: row.name, customer: 'Test Kontakte' });
    expect(await getContact(db, row.id)).toMatchObject({ id: row.id, email: row.email, shares: [] });
  });

  it('findet unbekannte und ungültige IDs nicht', async () => {
    expect(await getContact(db, '00000000-0000-4000-8000-000000000000')).toBeUndefined();
    expect(await getContact(db, 'keine-uuid')).toBeUndefined();
    expect(await applyContactAction(db, 'keine-uuid', { intent: 'revoke' })).toMatchObject({ ok: false, status: 404 });
  });
});

describe('Widerruf ohne Zustimmung', () => {
  it('lehnt den Widerruf ohne erteilte Zustimmung mit 409 ab und ändert nichts', async () => {
    const row = await created({ consentShare: false });
    expect(await applyContactAction(db, row.id, { intent: 'revoke' })).toMatchObject({ ok: false, status: 409 });
    const [after] = await rowsByEmail(row.email);
    expect(after).toMatchObject({ consentShare: false, shareRevokedAt: null });
    expect(await sharesOf(row.id)).toEqual([]);
  });
});

describe('Weitergabe, Widerruf und „Empfänger informiert“', () => {
  it('lehnt die Weitergabe ohne Zustimmung ab', async () => {
    const row = await created({ consentShare: false });
    expect(await applyContactAction(db, row.id, { intent: 'share', recipient: 'Teamleitung' })).toMatchObject({
      ok: false,
      status: 409,
    });
    expect(await sharesOf(row.id)).toEqual([]);
  });

  it('erfasst Weitergaben mit Zustimmung und lehnt sie nach dem Widerruf ab', async () => {
    const row = await created({ consentShare: true });
    for (const recipient of ['Teamleitung', 'Bereichsleitung']) {
      expect(await applyContactAction(db, row.id, { intent: 'share', recipient })).toEqual({ ok: true });
    }
    expect((await sharesOf(row.id)).map((s) => s.recipient).sort()).toEqual(['Bereichsleitung', 'Teamleitung']);

    expect(await applyContactAction(db, row.id, { intent: 'revoke' })).toEqual({ ok: true });
    expect((await rowsByEmail(row.email))[0]!.shareRevokedAt).toBeInstanceOf(Date);
    expect(await applyContactAction(db, row.id, { intent: 'share', recipient: 'Geschäftsführung' })).toMatchObject({
      ok: false,
      status: 409,
    });
    expect(await sharesOf(row.id)).toHaveLength(2);
    expect(await applyContactAction(db, row.id, { intent: 'revoke' })).toMatchObject({ ok: false, status: 409 });
  });

  it('verlangt nach dem Widerruf für jede frühere Weitergabe „Empfänger informiert“, vorher nicht', async () => {
    const row = await created({ consentShare: true });
    await applyContactAction(db, row.id, { intent: 'share', recipient: 'Teamleitung' });
    const [share] = await sharesOf(row.id);
    const informed = { intent: 'informed', shareId: share!.id };

    expect((await getContact(db, row.id))?.shares).toEqual([expect.objectContaining({ noticeDue: false })]);
    expect(await applyContactAction(db, row.id, informed)).toMatchObject({ ok: false, status: 409 });

    await applyContactAction(db, row.id, { intent: 'revoke' });
    expect((await getContact(db, row.id))?.shares).toEqual([expect.objectContaining({ noticeDue: true })]);

    expect(await applyContactAction(db, row.id, informed)).toEqual({ ok: true });
    const [after] = await sharesOf(row.id);
    expect(after!.revocationNotifiedAt).toBeInstanceOf(Date);
    expect((await getContact(db, row.id))?.shares).toEqual([expect.objectContaining({ noticeDue: false })]);
    expect(await applyContactAction(db, row.id, informed)).toMatchObject({ ok: false, status: 409 });
  });

  it('nimmt „Empfänger informiert“ nur für eine Weitergabe desselben Kontakts an', async () => {
    const [first, second] = [await created({ consentShare: true }), await created({ consentShare: true })];
    await applyContactAction(db, first.id, { intent: 'share', recipient: 'Teamleitung' });
    await applyContactAction(db, second.id, { intent: 'revoke' });
    const [share] = await sharesOf(first.id);
    expect(await applyContactAction(db, second.id, { intent: 'informed', shareId: share!.id })).toMatchObject({
      ok: false,
      status: 404,
    });
  });
});

describe('Formulare des Beratungsteams und Löschen auf Wunsch', () => {
  const invalidForms: [string, Record<string, unknown>][] = [
    ['ohne Aktion', {}],
    ['mit unbekannter Aktion', { intent: 'update' }],
    ['mit leerem Empfänger', { intent: 'share', recipient: '   ' }],
    ['mit zu langem Empfänger', { intent: 'share', recipient: 'x'.repeat(121) }],
    ['mit Zusatzfeld', { intent: 'revoke', email: `new${EMAIL_SUFFIX}` }],
    ['mit ungültiger Weitergabe', { intent: 'informed', shareId: 'eins' }],
  ];
  it.each(invalidForms)('lehnt ein Formular %s ab und ändert nichts', async (_, form) => {
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
    const row = await created({ consentShare: true });
    expect(await applyContactAction(db, row.id, form)).toMatchObject({ ok: false, status: 400 });
    expect(await sharesOf(row.id)).toEqual([]);
    expect((await rowsByEmail(row.email))[0]).toEqual(row);
  });
});

describe('Löschen auf Wunsch', () => {
  it('löscht auf Wunsch den Kontakt samt Weitergaben, wenn alle Empfänger informiert sind', async () => {
    const logs = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    const row = await created({ consentShare: true });
    await applyContactAction(db, row.id, { intent: 'share', recipient: 'Teamleitung' });
    await applyContactAction(db, row.id, { intent: 'revoke' });
    const [share] = await sharesOf(row.id);
    await applyContactAction(db, row.id, { intent: 'informed', shareId: share!.id });
    logs.mockClear();
    expect(await applyContactAction(db, row.id, { intent: 'delete' })).toEqual({ ok: true, deleted: true });
    expect(await rowsByEmail(row.email)).toEqual([]);
    expect(await sharesOf(row.id)).toEqual([]);
    // Die Zeile nennt weder Kontakt-ID noch Name, E-Mail oder Empfänger (Artikel XVI).
    expect(logs).toHaveBeenCalledOnce();
    const line = String(logs.mock.calls[0]![0]);
    expect(JSON.parse(line)).toMatchObject({ msg: 'heroes contact deleted', route: 'contact admin' });
    for (const secret of [row.id, row.name, EMAIL_SUFFIX, 'Teamleitung', share!.id]) expect(line).not.toContain(secret);
    expect(await applyContactAction(db, row.id, { intent: 'delete' })).toMatchObject({ ok: false, status: 404 });
  });

  it('löscht ohne Weitergaben, auch bei bestehender Zustimmung', async () => {
    const row = await created({ consentShare: true });
    expect(await applyContactAction(db, row.id, { intent: 'delete' })).toEqual({ ok: true, deleted: true });
    expect(await rowsByEmail(row.email)).toEqual([]);
  });

  it('lehnt das Löschen ab, solange nach dem Widerruf ein Empfänger nicht informiert ist (AK-19)', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
    const row = await created({ consentShare: true });
    await applyContactAction(db, row.id, { intent: 'share', recipient: 'Teamleitung' });
    await applyContactAction(db, row.id, { intent: 'revoke' });
    expect(await applyContactAction(db, row.id, { intent: 'delete' })).toMatchObject({ ok: false, status: 409 });
    expect(await rowsByEmail(row.email)).toHaveLength(1);
    expect(await sharesOf(row.id)).toHaveLength(1);
  });

  it('lehnt das Löschen ab, solange die Zustimmung besteht und Weitergaben erfasst sind (AK-19)', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
    const row = await created({ consentShare: true });
    await applyContactAction(db, row.id, { intent: 'share', recipient: 'Teamleitung' });
    expect(await applyContactAction(db, row.id, { intent: 'delete' })).toMatchObject({ ok: false, status: 409 });
    expect(await rowsByEmail(row.email)).toHaveLength(1);
    expect(await sharesOf(row.id)).toHaveLength(1);
  });
});
