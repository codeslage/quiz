import { describe, expect, it } from 'vitest';
import { buildReport } from './report.ts';
import { roles } from './ruleset.ts';

type Role = (typeof roles)[number];
type Dimension = 'interest' | 'experience' | 'competence';
type Level = 0 | 1 | 2 | 3;
type Counts = readonly [number, number, number, number];
type Cell = { role: Role; dimension: Dimension; level: Level; count: number };

const dimensions: readonly Dimension[] = ['interest', 'experience', 'competence'];
const levels: readonly Level[] = [0, 1, 2, 3];

// Vier Zellen (Stufe 0 bis 3) für eine Zeile
function cellsOf(role: Role, dimension: Dimension, counts: Counts): Cell[] {
  return levels.map((level) => ({ role, dimension, level, count: counts[level] }));
}

function reportOf(cells: Cell[], firstPlays = 40) {
  const result = buildReport({ firstPlays, cells });
  if (result.kind !== 'report') throw new Error('Bericht erwartet');
  return result;
}

// Anteile der Zeile coding/interest bei den gegebenen Personenzahlen
function sharesFor(counts: Counts) {
  const report = reportOf(cellsOf('coding', 'interest', counts));
  const row = report.rows.find((r) => r.role === 'coding' && r.dimension === 'interest');
  if (!row) throw new Error('Zeile fehlt');
  return row.shares;
}

describe('AK-22 Mindestzahl an Erstspielen', () => {
  it('AK-22: 9 Erstspiele ergeben genau too-few ohne weitere Felder', () => {
    const result = buildReport({ firstPlays: 9, cells: [] });
    expect(result).toEqual({ kind: 'too-few' });
    expect(Object.keys(result)).toEqual(['kind']);
  });

  it('AK-22: too-few enthält weder Anzahl noch Werte, auch wenn Zellen vorliegen', () => {
    const cells = cellsOf('coding', 'interest', [5, 4, 0, 0]);
    const result = buildReport({ firstPlays: 9, cells });
    expect(result).toStrictEqual({ kind: 'too-few' });
    expect(JSON.stringify(result)).not.toContain('9');
  });

  it('AK-22: 0 Erstspiele ergeben too-few', () => {
    expect(buildReport({ firstPlays: 0, cells: [] })).toEqual({ kind: 'too-few' });
  });

  it('AK-22: 10 Erstspiele ergeben einen Bericht mit der Anzahl', () => {
    const result = buildReport({ firstPlays: 10, cells: [] });
    expect(result.kind).toBe('report');
    if (result.kind === 'report') expect(result.firstPlays).toBe(10);
  });

  it('AK-22: viele Erstspiele ergeben einen Bericht', () => {
    expect(buildReport({ firstPlays: 250, cells: [] }).kind).toBe('report');
  });
});

const examples: [Counts, (number | null)[]][] = [
  [
    [9, 1, 0, 0],
    [null, null, 0, 0],
  ],
  [
    [10, 0, 0, 0],
    [null, null, null, null],
  ],
  [
    [5, 5, 0, 0],
    [50, 50, 0, 0],
  ],
  [
    [6, 2, 2, 0],
    [null, null, null, 0],
  ],
];

const neighbours: [Counts, (number | null)[]][] = [
  [
    [10, 10, 3, 2],
    [40, 40, null, null],
  ],
  [
    [8, 8, 9, 1],
    [null, 30, 35, null],
  ],
  [
    [1, 5, 6, 7],
    [null, null, 30, 35],
  ],
  [
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ],
];

describe('AK-23 Beispiele und Unterdrückung', () => {
  it.each(examples)('AK-23: Beispiel %j ergibt %j', (counts, expected) => {
    expect(sharesFor(counts)).toEqual(expected);
  });

  it.each(neighbours)('AK-23: Nachbar-Unterdrückung und Gleichstand, Zeile %j ergibt %j', (counts, expected) => {
    expect(sharesFor(counts)).toEqual(expected);
  });

  it('AK-23: Unterdrückung gilt je Zeile und beeinflusst andere Zeilen nicht', () => {
    const cells = [...cellsOf('coding', 'interest', [9, 1, 0, 0]), ...cellsOf('coding', 'experience', [5, 5, 0, 0])];
    const rows = reportOf(cells).rows;
    const shares = (role: Role, dimension: Dimension) =>
      rows.find((r) => r.role === role && r.dimension === dimension)?.shares;
    expect(shares('coding', 'interest')).toEqual([null, null, 0, 0]);
    expect(shares('coding', 'experience')).toEqual([50, 50, 0, 0]);
    expect(shares('data', 'interest')).toEqual([0, 0, 0, 0]);
  });
});

describe('AK-23 Rundung', () => {
  it.each<[Counts, (number | null)[]]>([
    [
      [13, 7, 0, 0],
      [65, 35, 0, 0],
    ],
    [
      [5, 35, 0, 0],
      [15, 90, 0, 0],
    ],
    [
      [5, 195, 0, 0],
      [5, 100, 0, 0],
    ],
  ])('AK-23: Rundung auf 5, Gleichstand aufwärts, Zeile %j ergibt %j', (counts, expected) => {
    expect(sharesFor(counts)).toEqual(expected);
  });
});

describe('AK-21 Aufbau des Berichts', () => {
  it('AK-21: genau 24 Zeilen in der Reihenfolge Rolle mal Dimension', () => {
    const rows = reportOf([]).rows;
    const expected = roles.flatMap((role) => dimensions.map((dimension) => ({ role, dimension })));
    expect(rows).toHaveLength(24);
    expect(rows.map((r) => ({ role: r.role, dimension: r.dimension }))).toEqual(expected);
  });

  it('AK-21: jede Zeile hat nur role, dimension und shares mit vier Einträgen', () => {
    for (const row of reportOf([]).rows) {
      expect(Object.keys(row).sort()).toEqual(['dimension', 'role', 'shares']);
      expect(row.shares).toHaveLength(4);
      expect(dimensions).toContain(row.dimension);
    }
  });

  it('AK-21: der Bericht enthält nur kind, firstPlays und rows', () => {
    const result = reportOf([], 12);
    expect(Object.keys(result).sort()).toEqual(['firstPlays', 'kind', 'rows']);
    expect(result.firstPlays).toBe(12);
  });

  it('AK-21: fehlende Zellen zählen 0, Zellen einer Rolle ändern andere Zeilen nicht', () => {
    const rows = reportOf(cellsOf('guardian', 'competence', [5, 5, 0, 0])).rows;
    const guardian = rows.find((r) => r.role === 'guardian' && r.dimension === 'competence');
    expect(guardian?.shares).toEqual([50, 50, 0, 0]);
    const others = rows.filter((r) => !(r.role === 'guardian' && r.dimension === 'competence'));
    expect(others).toHaveLength(23);
    for (const row of others) expect(row.shares).toEqual([0, 0, 0, 0]);
  });
});
