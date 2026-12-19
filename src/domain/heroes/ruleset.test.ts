import { expect, test } from 'vitest';
import { meetsThreshold, roles, ruleset, type Level } from './ruleset.ts';

test('pilot covers eight distinct roles and separates rising and hero thresholds', () => {
  expect(roles).toHaveLength(8);
  expect(new Set(roles).size).toBe(8);
  expect(ruleset.version).toBe('1.0.0');
  expect(ruleset.R.num * ruleset.H.den).toBeLessThan(ruleset.H.num * ruleset.R.den);
  expect(roles.length * (ruleset.k + 3)).toBe(ruleset.max);
});

const cases: [keyof Pick<typeof ruleset, 'H' | 'R' | 'V'>, Level[], boolean][] = [
  ['H', [3, 3, 1], true],
  ['H', [3, 2, 2], true],
  ['H', [3, 3, 0], false],
  ['R', [2], true],
  ['R', [1], false],
  ['R', [2, 1], true],
  ['R', [1, 1], false],
  ['R', [2, 2, 1], true],
  ['R', [2, 1, 1], false],
  ['V', [2], true],
  ['V', [1], false],
  ['H', [], false],
];
test.each(cases)('%s for %j is %s', (key, levels, expected) => {
  expect(meetsThreshold(levels, ruleset[key])).toBe(expected);
});
