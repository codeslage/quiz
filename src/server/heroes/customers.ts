import { asc, desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import type { Db } from '../../db/client.ts';
import { heroContentVersions, heroCustomers } from '../../db/schema.ts';
import { HeroDraft, type HeroContent } from '../../domain/heroes/content.ts';
import { CustomerRequest } from '../../domain/heroes/requests.ts';
import { log } from '../log.ts';
import { publishContent } from './content.ts';
import { parseEditor } from './editor-form.ts';

const blank: HeroContent = {
  story: { title: '', intro: '', notice: '' },
  missions: [],
  contexts: [],
  tasks: [],
  roles: [],
};
type Issue = { path: readonly PropertyKey[]; message: string };
type Rejected = { ok: false; status: 400 | 404; issues: readonly Issue[]; draft?: HeroContent };
type Edited = { ok: true; draft: HeroContent; number?: number; saved: boolean };

function reject(status: 400 | 404, issues: readonly Issue[], draft?: HeroContent): Rejected {
  log.info('heroes request rejected', {
    route: 'customer admin',
    status,
    reason: status === 404 ? 'unknown customer' : 'invalid form',
  });
  return { ok: false, status, issues, ...(draft ? { draft } : {}) };
}

export async function createCustomer(db: Db, input: unknown) {
  const parsed = CustomerRequest.safeParse(input);
  if (!parsed.success) return reject(400, parsed.error.issues);
  const [customer] = await db.orm
    .insert(heroCustomers)
    .values({ ...parsed.data, draft: blank })
    .returning({ id: heroCustomers.id });
  if (!customer) throw new Error('Kunde wurde nicht angelegt');
  return { ok: true, id: customer.id } as const;
}

export function listCustomers(db: Db) {
  const { id, label, engagementEndsOn } = heroCustomers;
  return db.orm.select({ id, label, engagementEndsOn }).from(heroCustomers).orderBy(asc(label), asc(id));
}

export async function getCustomer(db: Db, id: string) {
  if (!z.uuid().safeParse(id).success) return undefined;
  const [customer] = await db.orm.select().from(heroCustomers).where(eq(heroCustomers.id, id));
  if (!customer) return undefined;
  const { number, publishedAt, customerId } = heroContentVersions;
  const versions = await db.orm
    .select({ number, publishedAt })
    .from(heroContentVersions)
    .where(eq(customerId, id))
    .orderBy(desc(number));
  return { ...customer, draft: HeroDraft.parse(customer.draft), versions };
}

export async function editCustomer(db: Db, id: string, form: FormData): Promise<Edited | Rejected> {
  const missing = () => reject(404, [{ path: [], message: 'Kunde nicht gefunden.' }]);
  if (!z.uuid().safeParse(id).success) return missing();
  const parsed = parseEditor(form);
  if (!parsed.success) return reject(400, parsed.issues, 'draft' in parsed ? parsed.draft : undefined);
  const { draft, intent } = parsed;
  if (intent !== 'save' && intent !== 'publish') return { ok: true, draft, saved: false };
  return db.orm.transaction(async (tx) => {
    // Die Sperre gilt bis nach der Versionsvergabe. Gleichzeitige Veröffentlichungen erhalten eigene Nummern.
    const [customer] = await tx
      .select({ id: heroCustomers.id })
      .from(heroCustomers)
      .where(eq(heroCustomers.id, id))
      .for('update');
    if (!customer) return missing();
    const version = intent === 'publish' ? await publishContent(tx, id, draft) : undefined;
    if (version && !version.ok) return reject(400, version.issues, draft);
    await tx.update(heroCustomers).set({ draft, updatedAt: new Date() }).where(eq(heroCustomers.id, id));
    return { ok: true, draft, saved: true, ...(version ? { number: version.number } : {}) };
  });
}
