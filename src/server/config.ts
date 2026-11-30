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

// Admin-Login (ADR 0002, AK-13). Getrennt von den übrigen Einstellungen, damit Tests ohne Login sie nicht brauchen.
const AuthEnvSchema = z.object({
  BETTER_AUTH_SECRET: z.string().min(32),
  BETTER_AUTH_URL: z.url({ protocol: /^https?$/ }),
  GOOGLE_CLIENT_ID: z.string().min(1),
  GOOGLE_CLIENT_SECRET: z.string().min(1),
  ADMIN_EMAILS: z
    .string()
    .transform((value) => value.split(',').map((email) => email.trim().toLowerCase()))
    .pipe(z.array(z.email()).min(1)),
});

export interface AuthConfig {
  secret: string;
  baseUrl: string;
  googleClientId: string;
  googleClientSecret: string;
  adminEmails: string[];
}

export function loadAuthConfig(env: Record<string, string | undefined>): AuthConfig {
  const parsed = AuthEnvSchema.safeParse(env);
  if (!parsed.success) {
    const names = [...new Set(parsed.error.issues.map((issue) => String(issue.path[0])))];
    throw new Error(`Ungültige oder fehlende Einstellung: ${names.join(', ')} (siehe .env.example)`);
  }
  const data = parsed.data;
  return {
    secret: data.BETTER_AUTH_SECRET,
    baseUrl: data.BETTER_AUTH_URL,
    googleClientId: data.GOOGLE_CLIENT_ID,
    googleClientSecret: data.GOOGLE_CLIENT_SECRET,
    adminEmails: data.ADMIN_EMAILS,
  };
}
