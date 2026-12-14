import { eq } from 'drizzle-orm';
import { afterAll, describe, expect, it } from 'vitest';
import { createDb } from '../db/client.ts';
import { authUser } from '../db/schema.ts';
import { createAuth } from './auth.ts';
import { loadConfig } from './config.ts';

// AK-13: Andere oder unbestätigte Google-Konten werden gar nicht erst angelegt.
const db = createDb(loadConfig(process.env).databaseUrl);
const auth = createAuth(db, {
  secret: 'test-secret-mit-mindestens-32-zeichen!',
  baseUrl: 'http://127.0.0.1:3100',
  googleClientId: 'test',
  googleClientSecret: 'test',
  adminEmails: ['admin@example.org'],
});

afterAll(async () => {
  await db.orm.delete(authUser);
  await db.close();
});

describe('Anlegen von Konten', () => {
  it.each([
    ['fremdes Konto', 'fremd@example.org', true],
    ['unbestätigte Adresse', 'admin@example.org', false],
  ])('legt kein Konto an: %s', async (_, email, emailVerified) => {
    const ctx = await auth.$context;
    // Better Auth bricht das Anlegen ab und liefert null, wenn der Hook false zurückgibt.
    expect(await ctx.internalAdapter.createUser({ email, name: email, emailVerified }, { method: 'oauth' })).toBeNull();
    expect(await db.orm.select().from(authUser).where(eq(authUser.email, email))).toEqual([]);
  });
});
