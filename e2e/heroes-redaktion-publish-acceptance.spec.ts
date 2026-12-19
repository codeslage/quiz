// Abnahmetests Schritt 7 (AI Heroes), Teil 2: Veröffentlichen, Versionen, Schutz vor Script.
// Aufruf: pnpm exec playwright test heroes-redaktion-publish-acceptance
import { expect, test } from '@playwright/test';
import {
  LIST,
  TEAM,
  countVersions,
  expectNoExecution,
  login,
  makeEnv,
  must,
  openCustomer,
  saveDraft,
  seedDraft,
  submitNewCustomer,
  versionsOf,
} from './heroes-redaktion-helpers.ts';

const env = makeEnv('2037-08-08');

test.describe.configure({ mode: 'serial' });
test.afterAll(() => env.cleanup());
test.beforeEach(async ({ page }) => {
  await login(page, TEAM);
});

test.describe('AK-28 Veröffentlichen mit ungültigem Inhaltsstand', () => {
  test('AK-28 leerer Entwurf eines neu angelegten Kunden wird mit Gründen abgelehnt', async ({ page }) => {
    const name = `${env.run} Leer`;
    await submitNewCustomer(page, env, name);
    await page.getByRole('link', { name, exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Versionen' })).toBeVisible();
    const id = must(page.url().split('/').pop(), 'Kunden-ID');

    await page.getByRole('button', { name: 'Veröffentlichen' }).click();
    await expect(page.getByRole('alert').first()).toBeVisible();
    await expect(page.getByRole('alert').first()).not.toHaveText('');
    await expect(page.getByText(/Version \d+ veröffentlicht/)).toHaveCount(0);
    expect(await countVersions(id)).toBe(0);
  });

  test('AK-28 Entwurf mit nur 47 Aufgaben (Discovery unausgewogen) wird mit Grund abgelehnt', async ({ page }) => {
    const draft = seedDraft();
    expect(draft.tasks).toHaveLength(48);
    draft.tasks.shift();
    const id = await env.createCustomer(`${env.run} Unausgewogen`, draft);
    await openCustomer(page, id);
    await page.getByRole('button', { name: 'Veröffentlichen' }).click();
    await expect(page.getByRole('alert').first()).toBeVisible();
    await expect(page.getByText(/Version \d+ veröffentlicht/)).toHaveCount(0);
    expect(await countVersions(id)).toBe(0);
  });
});

test.describe('AK-29 Veröffentlichen erzeugt neue Inhaltsstände', () => {
  test('AK-29 gültiger Entwurf ergibt Version 1, erneut Version 2, Version 1 bleibt unverändert', async ({ page }) => {
    const id = await env.createCustomer(`${env.run} Zweimal`);
    await openCustomer(page, id);

    await page.getByRole('button', { name: 'Veröffentlichen' }).click();
    await expect(page.getByText('Version 1 veröffentlicht')).toBeVisible();
    const first = await versionsOf(id);
    expect(first.map((v) => v.number)).toEqual([1]);

    await page.getByRole('button', { name: 'Veröffentlichen' }).click();
    await expect(page.getByText('Version 2 veröffentlicht')).toBeVisible();
    const both = await versionsOf(id);
    expect(both.map((v) => v.number)).toEqual([1, 2]);
    expect(must(both[0]).content).toBe(must(first[0]).content);
    expect(must(both[0]).published).toBe(must(first[0]).published);

    await page.reload();
    await expect(page.getByText(/Version 1\b/).first()).toBeVisible();
    await expect(page.getByText(/Version 2\b/).first()).toBeVisible();
  });

  test('AK-29 es gibt keine Funktion zum Ändern oder Löschen einer Version', async ({ page }) => {
    const id = await env.createCustomer(`${env.run} Ohne Löschen`);
    await openCustomer(page, id);
    await page.getByRole('button', { name: 'Veröffentlichen' }).click();
    await expect(page.getByText('Version 1 veröffentlicht')).toBeVisible();
    const aktionen = 'löschen|ändern|bearbeiten|entfernen';
    const verboten = new RegExp(`Version.*(${aktionen})|(${aktionen}).*Version`, 'i');
    await expect(page.getByRole('button', { name: verboten })).toHaveCount(0);
    await expect(page.getByRole('link', { name: verboten })).toHaveCount(0);
  });

  test('AK-29 spätere Änderung am Entwurf verändert die Version nicht', async ({ page }) => {
    const id = await env.createCustomer(`${env.run} Festgehalten`);
    await openCustomer(page, id);
    await page.getByRole('button', { name: 'Veröffentlichen' }).click();
    await expect(page.getByText('Version 1 veröffentlicht')).toBeVisible();
    const before = await versionsOf(id);

    await page.getByLabel('Titel', { exact: true }).first().fill(`${env.run} nach Version 1 geändert`);
    await saveDraft(page);

    const after = await versionsOf(id);
    expect(after).toEqual(before);
  });
});

const nutzlasten = ['<img src=x onerror="window.__xss=1">', '<script>window.__xss=1</script>'];

test.describe('AK-32 Kundenname als Text', () => {
  for (const nutzlast of nutzlasten) {
    test(`AK-32 Kundenname ${nutzlast} erscheint in Liste und Redaktion als Text`, async ({ page }) => {
      const name = `${env.run} ${nutzlast}`;
      expect(name.length).toBeLessThanOrEqual(80);
      await submitNewCustomer(page, env, name);
      await page.goto(LIST);
      await expect(page.getByRole('link', { name, exact: true })).toBeVisible();
      await expectNoExecution(page);
      await page.getByRole('link', { name, exact: true }).click();
      await expect(page.getByRole('heading', { name: 'Story' })).toBeVisible();
      await expectNoExecution(page);
    });
  }
});

test.describe('AK-32 Story-Titel und Aufgabentext als Text', () => {
  for (const [index, nutzlast] of nutzlasten.entries()) {
    test(`AK-32 Story-Titel und Aufgabentext ${nutzlast} bleiben nach Neuladen reiner Text`, async ({ page }) => {
      const id = await env.createCustomer(`${env.run} Skript ${index}`);
      await openCustomer(page, id);
      const text = `${env.run} ${nutzlast}`;
      await page.getByLabel('Titel', { exact: true }).first().fill(text);
      await page.getByLabel('Aufgabentext', { exact: true }).first().fill(text);
      await saveDraft(page);
      await expectNoExecution(page);

      await page.reload();
      await expect(page.getByLabel('Titel', { exact: true }).first()).toHaveValue(text);
      await expect(page.getByLabel('Aufgabentext', { exact: true }).first()).toHaveValue(text);
      await expectNoExecution(page);
    });
  }
});
