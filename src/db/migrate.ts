import { join } from 'node:path';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import { createDb } from './client.ts';

// Migrationen liegen in drizzle/ (erzeugt mit drizzle-kit) und laufen bei jedem Start; bereits
// angewandte überspringt Drizzle.
const migrationsFolder = join(import.meta.dirname, '..', '..', 'drizzle');

export async function runMigrations(databaseUrl: string): Promise<void> {
  const db = createDb(databaseUrl);
  try {
    await migrate(db.orm, { migrationsFolder });
  } finally {
    await db.close();
  }
}
