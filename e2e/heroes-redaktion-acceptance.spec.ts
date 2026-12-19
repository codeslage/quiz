// Abnahmetests Schritt 7 (AI Heroes), Teil 1: Zugriff, Kunde anlegen, Redaktion bearbeiten.
// Aufruf: pnpm exec playwright test heroes-redaktion-acceptance
import { expect, test, type Page } from '@playwright/test';
import {
  LIST,
  QUIZ_ADMIN,
  TEAM,
  countGroups,
  countVersions,
  login,
  makeEnv,
  must,
  openCustomer,
  realOptionValues,
  saveDraft,
  submitNewCustomer,
} from './heroes-redaktion-helpers.ts';

const env = makeEnv('2037-07-07');

test.describe.configure({ mode: 'serial' });
test.afterAll(() => env.cleanup());

test.describe('AK-26 Zugriff ohne Sitzung', () => {
  let id = '';
  test.beforeAll(async () => {
    id = await env.createCustomer(`${env.run} Zugriff`);
  });

  test('AK-26 ohne Sitzung wird die Kundenliste zum Login umgeleitet', async ({ page }) => {
    await page.goto(LIST);
    await expect(page).toHaveURL(/\/heroes\/admin\/login/);
  });

  test('AK-26 ohne Sitzung wird die Redaktion zum Login umgeleitet', async ({ page }) => {
    await page.goto(`${LIST}/${id}`);
    await expect(page).toHaveURL(/\/heroes\/admin\/login/);
    await expect(page.getByText(`${env.run} Zugriff`)).toHaveCount(0);
  });

  test('AK-26 Beratungsteam erreicht Kundenliste und Redaktion', async ({ page }) => {
    await login(page, TEAM);
    await page.goto('/heroes/admin');
    await page.getByRole('link', { name: 'Kunden' }).click();
    await expect(page).toHaveURL(new RegExp(`${LIST}$`));
    await page.getByRole('link', { name: `${env.run} Zugriff`, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`${LIST}/${id}$`));
  });
});

test.describe('AK-26 Zugriff als Quiz-Admin', () => {
  let id = '';
  test.beforeAll(async () => {
    id = await env.createCustomer(`${env.run} Admin-Zugriff`);
  });

  test('AK-26 Quiz-Admin wird von der Kundenliste zum Login umgeleitet', async ({ page }) => {
    await login(page, QUIZ_ADMIN);
    await page.goto(LIST);
    await expect(page).toHaveURL(/\/heroes\/admin\/login/);
  });

  test('AK-26 Quiz-Admin wird von der Redaktion zum Login umgeleitet', async ({ page }) => {
    await login(page, QUIZ_ADMIN);
    await page.goto(`${LIST}/${id}`);
    await expect(page).toHaveURL(/\/heroes\/admin\/login/);
    await expect(page.getByText(`${env.run} Admin-Zugriff`)).toHaveCount(0);
  });
});

// Abgelehnt heißt: Seite bleibt, Fehler sichtbar, nichts gespeichert.
async function expectRejected(page: Page, before: number): Promise<void> {
  await expect(page).toHaveURL(new RegExp(`${LIST}/?$`));
  const nativeInvalid = await page
    .getByLabel('Name des Kunden')
    .evaluate((el) => !(el as HTMLInputElement).validity.valid);
  if (!nativeInvalid) await expect(page.getByRole('alert').first()).toBeVisible();
  expect(await env.countCustomers()).toBe(before);
}

test.describe('AK-32 Kunde anlegen: ungültige Eingaben', () => {
  test.beforeEach(async ({ page }) => {
    await login(page, TEAM);
  });

  for (const [titel, name] of [
    ['leerer Kundenname', ''],
    ['Kundenname nur aus Leerzeichen', '     '],
    ['Kundenname mit 81 Zeichen', `${env.run} `.padEnd(81, 'a')],
  ] as const) {
    test(`AK-32 ${titel} wird abgelehnt`, async ({ page }) => {
      const before = await env.countCustomers();
      await submitNewCustomer(page, env, name);
      await expectRejected(page, before);
      if (name.length === 81) await expect(page.getByRole('link', { name })).toHaveCount(0);
    });
  }
});

