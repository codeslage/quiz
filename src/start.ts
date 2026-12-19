import { runMigrations } from './db/migrate.ts';
import { loadAuthConfig, loadConfig, loadHeroesConfig, loadPublicConfig } from './server/config.ts';
import { ensureHeroesDemo } from './server/heroes/demo.ts';
import { startHeroesRetention } from './server/heroes/retention.ts';
import { log } from './server/log.ts';
import { getDb } from './server/runtime.ts';

// Nur dieser Einstieg startet den Löschlauf, damit weder Build noch einzelne Anfragen Timer anlegen.
try {
  const config = loadConfig(process.env);
  loadPublicConfig(process.env);
  loadAuthConfig(process.env);
  const heroes = loadHeroesConfig(process.env);
  await runMigrations(config.databaseUrl);
  log.info('migrations applied');
  const db = getDb();
  if (heroes.demo) {
    await ensureHeroesDemo(db);
    log.info('heroes demo ready');
  }
  startHeroesRetention(db);
} catch (error) {
  log.error('start aborted', { error: error instanceof Error ? error.message : String(error) });
  process.exit(1);
}
// Erst zur Laufzeit vorhanden (Ergebnis von `pnpm build`), deshalb kein statischer Import.
await import(new URL('../dist/server/entry.mjs', import.meta.url).href);
