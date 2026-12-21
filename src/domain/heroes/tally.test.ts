import { expect, it } from 'vitest';
import { dimensions, roles, type Level } from './ruleset.ts';
import { tally } from './tally.ts';
import { answer, testContent } from './test-content.ts';

it('zählt je Rolle und Dimension nur die gewählte Discovery-Stufe (AK-21, AK-33)', () => {
  const content = testContent();
  const expected = roles.flatMap((role, i) =>
    dimensions.map((dimension, j) => ({ role, dimension, level: ((i + j) % 4) as Level })),
  );
  const discovery = expected.map(({ role, dimension, level }) => answer(`d-${role}-${dimension}`, level));
  const later = roles.flatMap((role) => [answer(`e-${role}-check`, 3), answer(`v-${role}`, 0)]);
  const cells = tally(content, [...later, ...discovery.reverse()]);
  expect(cells).toHaveLength(24);
  expect(cells).toEqual(expect.arrayContaining(expected));
});
