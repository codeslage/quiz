import { runMigrations } from '../db/migrate.ts';
import { loadConfig } from './config.ts';

// Vitest „integration“: Schema einmal vor allen Tests anlegen.
export default async function setup(): Promise<void> {
  await runMigrations(loadConfig(process.env).databaseUrl);
}
