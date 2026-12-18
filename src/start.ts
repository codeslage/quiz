import { runMigrations } from './db/migrate.ts';
import { loadAuthConfig, loadConfig, loadHeroesConfig, loadPublicConfig } from './server/config.ts';
import { log } from './server/log.ts';

// Start im Container: Einstellungen prüfen, Migrationen anwenden, dann den Astro-Server laden.
try {
  const config = loadConfig(process.env);
  loadPublicConfig(process.env);
  loadAuthConfig(process.env);
  loadHeroesConfig(process.env);
  await runMigrations(config.databaseUrl);
  log.info('migrations applied');
} catch (error) {
  log.error('start aborted', { error: error instanceof Error ? error.message : String(error) });
  process.exit(1);
}
// Erst zur Laufzeit vorhanden (Ergebnis von `pnpm build`), deshalb kein statischer Import.
await import(new URL('../dist/server/entry.mjs', import.meta.url).href);
