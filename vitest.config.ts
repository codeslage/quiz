import { defineConfig } from 'vitest/config';
import { testDatabaseUrl } from './src/server/test-database.ts';

// „unit“ läuft überall ohne Dienste (auch im CWK-Job „Tests“), „integration“ braucht eine Postgres unter
// DATABASE_URL und arbeitet dort in einer eigenen Datenbank „<name>_test“ (Plan 01, Teststrategie).
const databaseUrl = process.env.DATABASE_URL;

export default defineConfig({
  test: {
    projects: [
      { test: { name: 'unit', include: ['src/**/*.test.ts'], exclude: ['src/**/*.int.test.ts'] } },
      {
        test: {
          name: 'integration',
          include: ['src/**/*.int.test.ts'],
          globalSetup: ['src/server/test-setup.ts'],
          fileParallelism: false,
          // Seiten-Einstellungen für Tests der API-Routen; öffentlich bekannte Adresse, kein Geheimnis.
          env: {
            PRIVACY_URL: 'https://codeslage.de/datenschutz/',
            ...(databaseUrl ? { DATABASE_URL: testDatabaseUrl(databaseUrl) } : {}),
          },
        },
      },
    ],
  },
});
