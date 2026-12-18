import { createDb } from './db/client.ts';
import { runMigrations } from './db/migrate.ts';
import { loadAuthConfig, loadConfig, loadHeroesConfig, loadPublicConfig } from './server/config.ts';
import { ensureHeroesDemo } from './server/heroes/demo.ts';
import { log } from './server/log.ts';

// Start im Container: Einstellungen prüfen, Migrationen anwenden, im Demo-Modus die Demo von AI Heroes anlegen,
// dann den Astro-Server laden.
try {
  const config = loadConfig(process.env);
  loadPublicConfig(process.env);
  loadAuthConfig(process.env);
  const heroes = loadHeroesConfig(process.env);
  await runMigrations(config.databaseUrl);
  log.info('migrations applied');
  if (heroes.demo) {
    const db = createDb(config.databaseUrl);
    try {
      await ensureHeroesDemo(db);
    } finally {
      await db.close();
    }
    log.info('heroes demo ready');
  }
} catch (error) {
  log.error('start aborted', { error: error instanceof Error ? error.message : String(error) });
  process.exit(1);
}
// Erst zur Laufzeit vorhanden (Ergebnis von `pnpm build`), deshalb kein statischer Import.
await import(new URL('../dist/server/entry.mjs', import.meta.url).href);
