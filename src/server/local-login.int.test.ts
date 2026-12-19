import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { createDb } from '../db/client.ts';
import { authUser } from '../db/schema.ts';
import { checkAccess } from './access.ts';
import { createAuth, ensureLocalAccounts, type Auth } from './auth.ts';
import { loadConfig } from './config.ts';
import { log } from './log.ts';

const db = createDb(loadConfig(process.env).databaseUrl);
const admin = 'admin@example.org';
const team = 'team@example.org';
const password = randomUUID();
const config = {
  secret: randomUUID(),
  baseUrl: 'http://127.0.0.1:3100',
  googleClientId: 'test',
  googleClientSecret: 'test',
  adminEmails: [admin],
};
const local = { ...config, localLoginPassword: password };
const auth = createAuth(db, local, [team]);

function post(instance: Auth, email: string, value: string, action = 'sign-in') {
  return instance.handler(
    new Request(`${config.baseUrl}/api/auth/${action}/email`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: config.baseUrl },
      body: JSON.stringify({ email, password: value, name: 'Test' }),
    }),
  );
}

beforeAll(async () => {
  // Bestehende Konten behalten ihre Identität und die Verknüpfung mit Google.
  const { internalAdapter } = await auth.$context;
  const user = await internalAdapter.createUser(
    { name: 'Test', email: admin, emailVerified: true },
    { method: 'oauth' },
  );
  await internalAdapter.linkAccount({ providerId: 'google', accountId: 'test', userId: user.id });
  await ensureLocalAccounts(auth, local, [team]);
});

afterAll(async () => {
  await db.orm.delete(authUser);
  await db.close();
});

it.each([
  [admin, '/admin', '/heroes/admin'],
  [team, '/heroes/admin', '/admin'],
] as const)('die Sitzung von %s öffnet nur %s', async (email, allowed, denied) => {
  const response = await post(auth, email, password);
  expect(response.status).toBe(200);
  const headers = new Headers({ cookie: response.headers.get('set-cookie')?.split(';')[0] ?? '' });
  const load = () => ({ auth, emails: { admin: [admin], heroes: [team] } });
  expect(await checkAccess(allowed, headers, load)).toMatchObject({ kind: 'allowed', account: { email } });
  expect(await checkAccess(denied, headers, load)).toMatchObject({ kind: 'denied' });
});

it('lehnt falsche und unbekannte Angaben gleich ab und protokolliert ohne Adresse', async () => {
  const info = vi.spyOn(log, 'info');
  try {
    const wrong = await post(auth, admin, 'falsch');
    const unknown = await post(auth, 'fremd@example.org', password);
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(await wrong.json()).toEqual(await unknown.json());
    expect(info).toHaveBeenCalledTimes(2);
    expect(JSON.stringify(info.mock.calls)).not.toContain('@');
    expect(JSON.stringify(info.mock.calls)).not.toContain(password);
  } finally {
    info.mockRestore();
  }
});

it('verbietet die Registrierung', async () => {
  const response = await post(auth, 'fremd@example.org', password, 'sign-up');
  expect(response.status).toBe(400);
  expect(await response.json()).toMatchObject({ code: 'EMAIL_PASSWORD_SIGN_UP_DISABLED' });
});

it('schaltet die Anmeldung trotz vorhandenem Zugang ohne die Einstellung ab', async () => {
  expect((await post(createAuth(db, config), admin, password)).status).toBe(400);
});

it('verweigert auch einem früher erlaubten Konto eine neue Sitzung', async () => {
  const restricted = createAuth(db, local);
  const response = await post(restricted, team, password);
  expect(response.status).toBe(401);
  expect(response.headers.has('set-cookie')).toBe(false);
  expect(await response.json()).toEqual(await (await post(restricted, admin, 'falsch')).json());
});

it('aktualisiert ein bestehendes Konto und speichert nur einen Hash je Adresse', async () => {
  const updated = { ...local, localLoginPassword: randomUUID() };
  const restarted = createAuth(db, updated, [admin]);
  await ensureLocalAccounts(restarted, updated, [admin]);
  const { internalAdapter, password: hashing } = await restarted.$context;
  const record = await internalAdapter.findUserByEmail(admin, { includeAccounts: true });
  expect(record?.accounts).toContainEqual(expect.objectContaining({ providerId: 'google', accountId: 'test' }));
  const accounts = record?.accounts.filter((account) => account.providerId === 'credential');
  expect(accounts).toHaveLength(1);
  const hash = accounts?.[0]?.password ?? '';
  expect(hash).not.toBe(updated.localLoginPassword);
  expect(await hashing.verify({ hash, password: updated.localLoginPassword })).toBe(true);
  expect((await post(restarted, admin, password)).status).toBe(401);
  expect((await post(restarted, admin, updated.localLoginPassword)).status).toBe(200);
});
