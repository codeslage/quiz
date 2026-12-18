import { asc, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createDb } from '../../db/client.ts';
import { heroContentVersions, heroCustomers } from '../../db/schema.ts';
import { HeroPublishable, type HeroContent } from '../../domain/heroes/content.ts';
import { ruleset } from '../../domain/heroes/ruleset.ts';
import { testContent } from '../../domain/heroes/test-content.ts';
import { loadConfig } from '../config.ts';
import { publishContent } from './content.ts';

// T-13: Veröffentlichen kopiert das Regelwerk, prüft dann HeroPublishable und legt eine neue Version an
// (Review T-01, Befund 2; AK-28, AK-29).
const db = createDb(loadConfig(process.env).databaseUrl);
let customerId = '';

beforeAll(async () => {
  const [customer] = await db.orm
    .insert(heroCustomers)
    .values({ label: 'Test Veröffentlichen', engagementEndsOn: '2099-12-31' })
    .returning({ id: heroCustomers.id });
  customerId = customer!.id;
});

afterAll(async () => {
  await db.orm.delete(heroContentVersions).where(eq(heroContentVersions.customerId, customerId));
  await db.orm.delete(heroCustomers).where(eq(heroCustomers.id, customerId));
  await db.close();
});

const versions = () =>
  db.orm
    .select()
    .from(heroContentVersions)
    .where(eq(heroContentVersions.customerId, customerId))
    .orderBy(asc(heroContentVersions.number));

// Zufallsquellen für Fisher-Yates: „last“ lässt die Reihenfolge unverändert, „first“ verschiebt jede Option.
const last = (max: number) => max - 1;
const first = () => 0;

function draft(): HeroContent {
  const content: HeroContent = testContent();
  delete content.ruleset;
  return content;
}

describe('publishContent', () => {
  it('lehnt ungültigen Inhalt mit Pfad und Grund ab und speichert nichts', async () => {
    const invalid = { ...draft(), story: { title: '', intro: 'x', notice: 'x' } };
    const result = await publishContent(db.orm, customerId, invalid);
    expect(result).toEqual({ ok: false, issues: [{ path: ['story', 'title'], message: 'darf nicht leer sein' }] });
    expect(await versions()).toEqual([]);
  });

  it('kopiert erst das Regelwerk und prüft dann: ein abweichendes Regelwerk im Entwurf wird ersetzt', async () => {
    const result = await publishContent(db.orm, customerId, { ...draft(), ruleset: { ...ruleset, k: 1 } }, last);
    expect(result).toMatchObject({ ok: true, number: 1 });
    const [version] = await versions();
    expect(HeroPublishable.parse(version?.content).ruleset).toEqual(ruleset);
  });

  it('legt jede Veröffentlichung als neue Version an, ältere bleiben unverändert (AK-29)', async () => {
    const before = await versions();
    expect(await publishContent(db.orm, customerId, draft(), last)).toMatchObject({ ok: true, number: 2 });
    const after = await versions();
    expect(after.map((v) => v.number)).toEqual([1, 2]);
    expect(after[0]).toEqual(before[0]);
  });

  it('mischt nur Kompetenz-Optionen, nach der Zufallsquelle statt nach der Bewertung; Skalen bleiben fest', async () => {
    const position = async (random: (max: number) => number) => {
      const result = await publishContent(db.orm, customerId, draft(), random);
      if (!result.ok) throw new Error('Veröffentlichen fehlgeschlagen');
      const [row] = await db.orm.select().from(heroContentVersions).where(eq(heroContentVersions.id, result.id));
      const content = HeroPublishable.parse(row?.content);
      const levels = (competence: boolean) =>
        content.tasks
          .filter((t) => (t.dimension === 'competence') === competence)
          .map((t) => String(t.options.map((o) => o.level)));
      return { competence: new Set(levels(true)), scales: new Set(levels(false)) };
    };
    // Im Testinhalt stehen die Stufen 3, 2, 1, 0; „first“ ergibt je Kompetenzaufgabe dieselbe Drehung.
    expect(await position(last)).toEqual({ competence: new Set(['3,2,1,0']), scales: new Set(['3,2,1,0']) });
    // Interesse und Erfahrung sind Skalen („sehr gern“ … „eher nicht“), ihre Reihenfolge bleibt (Entscheidung Inhaber).
    expect(await position(first)).toEqual({ competence: new Set(['2,1,0,3']), scales: new Set(['3,2,1,0']) });
  });
});
