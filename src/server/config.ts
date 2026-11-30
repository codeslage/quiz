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

// Einstellungen für öffentliche Seiten; getrennt, damit Werkzeuge ohne Seiten (Tests, Migrationen) sie nicht brauchen.
const PublicEnvSchema = z.object({ PRIVACY_URL: z.url({ protocol: /^https?$/ }) });

export function loadPublicConfig(env: Record<string, string | undefined>): { privacyUrl: string } {
  const parsed = PublicEnvSchema.safeParse(env);
  if (!parsed.success) throw new Error('Ungültige oder fehlende Einstellung: PRIVACY_URL (siehe .env.example)');
  return { privacyUrl: parsed.data.PRIVACY_URL };
}
