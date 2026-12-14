import { makeSignature } from 'better-auth/crypto';
import { afterAll, describe, expect, it } from 'vitest';
import { createDb } from '../db/client.ts';
import { authUser } from '../db/schema.ts';
import { createAuth, getAdmin } from './auth.ts';
import { loadConfig } from './config.ts';

// AK-13: Nur eine Sitzung des erlaubten, bestätigten Kontos öffnet die Admin-Oberfläche. Echte Google-Anmeldung ist
// ein manueller Test (Runbook admin-login.md); hier entstehen Konto und Sitzung direkt über Better Auth.
const db = createDb(loadConfig(process.env).databaseUrl);
const config = {
  secret: 'test-secret-mit-mindestens-32-zeichen!',
  baseUrl: 'http://127.0.0.1:3100',
  googleClientId: 'test',
  googleClientSecret: 'test',
  adminEmails: ['admin@example.org'],
};
const auth = createAuth(db, config);

async function sessionHeaders(email: string, emailVerified: boolean): Promise<Headers> {
  const ctx = await auth.$context;
  const existing = await ctx.internalAdapter.findUserByEmail(email);
  const user =
    existing?.user ??
    (await ctx.internalAdapter.createUser({ email, name: email, emailVerified }, { method: 'oauth' }));
  const session = await ctx.internalAdapter.createSession(user.id);
  const signed = `${session.token}.${await makeSignature(session.token, ctx.secret)}`;
  return new Headers({ cookie: `${ctx.authCookies.sessionToken.name}=${signed}` });
}

afterAll(async () => {
  await db.orm.delete(authUser);
  await db.close();
});

describe('getAdmin', () => {
  it('erkennt ohne Sitzung niemanden', async () => {
    expect(await getAdmin(auth, new Headers(), config.adminEmails)).toBeNull();
  });

  it('lehnt eine gefälschte Sitzung ab', async () => {
    const headers = new Headers({ cookie: 'better-auth.session_token=erfunden.unterschrift' });
    expect(await getAdmin(auth, headers, config.adminEmails)).toBeNull();
  });

  it('lässt das erlaubte, bestätigte Konto zu', async () => {
    const headers = await sessionHeaders('admin@example.org', true);
    expect((await getAdmin(auth, headers, config.adminEmails))?.email).toBe('admin@example.org');
  });

  it('lehnt eine Sitzung ab, deren Konto nicht mehr in ADMIN_EMAILS steht', async () => {
    const headers = await sessionHeaders('admin@example.org', true);
    expect(await getAdmin(auth, headers, ['andere@example.org'])).toBeNull();
  });
});
