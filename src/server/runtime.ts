import { createDb, type Db } from '../db/client.ts';
import { createAuth, type Auth } from './auth.ts';
import {
  loadAuthConfig,
  loadConfig,
  loadHeroesConfig,
  loadPublicConfig,
  type AuthConfig,
  type PublicConfig,
} from './config.ts';
import { createRateLimiter } from './rate-limit.ts';

// Startskript und Astro-Bundle laden dieses Modul getrennt und teilen sich so einen Pool je Prozess.
const runtime = globalThis as typeof globalThis & { quizDb?: Db };

export function getDb(): Db {
  runtime.quizDb ??= createDb(loadConfig(process.env).databaseUrl);
  return runtime.quizDb;
}

export function getPublicConfig(): PublicConfig {
  return loadPublicConfig(process.env);
}

const HOUR_MS = 60 * 60 * 1000;
type LinkKind = 'public' | 'group' | 'heroes' | 'save' | 'resume';
const limiters = new Map<LinkKind, ReturnType<typeof createRateLimiter>>();

// Getrennte Zähler für öffentliche Links, Quiz-Gruppen und AI Heroes (auch Speichern und Fortsetzen je separat), damit ein
// Workshop hinter einer gemeinsamen Firmen-IP nicht abgewiesen wird (AK-20, ADR 0004).
export function getRateLimiter(kind: LinkKind) {
  let limiter = limiters.get(kind);
  if (!limiter) {
    const config = getPublicConfig();
    limiter = createRateLimiter({
      limit: kind === 'public' ? config.rateLimitPublic : config.rateLimitGroup,
      windowMs: HOUR_MS,
    });
    limiters.set(kind, limiter);
  }
  return limiter;
}

let auth: Auth | undefined;

function getAuthConfig(): AuthConfig {
  return loadAuthConfig(process.env);
}

// Feste Adresse für Einladungslinks, unabhängig vom Host-Header der Anfrage.
export function getAppOrigin() {
  return new URL(getAuthConfig().baseUrl).origin;
}

// Better Auth je Prozess einmal (ADR 0002); legt Konten aus ADMIN_EMAILS und HEROES_TEAM_EMAILS an (ADR 0005).
export function getAuth(): Auth {
  auth ??= createAuth(getDb(), getAuthConfig(), loadHeroesConfig(process.env).teamEmails);
  return auth;
}

// Auth und Listen je Bereich für server/access.ts; die Listen bei jeder Anfrage frisch aus der Umgebung.
export function getAccessContext() {
  return {
    auth: getAuth(),
    emails: { admin: getAuthConfig().adminEmails, heroes: loadHeroesConfig(process.env).teamEmails },
  };
}
