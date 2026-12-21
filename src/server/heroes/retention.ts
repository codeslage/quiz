import { inArray, lt, sql } from 'drizzle-orm';
import type { Db } from '../../db/client.ts';
import { heroContacts, heroCustomers, heroGroups, heroSavedGames } from '../../db/schema.ts';
import { log } from '../log.ts';

type RetentionDb = { orm: Pick<Db['orm'], 'transaction'> };
const DAY_MS = 24 * 60 * 60 * 1000;

export async function runHeroesRetention(db: RetentionDb, now: Date) {
  const instant = now.toISOString();
  const counts = await db.orm.transaction(async (tx) => {
    // Das Beratungsende gilt einschließlich des ganzen Berliner Kalendertags (AK-34).
    const today = sql`(${instant}::timestamptz at time zone 'Europe/Berlin')::date`;
    const expiredCustomers = tx
      .select({ id: heroCustomers.id })
      .from(heroCustomers)
      .where(lt(heroCustomers.engagementEndsOn, today));
    const groups = await tx.delete(heroGroups).where(inArray(heroGroups.customerId, expiredCustomers));
    const contacts = await tx
      .delete(heroContacts)
      .where(sql`${heroContacts.lastContactAt} + interval '12 months' < ${instant}::timestamptz`);
    const savedGames = await tx.delete(heroSavedGames).where(lt(heroSavedGames.expiresAt, now));
    return { groups: groups.count, contacts: contacts.count, savedGames: savedGames.count };
  });
  log.info('heroes retention', counts);
  return counts;
}

export function startHeroesRetention(db: RetentionDb, intervalMs = DAY_MS) {
  function run() {
    void runHeroesRetention(db, new Date()).catch((error: unknown) => {
      log.error('heroes retention failed', { error: error instanceof Error ? error.message : String(error) });
    });
  }

  run();
  const timer = setInterval(run, intervalMs);
  timer.unref();
  return () => clearInterval(timer);
}
