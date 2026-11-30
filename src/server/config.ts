import { z } from 'zod';

// Einstellungen werden beim Start geprüft (Constitution VII, XVI). Ungültiges bricht ab und nennt nur den
// Namen der Variable, nie ihren Wert, weil darin Passwörter stehen können.
const EnvSchema = z.object({
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
});

export interface Config {
  databaseUrl: string;
}

export function loadConfig(env: Record<string, string | undefined>): Config {
  const parsed = EnvSchema.safeParse(env);
  if (!parsed.success) {
    const names = [...new Set(parsed.error.issues.map((issue) => issue.path.join('.')))];
    throw new Error(`Ungültige oder fehlende Einstellung: ${names.join(', ')} (siehe .env.example)`);
  }
  return { databaseUrl: parsed.data.DATABASE_URL };
}

// Einstellungen für öffentliche Seiten und Einsendungen; getrennt, damit Werkzeuge ohne Seiten (Tests, Migrationen)
// sie nicht brauchen. Grenzen des Rate-Limits als Richtwert: 10 je Stunde, über Gruppen-Links 60 (Spec, Frage 6).
const PublicEnvSchema = z.object({
  PRIVACY_URL: z.url({ protocol: /^https?$/ }),
  RATE_LIMIT_PUBLIC: z.coerce.number().int().min(1).max(100_000).default(10),
  RATE_LIMIT_GROUP: z.coerce.number().int().min(1).max(100_000).default(60),
  TRUST_PROXY: z.enum(['true', 'false']).default('false'),
});

export interface PublicConfig {
  privacyUrl: string;
  rateLimitPublic: number;
  rateLimitGroup: number;
  trustProxy: boolean;
}

export function loadPublicConfig(env: Record<string, string | undefined>): PublicConfig {
  const parsed = PublicEnvSchema.safeParse(env);
  if (!parsed.success) {
    const names = [...new Set(parsed.error.issues.map((issue) => issue.path.join('.')))];
    throw new Error(`Ungültige oder fehlende Einstellung: ${names.join(', ')} (siehe .env.example)`);
  }
  return {
    privacyUrl: parsed.data.PRIVACY_URL,
    rateLimitPublic: parsed.data.RATE_LIMIT_PUBLIC,
    rateLimitGroup: parsed.data.RATE_LIMIT_GROUP,
    trustProxy: parsed.data.TRUST_PROXY === 'true',
  };
}
