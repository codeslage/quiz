import { randomUUID } from 'node:crypto';
import { drizzle } from 'drizzle-orm/postgres-js';
import * as schema from '../src/db/schema.ts';
import type { HeroContent } from '../src/domain/heroes/content.ts';
import { publishContent } from '../src/server/heroes/content.ts';
import { DEMO_PLAY_CODE } from '../src/server/heroes/demo.ts';
import { withSql } from './db.ts';

// Testdaten von AI Heroes direkt in der E2E-Datenbank (wie e2e/db.ts für das Quiz).

// Demo-Gruppe aus HEROES_DEMO=true (AK-36): Anzahl der Gruppen mit dem Demo-Code und Versionen ihres Kunden.
export function demoGroup(): Promise<{ groups: number; versions: number; open: boolean }> {
  return withSql(async (sql) => {
    const [row] = await sql<{ groups: number; versions: number; open: boolean }[]>`
      select count(distinct g.id)::int as groups, count(distinct v.id)::int as versions,
             coalesce(bool_and(g.closed_at is null), false) as open
      from hero_groups g join hero_content_versions v on v.customer_id = g.customer_id
      where g.play_code = ${DEMO_PLAY_CODE}`;
    return row ?? { groups: 0, versions: 0, open: false };
  });
}

// Geschlossene Gruppe auf dem Inhaltsstand der Demo-Gruppe (AK-1: geschlossener Link → 404).
export function insertClosedGroup(code: string): Promise<void> {
  return withSql(async (sql) => {
    await sql`delete from hero_groups where play_code = ${code}`;
    await sql`
      insert into hero_groups (customer_id, content_version_id, label, play_code, closed_at)
      select customer_id, content_version_id, 'E2E geschlossen', ${code}, now()
      from hero_groups where play_code = ${DEMO_PLAY_CODE}`;
  });
}

export function removeGroup(code: string): Promise<void> {
  return withSql(async (sql) => {
    await sql`delete from hero_groups where play_code = ${code}`;
  });
}

// Eigener Kunde mit veröffentlichtem Inhalt, unabhängig von der Demo-Gruppe.
export async function withHeroGroup(code: string, draft: HeroContent, play: () => Promise<void>): Promise<void> {
  const customerId = randomUUID();
  await withSql(async (sql) => {
    await drizzle(sql, { schema }).transaction(async (tx) => {
      await tx
        .insert(schema.heroCustomers)
        .values({ id: customerId, label: 'E2E Spiel', engagementEndsOn: '2099-12-31', draft });
      const result = await publishContent(tx, customerId, draft);
      if (!result.ok) throw new Error(JSON.stringify(result.issues));
      await tx
        .insert(schema.heroGroups)
        .values({ customerId, contentVersionId: result.id, label: 'E2E Spiel', playCode: code });
    });
    try {
      await play();
    } finally {
      await sql.begin(async (tx) => {
        await tx`delete from hero_groups where customer_id = ${customerId}`;
        await tx`delete from hero_content_versions where customer_id = ${customerId}`;
        await tx`delete from hero_customers where id = ${customerId}`;
      });
    }
  });
}

export function firstPlays(code: string) {
  return withSql(async (sql) => {
    const [row] = await sql<{ first_plays: number }[]>`
      select first_plays from hero_totals t join hero_groups g on g.id=t.group_id where g.play_code=${code}`;
    return row?.first_plays ?? 0;
  });
}
