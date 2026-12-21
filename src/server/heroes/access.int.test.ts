import { makeSignature } from 'better-auth/crypto';
import { eq } from 'drizzle-orm';
import { afterAll, describe, expect, it } from 'vitest';
import { createDb } from '../../db/client.ts';
import { authUser } from '../../db/schema.ts';
import { checkAccess, type Access } from '../access.ts';
import { createAuth } from '../auth.ts';
import { loadConfig } from '../config.ts';
import { archivedGroup, release } from './test-report.ts';

// AK-26, ADR 0005: Redaktion und Aktionen von AI Heroes nur mit Sitzung des Beratungsteams; die Quiz-Admin-Wege
// prüfen weiter nur ADMIN_EMAILS (AK-35). Konten und Sitzungen entstehen direkt über Better Auth bzw. in der DB.
const db = createDb(loadConfig(process.env).databaseUrl);
const ADMIN = 'admin@example.org';
const TEAM = 'team@example.org';
// Steht in der Liste, ist bei Google aber unbestätigt.
const UNVERIFIED = 'team-unbestaetigt@example.org';
const emails = { admin: [ADMIN], heroes: [TEAM, UNVERIFIED] };
const auth = createAuth(
  db,
  {
    secret: 'test-secret-mit-mindestens-32-zeichen!',
    baseUrl: 'http://127.0.0.1:3100',
    googleClientId: 'test',
    googleClientSecret: 'test',
    adminEmails: emails.admin,
  },
  emails.heroes,
);

afterAll(async () => {
  await db.orm.delete(authUser);
  await db.close();
});

async function createUser(email: string, emailVerified: boolean) {
  const ctx = await auth.$context;
  return ctx.internalAdapter.createUser({ email, name: email, emailVerified }, { method: 'oauth' });
}

// Konten, die der Hook nicht anlegen würde (fremd, unbestätigt), kommen direkt in die DB: So bleibt geprüft, dass
// auch eine vorhandene Sitzung solcher Konten nichts öffnet.
async function sessionHeaders(email: string, emailVerified = true): Promise<Headers> {
  const ctx = await auth.$context;
  const existing = await ctx.internalAdapter.findUserByEmail(email);
  let userId = existing?.user.id;
  if (!userId) {
    userId = `test-${email}-${String(emailVerified)}`;
    await db.orm.insert(authUser).values({ id: userId, email, name: email, emailVerified });
  }
  const session = await ctx.internalAdapter.createSession(userId);
  const signed = `${session.token}.${await makeSignature(session.token, ctx.secret)}`;
  return new Headers({ cookie: `${ctx.authCookies.sessionToken.name}=${signed}` });
}

const check = (path: string, headers: Headers): Promise<Access> => checkAccess(path, headers, () => ({ auth, emails }));

describe('Anlegen von Konten', () => {
  it.each([
    ['fremdes Konto', 'fremd@example.org', true],
    ['unbestätigte Team-Adresse', UNVERIFIED, false],
  ])('legt kein Konto an: %s', async (_, email, emailVerified) => {
    expect(await createUser(email, emailVerified)).toBeNull();
    expect(await db.orm.select().from(authUser).where(eq(authUser.email, email))).toEqual([]);
  });

  it.each([TEAM, ADMIN])('legt das bestätigte Konto %s an', async (email) => {
    expect((await createUser(email, true))?.email).toBe(email);
  });
});

// Kontaktwege (T-26, AK-20): Liste und Detail einer Kontaktanfrage nur für das Beratungsteam.
const contactPages = ['/heroes/admin/contacts', '/heroes/admin/contacts/00000000-0000-4000-8000-000000000000'];
const customerPages = ['/heroes/admin/customers', '/heroes/admin/customers/00000000-0000-4000-8000-000000000000'];
const groupPages = ['archive', 'report', 'delete'].map(
  (action) => '/heroes/admin/groups/00000000-0000-4000-8000-000000000000/' + action,
);
const heroesPages = ['/heroes/admin', ...customerPages, ...contactPages, ...groupPages];
const heroesApi = ['/api/heroes/admin', '/api/heroes/admin/customers'];
const quizPages = ['/admin', '/admin/quizzes'];
const quizApi = ['/api/admin/quizzes'];

