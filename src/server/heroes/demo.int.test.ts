import { readFileSync } from 'node:fs';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createDb } from '../../db/client.ts';
import { heroContentVersions, heroCustomers, heroGroups } from '../../db/schema.ts';
import { HeroDraft, HeroPublishable, type HeroContent } from '../../domain/heroes/content.ts';
import { ruleset } from '../../domain/heroes/ruleset.ts';
import { loadConfig } from '../config.ts';
import { changeGroup } from './groups.ts';
import { DEMO_LABEL, DEMO_PLAY_CODE, ensureHeroesDemo } from './demo.ts';

// T-13, AK-36: HEROES_DEMO legt beim Start Demo-Kunde, Inhaltsstand und Gruppe an, auch bei mehreren Starts genau
// einmal. Der Inhaltsstand trägt zufällige IDs und gemischte Optionen (AK-7) und eine Kopie des Regelwerks.
const { databaseUrl } = loadConfig(process.env);
const db = createDb(databaseUrl);
const seed = HeroDraft.parse(
  JSON.parse(readFileSync(new URL('../../../seed/ai-heroes-demo/content.json', import.meta.url), 'utf8')),
);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

// Feste Zufallsquelle (lineare Kongruenz), damit die Mischung im Test reproduzierbar ist.
function seededRandom(seedValue: number) {
  let state = seedValue;
  return (max: number) => {
    state = (state * 1_103_515_245 + 12_345) % 2_147_483_648;
    return state % max;
  };
}

async function removeDemo() {
  // Schutz: gelöscht wird nur in der Test-Datenbank.
  expect(new URL(databaseUrl).pathname).toMatch(/_test$/);
  const customers = await db.orm.select().from(heroCustomers).where(eq(heroCustomers.label, DEMO_LABEL));
  for (const { id } of customers) {
    await db.orm.delete(heroGroups).where(eq(heroGroups.customerId, id));
    await db.orm.delete(heroContentVersions).where(eq(heroContentVersions.customerId, id));
    await db.orm.delete(heroCustomers).where(eq(heroCustomers.id, id));
  }
}

async function demoContent(): Promise<HeroContent> {
  const [row] = await db.orm
    .select({ content: heroContentVersions.content })
    .from(heroGroups)
    .innerJoin(heroContentVersions, eq(heroContentVersions.id, heroGroups.contentVersionId))
    .where(eq(heroGroups.playCode, DEMO_PLAY_CODE));
  return HeroPublishable.parse(row?.content);
}

// Inhalt ohne IDs und ohne Reihenfolge der Optionen: Bezüge über Titel und Namen statt IDs.
function shape(content: HeroContent) {
  const missionOf = (missionId: string) => content.missions.find((m) => m.id === missionId)?.title;
  const contextOf = (contextId?: string) => content.contexts.find((c) => c.id === contextId)?.name;
  return content.tasks.map((t) => ({
    text: t.text,
    mission: missionOf(t.missionId),
    context: contextOf(t.contextId),
    options: t.options.map((o) => `${String(o.level)} ${o.text}`).sort(),
  }));
}

beforeAll(removeDemo);
afterAll(async () => {
  await removeDemo();
  await db.close();
});

describe('Demo-Modus', () => {
  it('zweimal starten ergibt genau einen Kunden, einen Inhaltsstand und eine Gruppe', async () => {
    await ensureHeroesDemo(db, seededRandom(1));
    await ensureHeroesDemo(db, seededRandom(2));
    const customers = await db.orm.select().from(heroCustomers).where(eq(heroCustomers.label, DEMO_LABEL));
    expect(customers).toHaveLength(1);
    const customerId = customers[0]!.id;
    const versions = await db.orm
      .select()
      .from(heroContentVersions)
      .where(eq(heroContentVersions.customerId, customerId));
    expect(versions.map((v) => v.number)).toEqual([1]);
    const groups = await db.orm.select().from(heroGroups).where(eq(heroGroups.customerId, customerId));
    expect(groups).toMatchObject([{ playCode: DEMO_PLAY_CODE, contentVersionId: versions[0]!.id, closedAt: null }]);
  });

  it('ersetzt alle redaktionellen IDs durch UUIDs und kopiert das Regelwerk', async () => {
    const content = await demoContent();
    expect(content.ruleset).toEqual(ruleset);
    const ids = [
      ...content.missions.map((m) => m.id),
      ...content.contexts.map((c) => c.id),
      ...content.tasks.flatMap((t) => [t.id, t.missionId, ...(t.contextId ? [t.contextId] : [])]),
      ...content.tasks.flatMap((t) => t.options.map((o) => o.id)),
    ];
    expect(ids.filter((id) => !UUID.test(id))).toEqual([]);
    const text = JSON.stringify(content);
    expect(text).not.toContain('coding-comp-1');
    expect(text).not.toContain('saisonstart');
  });

  it('behält Texte, Stufen und Bezüge des freigegebenen Inhalts', async () => {
    const content = await demoContent();
    expect(shape(content)).toEqual(shape(seed));
    expect(content.story).toEqual(seed.story);
    expect(content.roles).toEqual(seed.roles);
  });

  it('legt die Option mit Stufe 3 nicht auf eine feste Position', async () => {
    const content = await demoContent();
    const positions = content.tasks
      .filter((t) => t.dimension === 'competence')
      .map((t) => t.options.findIndex((o) => o.level === 3));
    expect(new Set(positions).size).toBeGreaterThan(1);
    const seedPositions = seed.tasks.map((t) => t.options.findIndex((o) => o.level === 3));
    expect(content.tasks.map((t) => t.options.findIndex((o) => o.level === 3))).not.toEqual(seedPositions);
  });
});

it('AK-30, AK-36: nach Linkwechsel erzeugt der nächste Start keinen zweiten Demo-Zugang', async () => {
  await ensureHeroesDemo(db);
  const [demo] = await db.orm.select().from(heroGroups).where(eq(heroGroups.playCode, DEMO_PLAY_CODE));
  expect(await changeGroup(db, demo!.customerId, { groupId: demo!.id })).toMatchObject({ ok: true });
  await ensureHeroesDemo(db);
  expect(await db.orm.select().from(heroGroups).where(eq(heroGroups.playCode, DEMO_PLAY_CODE))).toEqual([]);
  expect(await db.orm.select().from(heroCustomers).where(eq(heroCustomers.label, DEMO_LABEL))).toHaveLength(1);
});
