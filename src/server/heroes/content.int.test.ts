import { asc, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createDb } from '../../db/client.ts';
import { heroContentVersions, heroCustomers } from '../../db/schema.ts';
import { HeroPublishable, type HeroContent } from '../../domain/heroes/content.ts';
import { ruleset } from '../../domain/heroes/ruleset.ts';
import { testContent } from '../../domain/heroes/test-content.ts';
import { loadConfig } from '../config.ts';
import { createCustomer, editCustomer, getCustomer, listCustomers } from './customers.ts';
import { publishContent } from './content.ts';

// T-13: Veröffentlichen kopiert das Regelwerk, prüft dann HeroPublishable und legt eine neue Version an
// (Review T-01, Befund 2; AK-28, AK-29).
const db = createDb(loadConfig(process.env).databaseUrl);
let customerId = '';
let editorId = '';
const fields = { label: 'Redaktion Test', engagementEndsOn: '2037-01-01' };

beforeAll(async () => {
  const [customer] = await db.orm
    .insert(heroCustomers)
    .values({ label: 'Test Veröffentlichen', engagementEndsOn: '2099-12-31' })
    .returning({ id: heroCustomers.id });
  customerId = customer!.id;
  const result = await createCustomer(db, fields);
  if (!result.ok) throw new Error('Kunde fehlt');
  editorId = result.id;
});

afterAll(async () => {
  await db.orm.delete(heroContentVersions).where(eq(heroContentVersions.customerId, customerId));
  await db.orm.delete(heroCustomers).where(eq(heroCustomers.id, customerId));
  if (editorId) {
    await db.orm.delete(heroContentVersions).where(eq(heroContentVersions.customerId, editorId));
    await db.orm.delete(heroCustomers).where(eq(heroCustomers.id, editorId));
  }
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

function formOf(content: HeroContent, intent: string) {
  const form = new FormData();
  form.set('intent', intent);
  function append(path: string, value: unknown) {
    if (value && typeof value === 'object') {
      for (const [key, child] of Object.entries(value)) append(`${path}.${key}`, child);
    } else form.set(path, String(value));
  }
  for (const [key, value] of Object.entries(content)) append(key, value);
  return form;
}

const blank = { story: { title: '', intro: '', notice: '' }, missions: [], contexts: [], tasks: [], roles: [] };

describe('Redaktion (AK-27, AK-32)', () => {
  it('lehnt ungültige Kunden ohne Eintrag ab', async () => {
    const before = await listCustomers(db);
    expect(await createCustomer(db, { ...fields, extra: true })).toMatchObject({ status: 400 });
    expect(await listCustomers(db)).toEqual(before);
  });

  it('legt einen Kunden mit leerem Entwurf und Beratungsende an', async () => {
    expect(await listCustomers(db)).toContainEqual({ ...fields, id: editorId });
    expect(await getCustomer(db, editorId)).toMatchObject({ draft: blank, versions: [] });
  });

  it('speichert einen unvollständigen Entwurf, aber keine ungültigen Änderungen', async () => {
    const data = draft();
    data.story.title = '';
    expect(await editCustomer(db, editorId, formOf(data, 'save'))).toMatchObject({ ok: true });
    for (const [name, value] of [
      ['tasks.0.options.1.level', '4'],
      ['story.title', 'x'.repeat(201)],
      ['extra', 'x'],
      ['tasks.1.__proto__', 'x'],
      ['intent', 'remove.unknown.0'],
      ['tasks.0.options.0.level', ''],
      ['story.title', 'a\0b'],
    ] as const) {
      const form = formOf(draft(), 'save');
      form.set(name, value);
      expect(await editCustomer(db, editorId, form)).toMatchObject({ status: 400 });
    }
    const duplicate = formOf(draft(), 'save');
    duplicate.append('story.title', 'doppelt');
    expect(await editCustomer(db, editorId, duplicate)).toMatchObject({ status: 400 });
    expect(await getCustomer(db, editorId)).toMatchObject({ draft: data, versions: [] });
  });

  it('lehnt unbekannte und ungültige Kunden-IDs ab', async () => {
    for (const id of ['unbekannt', '00000000-0000-4000-8000-000000000000']) {
      expect(await editCustomer(db, id, formOf(blank, 'save'))).toMatchObject({ status: 404 });
    }
  });
});

describe('Abgelehnte Aktionen im Formular (AK-27)', () => {
  it('lehnt eine abgelehnte Aktion mit Grund am Pfad ab und behält den Formularstand, ohne zu speichern', async () => {
    const before = await getCustomer(db, editorId);
    const data = draft();
    data.story.title = 'Noch offen';
    const missionIndex = data.missions.findIndex((m) => data.tasks.some((t) => t.missionId === m.id));
    const contextIndex = data.contexts.findIndex((c) => data.tasks.some((t) => t.contextId === c.id));
    expect(contextIndex).toBeGreaterThanOrEqual(0);
    for (const [intent, path, reason] of [
      [`remove.missions.${missionIndex}`, ['missions', missionIndex], /Mission.*Aufgabe \d+/],
      [`remove.contexts.${contextIndex}`, ['contexts', contextIndex], /Kontext.*Aufgabe \d+/],
    ] as const) {
      const result = await editCustomer(db, editorId, formOf(data, intent));
      expect(result).toMatchObject({ ok: false, status: 400, draft: data, issues: [{ path }] });
      if (result.ok) throw new Error('abgelehnt erwartet');
      expect(result.issues[0]?.message).toMatch(reason);
    }
    expect(await getCustomer(db, editorId)).toEqual(before);
  });
});

describe('Veröffentlichen im Formular (AK-28, AK-29)', () => {
  it('liefert Pfad und Grund, ohne den Entwurf oder Versionen zu ändern', async () => {
    const before = await getCustomer(db, editorId);
    const data = draft();
    data.tasks[0]!.options[0]!.text = '';
    expect(await editCustomer(db, editorId, formOf(data, 'publish'))).toMatchObject({
      status: 400,
      issues: [{ path: ['tasks', 0, 'options', 0, 'text'], message: 'darf nicht leer sein' }],
    });
    expect(await getCustomer(db, editorId)).toEqual(before);
  });

  it('speichert die Formularwerte und listet neue Versionen zuerst, auch bei gleichzeitigen Anfragen', async () => {
    const publish = () => editCustomer(db, editorId, formOf(draft(), 'publish'));
    expect(await publish()).toMatchObject({ ok: true, number: 1 });
    const rows = () =>
      db.orm
        .select()
        .from(heroContentVersions)
        .where(eq(heroContentVersions.customerId, editorId))
        .orderBy(asc(heroContentVersions.number));
    const [firstVersion] = await rows();
    const results = await Promise.all([publish(), publish()]);
    expect(results.every((result) => result.ok)).toBe(true);
    expect((await rows())[0]).toEqual(firstVersion);
    expect(await getCustomer(db, editorId)).toMatchObject({
      draft: draft(),
      versions: [{ number: 3 }, { number: 2 }, { number: 1 }],
    });
  });
});
