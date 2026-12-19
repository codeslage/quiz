import { APIError, BASE_ERROR_CODES, betterAuth } from 'better-auth';
import { createAuthMiddleware, isAPIError } from 'better-auth/api';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import type { Db } from '../db/client.ts';
import { authAccount, authSession, authUser, authVerification } from '../db/schema.ts';
import { isAllowedAdmin } from './admin.ts';
import type { AuthConfig } from './config.ts';
import { log } from './log.ts';
import { createRateLimiter } from './rate-limit.ts';

function localLoginHooks(enabled: boolean) {
  // Ein gemeinsames Fenster für beide Bereiche, ohne IP-Adresse oder Kontonamen (ADR 0009).
  const limiter = createRateLimiter({ limit: 10, windowMs: 15 * 60 * 1000 });
  return {
    before: createAuthMiddleware(async (ctx) => {
      if (enabled && ctx.path === '/sign-in/email' && !limiter.allow(ctx.path)) {
        log.info('local login rejected', { reason: 'rate limit' });
        throw new APIError('TOO_MANY_REQUESTS', {
          message: 'Zu viele Anmeldeversuche. Bitte später erneut versuchen.',
        });
      }
    }),
    after: createAuthMiddleware(async (ctx) => {
      if (ctx.path === '/sign-in/email' && isAPIError(ctx.context.returned)) log.info('local login rejected');
    }),
  };
}

// Admin-Login mit Google über Better Auth (ADR 0002, AK-13). Lokal optional mit Passwort (ADR 0009). Konten, die weder in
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
    emailAndPassword: {
      enabled: Boolean(config.localLoginPassword),
      disableSignUp: true,
      requireEmailVerification: true,
      maxPasswordLength: Math.max(128, config.localLoginPassword?.length ?? 0),
    },
    hooks: localLoginHooks(Boolean(config.localLoginPassword)),
    telemetry: { enabled: false },
    advanced: { ipAddress: { disableIpTracking: true } },
    // Google-Tokens werden nach der Anmeldung nicht gebraucht; gespeichert nur verschlüsselt (Review PR-6).
    account: { encryptOAuthTokens: true },
    databaseHooks: {
      session: {
        create: {
          // Ein früher erlaubtes Konto kann weiterhin einen gültigen Hash haben (ADR 0009).
          before: async (session, ctx) => {
            if (ctx?.path === '/sign-in/email' && !allowedEmails.includes(ctx.body.email.toLowerCase())) {
              throw APIError.from('UNAUTHORIZED', BASE_ERROR_CODES.INVALID_EMAIL_OR_PASSWORD);
            }
            return { data: session };
          },
        },
      },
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

// Nur beim Start nach den Migrationen. Google-Verknüpfungen bleiben am selben Konto.
export async function ensureLocalAccounts(auth: Auth, config: AuthConfig, teamEmails: string[]) {
  if (!config.localLoginPassword) return;
  const { internalAdapter, password } = await auth.$context;
  for (const email of new Set([...config.adminEmails, ...teamEmails])) {
    const existing = await internalAdapter.findUserByEmail(email, { includeAccounts: true });
    const user =
      existing?.user ??
      (await internalAdapter.createUser({ email, name: email, emailVerified: true }, { method: 'email-password' }));
    if (!user) throw new Error('Lokales Konto konnte nicht angelegt werden');
    if (!user.emailVerified) await internalAdapter.updateUser(user.id, { emailVerified: true });

    const hash = await password.hash(config.localLoginPassword);
    if (existing?.accounts.some((account) => account.providerId === 'credential' && account.accountId === user.id)) {
      await internalAdapter.updatePassword(user.id, hash);
    } else {
      await internalAdapter.linkAccount({
        providerId: 'credential',
        userId: user.id,
        accountId: user.id,
        password: hash,
      });
    }
  }
}

// Angemeldetes, erlaubtes Konto einer Anfrage oder null. Die Liste des Bereichs wird bei jeder Anfrage geprüft, damit
// ein aus ADMIN_EMAILS bzw. HEROES_TEAM_EMAILS entferntes Konto sofort keinen Zugang mehr hat.
export async function getAdmin(auth: Auth, headers: Headers, adminEmails: string[]) {
  const session = await auth.api.getSession({ headers });
  return session && isAllowedAdmin(session.user, adminEmails) ? session.user : null;
}
