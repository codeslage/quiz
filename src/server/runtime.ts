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

// Eine Datenbankverbindung je Prozess (ADR 0004: eine Instanz), erst beim ersten Bedarf angelegt.
let db: Db | undefined;

export function getDb(): Db {
  db ??= createDb(loadConfig(process.env).databaseUrl);
  return db;
}

export function getPublicConfig(): PublicConfig {
  return loadPublicConfig(process.env);
}

const HOUR_MS = 60 * 60 * 1000;
type LinkKind = 'public' | 'group';
const limiters = new Map<LinkKind, ReturnType<typeof createRateLimiter>>();

// Je Prozess ein Rate-Limit für öffentliche Links und eines mit höherer Grenze für Gruppen-Links, damit ein
// Workshop hinter einer gemeinsamen Firmen-IP nicht abgewiesen wird (AK-20, ADR 0004).
export function getRateLimiter(kind: LinkKind) {
  let limiter = limiters.get(kind);
  if (!limiter) {
    const config = getPublicConfig();
    limiter = createRateLimiter({
      limit: kind === 'group' ? config.rateLimitGroup : config.rateLimitPublic,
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
