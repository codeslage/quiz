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
