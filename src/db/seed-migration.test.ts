import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Die Seed-Migration enthält die Quest wörtlich; dieser Test hält sie mit seed/…/content.json gleich.
const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

describe('Seed-Migration der KI-Kompetenz-Quest', () => {
  it('enthält genau den Inhalt aus content.json, als Entwurf und als Version 1', () => {
    const sql = read('../../drizzle/0001_seed_ki_kompetenz_quest.sql');
    const literals = [...sql.matchAll(/\$quest\$([\s\S]*?)\$quest\$/g)].map((m) => JSON.parse(m[1] ?? ''));
    const content = JSON.parse(read('../../seed/ki-kompetenz-quest/content.json'));
    expect(literals).toEqual([content, content]);
  });
});
