import { loadConfig } from '../server/config.ts';
import { runMigrations } from './migrate.ts';

// Vitest „integration“: Schema einmal vor allen Tests anlegen.
export default async function setup(): Promise<void> {
  await runMigrations(loadConfig(process.env).databaseUrl);
}
