import { expect, test } from '@playwright/test';
import {
  expectNoExecution,
  LIST,
  login,
  makeEnv,
  openCustomer,
  saveDraft,
  seedDraft,
  TEAM,
} from './heroes-redaktion-helpers.ts';

const env = makeEnv('2037-09-09');
test.afterAll(() => env.cleanup());
test.beforeEach(async ({ page }) => {
  await login(page, TEAM);
});

test('AK-27, AK-32 vom leeren Entwurf bis zur Kompetenzaufgabe, alle Texte bleiben Text', async ({ page }) => {
  const id = await env.createCustomer(env.run, {
    story: { title: '', intro: '', notice: '' },
    missions: [],
    contexts: [],
    tasks: [],
    roles: [],
  });
  await openCustomer(page, id);
  const add = (name: string) => page.getByRole('button', { name: `${name} hinzufügen`, exact: true }).click();
  await add('Mission');
  await page.getByLabel('Phase', { exact: true }).selectOption('validation');
  await add('Kontext');
  await add('Rollen-Text');
  await add('Aufgabe');
  await page.getByLabel('Dimension', { exact: true }).selectOption('competence');
  await page.getByLabel('Kontext', { exact: true }).selectOption({ index: 1 });
  await add('Option');
  const text = '</textarea><img src=x onerror="window.__xss=1">';
  const fields = page.locator('textarea, input[type="text"]');
  expect(await fields.count()).toBe(14);
  for (const field of await fields.all()) await field.fill(text);
  await saveDraft(page);
  await page.reload();
  await expectNoExecution(page);
  await expect(fields).toHaveCount(14);
  for (const field of await fields.all()) await expect(field).toHaveValue(text);
  await expect(page.getByLabel('Phase', { exact: true })).toHaveValue('validation');
  await expect(page.getByLabel('Kontext', { exact: true })).not.toHaveValue('');
});

test('AK-27, AK-28 Hinweise für Option und Rückmeldung, Veröffentlichungsgrund am Feld', async ({ page }) => {
  await openCustomer(page, await env.createCustomer(env.run));
  const answer = page.getByLabel('Antwort', { exact: true }).first();
  await answer.fill('Wort '.repeat(21));
  await expect(page.getByText(/20 Wörter/).first()).toBeVisible();
  await page.getByLabel('Warum', { exact: true }).filter({ visible: true }).first().fill('Wort '.repeat(41));
  await expect(page.getByText(/40 Wörter/).first()).toBeVisible();
  await answer.fill('');
  await page.getByRole('button', { name: 'Veröffentlichen' }).click();
  await expect(answer).toHaveAccessibleDescription(/darf nicht leer sein/);
  await expect(answer).toHaveAttribute('aria-invalid', 'true');
});

test.describe('Redaktion ohne Browser-Skript', () => {
  test.use({ javaScriptEnabled: false });
  test('AK-27 Aufgabe vor dem Speichern entfernen und Kompetenzfelder wechseln', async ({ page }) => {
    const id = await env.createCustomer(env.run);
    await openCustomer(page, id);
    const tasks = page.getByLabel('Aufgabentext', { exact: true });
    const count = await tasks.count();
    await page.getByRole('button', { name: 'Aufgabe hinzufügen' }).click();
    await expect(tasks).toHaveCount(count + 1);
    const feedback = page.getByLabel('Warum', { exact: true }).last();
    await expect(feedback).toBeHidden();
    await page.getByLabel('Dimension', { exact: true }).last().selectOption('competence');
    await expect(feedback).toBeVisible();
    await page.getByRole('button', { name: 'Aufgabe entfernen' }).last().click();
    await expect(tasks).toHaveCount(count);
    await saveDraft(page);
    await page.reload();
    await expect(tasks).toHaveCount(count);
  });
});

test('AK-28 ein Verweis auf eine unbekannte Mission bleibt bis zur Korrektur sichtbar', async ({ page }) => {
  const data = seedDraft();
  const task = data.tasks[0] as { missionId: string };
  task.missionId = 'fehlt';
  const id = await env.createCustomer(env.run, data);
  await openCustomer(page, id);
  const mission = page.getByLabel('Mission', { exact: true }).first();
  await expect(mission).toHaveValue('fehlt');
  await page.getByRole('button', { name: 'Veröffentlichen' }).click();
  await expect(mission).toHaveAccessibleDescription(/unbekannte Mission/);
  await expect(mission).toHaveValue('fehlt');
});

test('AK-27 eine abgelehnte Aktion nennt den Grund und behält die Eingaben', async ({ page }) => {
  const data = seedDraft();
  const id = await env.createCustomer(env.run, data);
  await openCustomer(page, id);
  const title = page.getByLabel('Titel', { exact: true }).first();
  await title.fill('Noch offen');
  // Ohne Skript lässt sich die Schaltfläche einer verwendeten Mission nicht auslösen: Anfrage von Hand senden.
  await page.evaluate(() => {
    const form = document.querySelector<HTMLFormElement>('form[data-editor]');
    const input = document.createElement('input');
    input.type = 'hidden';
    input.name = 'intent';
    input.value = 'remove.missions.0';
    form?.append(input);
    form?.submit();
  });
  const alert = page.getByRole('alert').filter({ hasText: 'wird noch in Aufgabe' });
  await expect(alert).toBeVisible();
  await expect(page.getByLabel('Titel', { exact: true }).first()).toHaveValue('Noch offen');
});

test('AK-32 ein Formular von fremder Herkunft wird abgewiesen, kein Kunde entsteht', async ({ page }) => {
  const before = await env.countCustomers();
  const response = await page.request.post(LIST, {
    headers: { origin: 'https://evil.example' },
    form: { label: 'Fremd', engagementEndsOn: env.endDate },
    maxRedirects: 0,
  });
  expect(response.status()).toBe(403);
  expect(await env.countCustomers()).toBe(before);
});
