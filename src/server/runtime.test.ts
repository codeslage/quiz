import { expect, it, vi } from 'vitest';
import { getRateLimiter } from './runtime.ts';

it('Quiz und AI Heroes haben getrennte Gruppengrenzen für dieselbe IP', () => {
  vi.stubEnv('PRIVACY_URL', 'https://example.org/');
  vi.stubEnv('RATE_LIMIT_GROUP', '1');
  vi.stubEnv('RATE_LIMIT_PUBLIC', '2');
  try {
    for (const kind of ['group', 'heroes', 'save', 'resume'] as const) {
      expect(getRateLimiter(kind).allow('workshop')).toBe(true);
      expect(getRateLimiter(kind).allow('workshop')).toBe(false);
    }
  } finally {
    vi.unstubAllEnvs();
  }
});
