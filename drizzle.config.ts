import { defineConfig } from 'drizzle-kit';

// Nur zum Erzeugen der Migrationen (`pnpm db:generate`); angewandt werden sie beim Start (src/db/migrate.ts).
export default defineConfig({
  dialect: 'postgresql',
  schema: './src/db/schema.ts',
  out: './drizzle',
});
