import { describe, expect, it } from 'vitest';
import { guardFor } from './admin-guard.ts';

// AK-13: alle /admin- und /api/admin-Wege brauchen die Anmeldung, nur die Anmeldeseite nicht.
describe('guardFor', () => {
  it.each(['/admin', '/admin/', '/admin/quizzes', '/api/admin', '/api/admin/quizzes/1/draft'])('schützt %s', (path) => {
    expect(guardFor(path)).toBe('admin');
  });

  it.each([
    '/admin/login',
    '/q/ki-kompetenz-quest',
    '/api/runs',
    '/api/auth/sign-in/social',
    '/administrator',
    '/health',
  ])('lässt %s offen', (path) => {
    expect(guardFor(path)).toBe('open');
  });
});

// AK-26, ADR 0005: Redaktion und Aktionen von AI Heroes nur für das Beratungsteam, die eigene Anmeldeseite offen.
describe('guardFor bei AI Heroes', () => {
  it.each([
    '/heroes/admin',
    '/heroes/admin/',
    '/heroes/admin/customers',
    '/api/heroes/admin',
    '/api/heroes/admin/contacts/1',
  ])('schützt %s für das Beratungsteam', (path) => {
    expect(guardFor(path)).toBe('heroes');
  });

  it.each(['/heroes/admin/login', '/heroes/admin/login/', '/heroes/demo', '/api/heroes/step', '/heroes/administrator'])(
    'lässt %s offen',
    (path) => {
      expect(guardFor(path)).toBe('open');
    },
  );
});
