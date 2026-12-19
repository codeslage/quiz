import { z } from 'zod';

// Einstellungen werden beim Start geprüft (Constitution VII, XVI). Ungültiges bricht ab und nennt nur den
// Namen der Variable, nie ihren Wert, weil darin Passwörter stehen können.
type Env = Record<string, string | undefined>;

// Gemeinsame Prüfung: Ungültiges bricht ab und nennt nur die Namen der Variablen (Review PR-6: drittes Vorkommen).
function parseEnv<S extends z.ZodType>(schema: S, env: Env): z.infer<S> {
  const parsed = schema.safeParse(env);
  if (parsed.success) return parsed.data;
  const names = [...new Set(parsed.error.issues.map((issue) => String(issue.path[0])))];
  throw new Error(`Ungültige oder fehlende Einstellung: ${names.join(', ')} (siehe .env.example)`);
}

const EnvSchema = z.object({
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
});

export interface Config {
  databaseUrl: string;
}

export function loadConfig(env: Env): Config {
  return { databaseUrl: parseEnv(EnvSchema, env).DATABASE_URL };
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

export function loadPublicConfig(env: Env): PublicConfig {
  const data = parseEnv(PublicEnvSchema, env);
  return {
    privacyUrl: data.PRIVACY_URL,
    rateLimitPublic: data.RATE_LIMIT_PUBLIC,
    rateLimitGroup: data.RATE_LIMIT_GROUP,
    trustProxy: data.TRUST_PROXY === 'true',
  };
}

// Admin-Login (ADR 0002, AK-13). Getrennt von den übrigen Einstellungen, damit Tests ohne Login sie nicht brauchen.
const AuthEnvSchema = z.object({
  BETTER_AUTH_SECRET: z.string().min(32),
  BETTER_AUTH_URL: z.url({ protocol: /^https?$/ }),
  LOCAL_LOGIN_PASSWORD: z.union([z.literal(''), z.string().min(12)]).optional(),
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
  localLoginPassword?: string;
}

export function loadAuthConfig(env: Env): AuthConfig {
  const data = parseEnv(AuthEnvSchema, env);
  if (data.LOCAL_LOGIN_PASSWORD && !['127.0.0.1', 'localhost'].includes(new URL(data.BETTER_AUTH_URL).hostname)) {
    throw new Error('LOCAL_LOGIN_PASSWORD erfordert BETTER_AUTH_URL mit 127.0.0.1 oder localhost');
  }
  return {
    secret: data.BETTER_AUTH_SECRET,
    baseUrl: data.BETTER_AUTH_URL,
    googleClientId: data.GOOGLE_CLIENT_ID,
    googleClientSecret: data.GOOGLE_CLIENT_SECRET,
    adminEmails: data.ADMIN_EMAILS,
    ...(data.LOCAL_LOGIN_PASSWORD && { localLoginPassword: data.LOCAL_LOGIN_PASSWORD }),
  };
}

// AI Heroes (Spec 02): Team-Adressen dürfen das Tool nutzen, HEROES_DEMO schaltet den Demo-Modus ein,
// HEROES_BURST_LIMIT ist die Zahl der Abschlüsse je Gruppe und Fenster, ab der die Freigabe gesperrt wird (AK-24).
const HeroesEnvSchema = z.object({
  HEROES_TEAM_EMAILS: z
    .string()
    .transform((value) => value.split(',').map((email) => email.trim().toLowerCase()))
    .pipe(z.array(z.email()).min(1)),
  HEROES_DEMO: z.enum(['true', 'false']).default('false'),
  HEROES_BURST_LIMIT: z.coerce.number().int().min(1).max(100_000).default(50),
});

// Der öffentliche Abschluss braucht keine Liste der Konten des Teams.
const BurstEnvSchema = HeroesEnvSchema.pick({ HEROES_BURST_LIMIT: true });
export function loadBurstLimit(env: Env): number {
  return parseEnv(BurstEnvSchema, env).HEROES_BURST_LIMIT;
}

export interface HeroesConfig {
  teamEmails: string[];
  demo: boolean;
}

export function loadHeroesConfig(env: Env): HeroesConfig {
  const data = parseEnv(HeroesEnvSchema, env);
  return {
    teamEmails: data.HEROES_TEAM_EMAILS,
    demo: data.HEROES_DEMO === 'true',
  };
}
