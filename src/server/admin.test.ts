import { describe, expect, it } from 'vitest';
import { isAllowedAdmin } from './admin.ts';

// AK-13: nur Konten aus ADMIN_EMAILS, und nur mit bei Google bestätigter Adresse.
const allowed = ['admin@example.org'];

describe('isAllowedAdmin', () => {
  it('lässt das erlaubte, bestätigte Konto zu, ohne auf Groß- und Kleinschreibung zu achten', () => {
    expect(isAllowedAdmin({ email: 'ADMIN@example.org', emailVerified: true }, allowed)).toBe(true);
  });

  it('lehnt andere Konten ab', () => {
    expect(isAllowedAdmin({ email: 'fremd@example.org', emailVerified: true }, allowed)).toBe(false);
  });

  it('lehnt unbestätigte Adressen ab', () => {
    expect(isAllowedAdmin({ email: 'admin@example.org', emailVerified: false }, allowed)).toBe(false);
  });

  it('lehnt fehlende Konten ab', () => {
    expect(isAllowedAdmin(null, allowed)).toBe(false);
  });
});
