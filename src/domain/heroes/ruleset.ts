export const roles = [
  'automation',
  'coding',
  'process',
  'prompt',
  'data',
  'creative',
  'guardian',
  'ambassador',
] as const;
export type Role = (typeof roles)[number];
export const phases = ['discovery', 'exploration', 'validation'] as const;
export type Phase = (typeof phases)[number];
export const dimensions = ['interest', 'experience', 'competence'] as const;
export type Level = 0 | 1 | 2 | 3;
export type Fraction = Readonly<{ num: number; den: number }>;

export const ruleset = {
  version: '1.0.0',
  k: 3,
  H: { num: 3, den: 4 },
  V: { num: 2, den: 3 },
  I: { num: 2, den: 3 },
  R: { num: 1, den: 2 },
  max: 48,
} as const;

export function meetsThreshold(levels: readonly Level[], threshold: Fraction): boolean {
  if (levels.length === 0) return false;
  const sum = levels.reduce<number>((acc, level) => acc + level, 0);
  return sum * threshold.den >= threshold.num * 3 * levels.length;
}