test.describe('AK-32 Kunde anlegen: gültige Eingaben', () => {
  test.beforeEach(async ({ page }) => {
    await login(page, TEAM);
  });

  test('AK-32 Kundenname mit 1 Zeichen wird angelegt', async ({ page }) => {
    const before = await env.countCustomers();
    await submitNewCustomer(page, env, 'k');
    await expect.poll(() => env.countCustomers()).toBe(before + 1);
    await page.goto(LIST);
    await expect(page.getByText(env.endDate).first()).toBeVisible();
  });

  test('AK-32 Kundenname mit 80 Zeichen wird angelegt und in der Liste gezeigt', async ({ page }) => {
    const before = await env.countCustomers();
    const name = `${env.run} `.padEnd(80, 'b');
    await submitNewCustomer(page, env, name);
    await expect.poll(() => env.countCustomers()).toBe(before + 1);
    await page.goto(LIST);
    await expect(page.getByRole('link', { name: name.trim(), exact: true })).toBeVisible();
  });
});

test.describe('AK-27 Story bearbeiten', () => {
  let id = '';
  test.beforeAll(async () => {
    id = await env.createCustomer(`${env.run} Story`);
  });
  test.beforeEach(async ({ page }) => {
    await login(page, TEAM);
  });

  test('AK-27 die Redaktion zeigt alle Abschnitte', async ({ page }) => {
    await openCustomer(page, id);
    for (const name of ['Story', 'Missionen', 'Kontexte', 'Aufgaben', 'Rollen-Texte', 'Versionen']) {
      await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
    }
  });

  test('AK-27 Story-Felder bleiben nach Speichern und Neuladen erhalten', async ({ page }) => {
    await openCustomer(page, id);
    const werte = { Titel: `${env.run} Titel`, Einleitung: `${env.run} Einleitung`, Hinweis: `${env.run} Hinweis` };
    for (const [label, wert] of Object.entries(werte)) {
      await page.getByLabel(label, { exact: true }).first().fill(wert);
    }
    await saveDraft(page);
    await page.reload();
    for (const [label, wert] of Object.entries(werte)) {
      await expect(page.getByLabel(label, { exact: true }).first()).toHaveValue(wert);
    }
  });

  test('AK-27 ein unvollständiger Entwurf mit leeren Texten darf gespeichert werden', async ({ page }) => {
    const name = `${env.run} Leerer Entwurf`;
    await submitNewCustomer(page, env, name);
    await page.getByRole('link', { name, exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Story' })).toBeVisible();
    await saveDraft(page);
  });
});

test.describe('AK-27 neue Aufgabe zuordnen', () => {
  let id = '';
  test.beforeAll(async () => {
    id = await env.createCustomer(`${env.run} Aufgabe neu`);
  });
  test.beforeEach(async ({ page }) => {
    await login(page, TEAM);
  });

  test('AK-27 neue Aufgabe mit Mission, Rolle und Dimension bleibt nach Neuladen zugeordnet', async ({ page }) => {
    await openCustomer(page, id);
    const texts = page.getByLabel('Aufgabentext', { exact: true });
    const before = await texts.count();
    await page.getByRole('button', { name: 'Aufgabe hinzufügen' }).click();
    await expect(texts).toHaveCount(before + 1);

    const mission = page.getByLabel('Mission', { exact: true }).last();
    const role = page.getByLabel('Rolle', { exact: true }).last();
    const dimension = page.getByLabel('Dimension', { exact: true }).last();
    const missionValue = must((await realOptionValues(mission)).at(-1), 'Mission');
    const roleValues = await realOptionValues(role);
    expect(roleValues).toHaveLength(8);
    const roleValue = must(roleValues[3], 'Rolle');
    await mission.selectOption(missionValue);
    await role.selectOption(roleValue);
    await dimension.selectOption({ label: 'Erfahrung' });
    const dimensionValue = await dimension.inputValue();
    await texts.last().fill(`${env.run} neue Aufgabe`);
    const answers = page.getByLabel('Antwort', { exact: true });
    await answers.nth((await answers.count()) - 2).fill(`${env.run} Antwort`);
    await saveDraft(page);

    await page.reload();
    await expect(texts).toHaveCount(before + 1);
    await expect(texts.last()).toHaveValue(`${env.run} neue Aufgabe`);
    await expect(page.getByLabel('Mission', { exact: true }).last()).toHaveValue(missionValue);
    await expect(page.getByLabel('Rolle', { exact: true }).last()).toHaveValue(roleValue);
    await expect(page.getByLabel('Dimension', { exact: true }).last()).toHaveValue(dimensionValue);
  });
});

test.describe('AK-27 Aufgabenfelder und Hinweise', () => {
  let id = '';
  test.beforeAll(async () => {
    id = await env.createCustomer(`${env.run} Aufgabe Hinweise`);
  });
  test.beforeEach(async ({ page }) => {
    await login(page, TEAM);
  });

  test('AK-27 Dimension bietet genau Interesse, Erfahrung und Kompetenz', async ({ page }) => {
    await openCustomer(page, id);
    await page.getByRole('button', { name: 'Aufgabe hinzufügen' }).click();
    const labels = await page
      .getByLabel('Dimension', { exact: true })
      .last()
      .locator('option')
      .evaluateAll((os) => (os as HTMLOptionElement[]).filter((o) => o.value !== '').map((o) => o.label.trim()));
    expect(labels).toEqual(['Interesse', 'Erfahrung', 'Kompetenz']);
  });

  test('AK-27 Längenhinweis bei mehr als 80 Wörtern, Speichern bleibt möglich', async ({ page }) => {
    await openCustomer(page, id);
    const text = Array.from({ length: 81 }, (_, i) => `wort${i}`).join(' ');
    const field = page.getByLabel('Aufgabentext', { exact: true }).first();
    await field.fill('Kurz.');
    await expect(page.getByText(/80 Wörter/)).toHaveCount(0);
    await field.fill(text);
    await expect(page.getByText(/80 Wörter/).first()).toBeVisible();
    await saveDraft(page);
    await page.reload();
    await expect(page.getByLabel('Aufgabentext', { exact: true }).first()).toHaveValue(text);
  });

  test('AK-27 zweite Discovery-Aufgabe je Rolle und Dimension zeigt den Hinweis „48 Plätze belegt“', async ({
    page,
  }) => {
    await openCustomer(page, id);
    await page.getByRole('button', { name: 'Aufgabe hinzufügen' }).click();
    const role = page.getByLabel('Rolle', { exact: true }).last();
    await role.selectOption(must((await realOptionValues(role))[0], 'Rolle'));
    await page.getByLabel('Dimension', { exact: true }).last().selectOption({ label: 'Interesse' });
    await page.getByLabel('Mission', { exact: true }).last().selectOption({ label: 'Saisonstart' });
    await expect(page.getByText(/48 Plätze/).first()).toBeVisible();
  });
});

test.describe('AK-27 Entwurf ist nicht spielbar', () => {
  test('AK-27 Entwurf ohne Veröffentlichung hat keine Gruppe, keine Version und keinen Spiel-Link', async ({
    page,
  }) => {
    await login(page, TEAM);
    const id = await env.createCustomer(`${env.run} Entwurf`);
    await openCustomer(page, id);
    await expect(page.getByRole('link', { name: /spiel/i })).toHaveCount(0);
    await expect(page.locator('a[href*="/play"]')).toHaveCount(0);
    expect(await countGroups(id)).toBe(0);
    expect(await countVersions(id)).toBe(0);
  });
});
