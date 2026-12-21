import { dimensions, roles } from './ruleset.ts';
import type { TallyCell } from './tally.ts';

type Cell = TallyCell & { readonly count: number };
const minimum = 5;
export const minimumFirstPlays = 10;

function sharesFor(cells: readonly Cell[]) {
  const counts = [0, 0, 0, 0];
  for (const cell of cells) counts[cell.level] = cell.count;
  const total = counts.reduce((sum, count) => sum + count, 0);
  const hidden = counts.reduce((sum, count) => (count < minimum ? sum + count : sum), 0);
  const visible = counts.map((count) => count >= minimum);

  // Eine zusätzliche Zelle reicht immer (mindestens fünf). indexOf bevorzugt die niedrigere Stufe.
  if (hidden > 0 && hidden < minimum) {
    const smallest = Math.min(...counts.filter((_, level) => visible[level]));
    if (smallest !== Infinity) visible[counts.indexOf(smallest)] = false;
  }
  if (visible.filter(Boolean).length === 1) return [null, null, null, null];
  return counts.map((count, level) => {
    if (count === 0) return 0;
    return visible[level] ? Math.round((count * 20) / total) * 5 : null;
  });
}

export function buildReport({ firstPlays, cells }: { firstPlays: number; cells: readonly Cell[] }) {
  if (firstPlays < minimumFirstPlays) return { kind: 'too-few' } as const;
  const rows = roles.flatMap((role) =>
    dimensions.map((dimension) => ({
      role,
      dimension,
      shares: sharesFor(cells.filter((cell) => cell.role === role && cell.dimension === dimension)),
    })),
  );
  return { kind: 'report', firstPlays, rows } as const;
}