const sessions: [string, () => Promise<Headers>][] = [
  ['ohne Sitzung', () => Promise.resolve(new Headers())],
  ['gefälschte Sitzung', () => Promise.resolve(new Headers({ cookie: 'better-auth.session_token=erfunden.sig' }))],
  ['fremde Sitzung', () => sessionHeaders('fremd@example.org')],
  ['unbestätigte Team-Adresse', () => sessionHeaders(UNVERIFIED, false)],
];

describe('Zugang je Weg ohne erlaubte Sitzung', () => {
  describe.each(sessions)('%s', (_, headers) => {
    it.each(heroesPages)('leitet %s zur Anmeldung der Redaktion um', async (path) => {
      expect(await check(path, await headers())).toEqual({
        kind: 'denied',
        area: 'heroes',
        status: 302,
        location: '/heroes/admin/login',
      });
    });

    it.each(heroesApi)('antwortet auf %s mit 401', async (path) => {
      expect(await check(path, await headers())).toEqual({ kind: 'denied', area: 'heroes', status: 401 });
    });

    it.each(quizPages)('leitet %s zur Admin-Anmeldung um', async (path) => {
      expect(await check(path, await headers())).toEqual({
        kind: 'denied',
        area: 'admin',
        status: 302,
        location: '/admin/login',
      });
    });

    it.each(quizApi)('antwortet auf %s mit 401', async (path) => {
      expect(await check(path, await headers())).toEqual({ kind: 'denied', area: 'admin', status: 401 });
    });
  });
});

describe('Zugang je Weg mit Quiz-Admin- bzw. Team-Sitzung', () => {
  describe('Quiz-Admin-Sitzung', () => {
    it.each([...heroesPages, ...heroesApi])('öffnet %s nicht', async (path) => {
      expect(await check(path, await sessionHeaders(ADMIN))).toMatchObject({ kind: 'denied', area: 'heroes' });
    });

    it.each([...quizPages, ...quizApi])('öffnet %s weiterhin', async (path) => {
      expect(await check(path, await sessionHeaders(ADMIN))).toEqual({
        kind: 'allowed',
        area: 'admin',
        account: { email: ADMIN, name: ADMIN },
      });
    });
  });

  describe('Sitzung des Beratungsteams', () => {
    it.each([...heroesPages, ...heroesApi])('öffnet %s', async (path) => {
      expect(await check(path, await sessionHeaders(TEAM))).toEqual({
        kind: 'allowed',
        area: 'heroes',
        account: { email: TEAM, name: TEAM },
      });
    });

    it.each([...quizPages, ...quizApi])('öffnet %s nicht', async (path) => {
      expect(await check(path, await sessionHeaders(TEAM))).toMatchObject({ kind: 'denied', area: 'admin' });
    });

    it('verliert den Zugang, sobald die Adresse nicht mehr in HEROES_TEAM_EMAILS steht', async () => {
      const result = await checkAccess('/heroes/admin', await sessionHeaders(TEAM), () => ({
        auth,
        emails: { ...emails, heroes: ['andere@example.org'] },
      }));
      expect(result).toMatchObject({ kind: 'denied', area: 'heroes' });
    });
  });
});

describe('Offene Wege', () => {
  it.each(['/heroes/admin/login', '/admin/login', '/heroes/demo', '/api/heroes/step', '/api/heroes/contact'])(
    'braucht für %s keine Sitzung und lädt nichts',
    async (path) => {
      const load = () => {
        throw new Error('nicht erwartet');
      };
      expect(await checkAccess(path, new Headers(), load)).toEqual({ kind: 'open' });
    },
  );
});

it('AK-20: ein gültiger Berichts-Token öffnet weder Kontaktliste noch Detailseite', async () => {
  const token = await release(db, await archivedGroup(db));
  const headers = new Headers({ authorization: 'Bearer ' + token, cookie: 'better-auth.session_token=' + token });
  for (const path of contactPages) {
    expect(await check(path, headers)).toEqual({
      kind: 'denied',
      area: 'heroes',
      status: 302,
      location: '/heroes/admin/login',
    });
  }
});
