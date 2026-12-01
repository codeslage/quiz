import { createDb } from '../db/client.ts';
import { runMigrations } from '../db/migrate.ts';
import { loadConfig } from './config.ts';
import { testDatabaseUrl } from './test-database.ts';

// Vitest „integration“: eigene Test-Datenbank anlegen (falls nötig) und Schema samt Seed einspielen.
// Die Tests selbst bekommen DATABASE_URL auf die Test-Datenbank umgestellt (vitest.config.ts).
export default async function setup(): Promise<void> {
  const { databaseUrl } = loadConfig(process.env);
  const testUrl = testDatabaseUrl(databaseUrl);
  const name = new URL(testUrl).pathname.slice(1);
  const admin = createDb(databaseUrl);
  try {
    const existing = await admin.sql`select 1 from pg_database where datname = ${name}`;
    if (existing.length === 0) await admin.sql.unsafe(`create database "${name}"`);
  } finally {
    await admin.close();
  }
  await runMigrations(testUrl);
}
