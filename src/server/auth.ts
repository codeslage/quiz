import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import type { Db } from '../db/client.ts';
import { authAccount, authSession, authUser, authVerification } from '../db/schema.ts';
import { isAllowedAdmin } from './admin.ts';
import type { AuthConfig } from './config.ts';
import { log } from './log.ts';

// Admin-Login mit Google über Better Auth (ADR 0002, AK-13). Nur Google, keine Passwörter. Konten, die weder in
// ADMIN_EMAILS noch in HEROES_TEAM_EMAILS (ADR 0005, AK-26) stehen oder unbestätigt sind, werden nicht angelegt.
// Welcher Bereich sich öffnet, prüft danach jeder Bereich mit seiner eigenen Liste (server/access.ts).
// Keine Telemetrie, keine IP-Adressen.
export function createAuth(db: Db, config: AuthConfig, heroesTeamEmails: string[] = []) {
  const allowedEmails = [...config.adminEmails, ...heroesTeamEmails];
  return betterAuth({
    baseURL: config.baseUrl,
    secret: config.secret,
    database: drizzleAdapter(db.orm, {
      provider: 'pg',
      schema: { user: authUser, session: authSession, account: authAccount, verification: authVerification },
    }),
    socialProviders: { google: { clientId: config.googleClientId, clientSecret: config.googleClientSecret } },
    telemetry: { enabled: false },
    advanced: { ipAddress: { disableIpTracking: true } },
    // Google-Tokens werden nach der Anmeldung nicht gebraucht; gespeichert nur verschlüsselt (Review PR-6).
    account: { encryptOAuthTokens: true },
    databaseHooks: {
      user: {
        create: {
          before: async (user) => {
            if (isAllowedAdmin(user, allowedEmails)) return { data: user };
            log.info('admin sign-up rejected', { reason: 'not allowed' });
            return false;
          },
        },
      },
    },
  });
}

export type Auth = ReturnType<typeof createAuth>;

// Angemeldetes, erlaubtes Konto einer Anfrage oder null. Die Liste des Bereichs wird bei jeder Anfrage geprüft, damit
// ein aus ADMIN_EMAILS bzw. HEROES_TEAM_EMAILS entferntes Konto sofort keinen Zugang mehr hat.
export async function getAdmin(auth: Auth, headers: Headers, adminEmails: string[]) {
  const session = await auth.api.getSession({ headers });
  return session && isAllowedAdmin(session.user, adminEmails) ? session.user : null;
}
