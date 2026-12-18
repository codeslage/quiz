import { randomInt, randomUUID } from 'node:crypto';
import { eq, max } from 'drizzle-orm';
import type { Db } from '../../db/client.ts';
import { heroContentVersions } from '../../db/schema.ts';
import { HeroPublishable, type HeroTask, type PublishedContent } from '../../domain/heroes/content.ts';
import { ruleset } from '../../domain/heroes/ruleset.ts';

// Veröffentlichen eines Inhaltsstands (Plan „Endpunkte und Seiten“, ADR 0006, AK-7, AK-29). Neue Versionen werden
// nur angelegt, nie geändert. Der Aufrufer kann eine Transaktion übergeben.
type Executor = Pick<Db['orm'], 'select' | 'insert'>;
// Ganzzahl in [0, max); im Betrieb kryptografisch, im Test fest, damit die Mischung prüfbar ist.
type RandomInt = (max: number) => number;
type Issue = { path: PropertyKey[]; message: string };
type PublishResult = { ok: true; id: string; number: number } | { ok: false; issues: Issue[] };

// Fisher-Yates: Die Reihenfolge hängt nur von der Zufallsquelle ab, nie von der Stufe einer Option.
function shuffle<T>(items: readonly T[], random: RandomInt): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = random(i + 1);
    [result[i], result[j]] = [result[j]!, result[i]!];
  }
  return result;
}

const newIds = (items: readonly { id: string }[]) => new Map(items.map(({ id }) => [id, randomUUID()]));

function renamed(ids: Map<string, string>, id: string): string {
  const next = ids.get(id);
  // Nach HeroPublishable sind alle Bezüge gültig; fehlt einer, ist das ein Programmfehler.
  if (next === undefined) throw new Error('Bezug ohne neue ID beim Veröffentlichen');
  return next;
}

// Redaktionelle IDs (z. B. `coding-comp-1`, `best`) verraten Rolle und Bewertung; im Inhaltsstand stehen deshalb
// nur zufällige UUIDs, die Bezüge auf Missionen und Kontexte werden mitgezogen.
// Gemischt werden nur Kompetenz-Optionen, damit die beste Antwort keinen festen Platz hat. Interesse und Erfahrung
// sind Skalen („sehr gern“ … „eher nicht“) und behalten ihre Reihenfolge (Entscheidung des Inhabers, 2026-12-18).
function mixOptions(t: HeroTask, random: RandomInt): HeroTask['options'] {
  const options = t.options.map((o) => ({ ...o, id: randomUUID() }));
  return t.dimension === 'competence' ? shuffle(options, random) : options;
}

function anonymize(content: PublishedContent, random: RandomInt): PublishedContent {
  const missionIds = newIds(content.missions);
  const contextIds = newIds(content.contexts);
  const task = (t: HeroTask): HeroTask => ({
    ...t,
    id: randomUUID(),
    missionId: renamed(missionIds, t.missionId),
    ...(t.contextId === undefined ? {} : { contextId: renamed(contextIds, t.contextId) }),
    options: mixOptions(t, random),
  });
  return {
    ...content,
    missions: content.missions.map((m) => ({ ...m, id: renamed(missionIds, m.id) })),
    contexts: content.contexts.map((c) => ({ ...c, id: renamed(contextIds, c.id) })),
    tasks: content.tasks.map(task),
  };
}

// Erst das Regelwerk kopieren, dann prüfen (Review T-01, Befund 2): Ein Regelwerk im Entwurf zählt nie.
export async function publishContent(
  db: Executor,
  customerId: string,
  draft: unknown,
  random: RandomInt = randomInt,
): Promise<PublishResult> {
  const candidate = typeof draft === 'object' && draft !== null ? { ...draft, ruleset } : draft;
  const parsed = HeroPublishable.safeParse(candidate);
  if (!parsed.success) {
    return { ok: false, issues: parsed.error.issues.map(({ path, message }) => ({ path, message })) };
  }
  const content = anonymize({ ...parsed.data, ruleset }, random);
  const [last] = await db
    .select({ number: max(heroContentVersions.number) })
    .from(heroContentVersions)
    .where(eq(heroContentVersions.customerId, customerId));
  const number = (last?.number ?? 0) + 1;
  const [row] = await db
    .insert(heroContentVersions)
    .values({ customerId, number, content })
    .returning({ id: heroContentVersions.id });
  if (!row) throw new Error('Inhaltsstand wurde nicht angelegt');
  return { ok: true, id: row.id, number };
}
