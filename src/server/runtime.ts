import { createDb, type Db } from '../db/client.ts';
import { loadConfig, loadPublicConfig, type PublicConfig } from './config.ts';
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
let limiter: ReturnType<typeof createRateLimiter> | undefined;

// Ein Rate-Limit je Prozess für Einsendungen über öffentliche Links (AK-20, ADR 0004).
export function getRateLimiter() {
  limiter ??= createRateLimiter({ limit: getPublicConfig().rateLimitPublic, windowMs: HOUR_MS });
  return limiter;
}
