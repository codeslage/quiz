import { readFileSync } from 'node:fs';
import { eq } from 'drizzle-orm';
import type { Db } from '../../db/client.ts';
import { heroCustomers, heroGroups } from '../../db/schema.ts';
import { publishContent } from './content.ts';

// Demo-Modus (HEROES_DEMO=true, nur lokal und in E2E; AK-36): Beim Start entstehen Demo-Kunde, Inhaltsstand aus
// dem freigegebenen Seed und eine offene Gruppe mit festem Code. Gibt es die Gruppe schon, passiert nichts.
export const DEMO_PLAY_CODE = 'DEMOHEROES';
export const DEMO_LABEL = 'Demo: Kieselbach Gartenmöbel GmbH (fiktiv)';
// Fern in der Zukunft, damit der Löschlauf (AK-34) die Demo nicht entfernt.
const DEMO_ENGAGEMENT_ENDS_ON = '2099-12-31';
const seedFile = new URL('../../../seed/ai-heroes-demo/content.json', import.meta.url);

export async function ensureHeroesDemo(db: Db, random?: (max: number) => number): Promise<void> {
  const [existing] = await db.orm
    .select({ id: heroGroups.id })
    .from(heroGroups)
    .where(eq(heroGroups.playCode, DEMO_PLAY_CODE));
  if (existing) return;
  const draft: unknown = JSON.parse(readFileSync(seedFile, 'utf8'));
  // Alles oder nichts: Ein abgebrochener Start hinterlässt keinen Kunden ohne Gruppe.
  await db.orm.transaction(async (tx) => {
    const [customer] = await tx
      .insert(heroCustomers)
      .values({ label: DEMO_LABEL, engagementEndsOn: DEMO_ENGAGEMENT_ENDS_ON, draft })
      .returning({ id: heroCustomers.id });
    if (!customer) throw new Error('Demo-Kunde wurde nicht angelegt');
    const result = await publishContent(tx, customer.id, draft, random);
    if (!result.ok) {
      const reasons = result.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('; ');
      throw new Error(`Demo-Inhalt nicht veröffentlichbar: ${reasons}`);
    }
    await tx.insert(heroGroups).values({
      customerId: customer.id,
      contentVersionId: result.id,
      label: 'Demo-Gruppe',
      playCode: DEMO_PLAY_CODE,
    });
  });
}
