import { readFileSync } from 'node:fs';
import { eq } from 'drizzle-orm';
import { afterAll, describe, expect, it } from 'vitest';
import { createDb } from '../db/client.ts';
import { runMigrations } from '../db/migrate.ts';
import { quizVersions, quizzes } from '../db/schema.ts';
import { PublishableContent } from '../domain/content.ts';
import { loadConfig } from './config.ts';

// AK-23 und AK-25: Die Quest ist nach den Migrationen als veröffentlichtes Quiz da, genau einmal.
const { databaseUrl } = loadConfig(process.env);
const db = createDb(databaseUrl);
const seedFile = new URL('../../seed/ki-kompetenz-quest/content.json', import.meta.url);
const migrationFile = new URL('../../drizzle/0001_seed_ki_kompetenz_quest.sql', import.meta.url);

async function questVersions() {
  return db.orm
    .select({ content: quizVersions.content, number: quizVersions.number })
    .from(quizVersions)
    .innerJoin(quizzes, eq(quizzes.id, quizVersions.quizId))
    .where(eq(quizzes.slug, 'ki-kompetenz-quest'));
}

afterAll(() => db.close());

describe('Seed der KI-Kompetenz-Quest', () => {
  it('liegt als Version 1 mit vollständigem, gültigem Inhalt vor', async () => {
    const versions = await questVersions();
    expect(versions.map((v) => v.number)).toEqual([1]);
    const content = PublishableContent.parse(versions[0]?.content);
    expect(content).toEqual(JSON.parse(readFileSync(seedFile, 'utf8')));
    expect(content.areas).toHaveLength(5);
    expect(content.questions).toHaveLength(15);
    expect(content.ranks.map((r) => r.name)).toEqual(['Starter', 'Entdecker', 'Profi', 'Meister']);
  });

  it('kommt nach endgültigem Löschen beim nächsten Start nicht zurück', async () => {
    // Schutz: gelöscht wird nur in der Test-Datenbank.
    expect(new URL(databaseUrl).pathname).toMatch(/_test$/);
    await db.orm.delete(quizzes).where(eq(quizzes.slug, 'ki-kompetenz-quest'));
    await runMigrations(databaseUrl);
    expect(await questVersions()).toEqual([]);
    // Zustand für folgende Tests wiederherstellen: dieselbe Seed-Anweisung noch einmal ausführen.
    await db.sql.unsafe(readFileSync(migrationFile, 'utf8'));
    expect(await questVersions()).toHaveLength(1);
  });
});
