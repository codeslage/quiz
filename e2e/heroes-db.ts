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
