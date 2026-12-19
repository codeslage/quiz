import { existsSync } from 'node:fs';
import { defineConfig, devices } from '@playwright/test';

// Lokal kommen POSTGRES_PASSWORD und PRIVACY_URL aus .env (Compose liest sie selbst, die Tests brauchen sie für
// direkte Testdaten in der E2E-Datenbank). In der CI stehen sie in der Umgebung.
if (existsSync('.env')) process.loadEnvFile('.env');

// E2E gegen die mit Compose gestartete Plattform (Plan 01, Teststrategie). Kein reuseExistingServer: Läuft auf
// dem Port schon etwas, bricht der Lauf ab, statt einen fremden Server zu testen (Retro der Webseite).
const PORT = 3100;
// Vorab angelegte Konten würden mit den direkt erzeugten Sitzungen der regulären Tests kollidieren.
const project = process.env.E2E_LOCAL_LOGIN_PASSWORD ? 'quiz-e2e-login' : 'quiz-e2e';

export default defineConfig({
  testDir: 'e2e',
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? 'github' : 'list',
  use: { baseURL: `http://127.0.0.1:${PORT}` },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  fullyParallel: false,
  workers: 1,
  webServer: {
    // Der normale Lauf bleibt unabhängig vom lokalen Passwort. Nur der gesonderte Formulartest setzt einen Testwert.
    env: { LOCAL_LOGIN_PASSWORD: process.env.E2E_LOCAL_LOGIN_PASSWORD ?? '' },
    // Eigenes Compose-Projekt: E2E schreibt nie in die lokal gepflegten Daten (eigenes Volume).
    // Eigene Konten für E2E (Quiz-Admin und Beratungsteam), unabhängig von der lokalen .env. HEROES_DEMO legt
    // Demo-Kunde, Inhaltsstand und Demo-Gruppe von AI Heroes an (AK-36).
    command:
      'ADMIN_EMAILS=e2e-admin@example.org HEROES_TEAM_EMAILS=e2e-team@example.org RATE_LIMIT_PUBLIC=1000 ' +
      'HEROES_DEMO=true ' +
      `docker compose -p ${project} up --build`,
    url: `http://127.0.0.1:${PORT}/health`,
    reuseExistingServer: false,
    timeout: 300_000,
    gracefulShutdown: { signal: 'SIGTERM', timeout: 30_000 },
  },
});
