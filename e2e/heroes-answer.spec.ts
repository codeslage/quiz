import { expect, test, type Locator, type Page } from '@playwright/test';
import { DEMO } from './heroes.ts';

// Zweistufige Antwort: Auswählen sendet nichts und lässt sich ändern, erst „Antwort bestätigen“ sendet genau eine
// Antwort. Der Server ist hier gestellt, damit Rückmeldung und Reihenfolge feststehen.
const endpoint = '/api/heroes/step';
const options = [
  { id: 'ja', text: 'Ja' },
  { id: 'nein', text: 'Nein' },
  { id: 'vielleicht', text: 'Vielleicht' },
];
const mission = { number: 1, title: 'Mission', intro: 'Einleitung' };
const step = (id: string, text: string) => ({ kind: 'task', mission, task: { id, text, options } });
// Die Rückmeldung gehört zur gerade beantworteten Aufgabe und kommt mit dem nächsten Schritt.
const replies = [
  step('frage', 'Erste Frage'),
  step('frage-2', 'Zweite Frage'),
  {
    ...step('frage-3', 'Dritte Frage'),
    feedback: { verdict: 'good', better: 'Erst prüfen, dann handeln.', reason: 'So fallen Fehler früh auf.' },
  },
];

type Body = { answers: { taskId: string; optionId: string }[] };

async function startMocked(page: Page): Promise<Body[]> {
  const bodies: Body[] = [];
  await page.route(endpoint, (route) => {
    bodies.push(route.request().postDataJSON() as Body);
    return route.fulfill({ json: replies[bodies.length - 1] ?? replies[0] });
  });
  await page.goto(DEMO);
  await page.getByRole('button', { name: 'Ich spiele zum ersten Mal' }).click();
  await expect(page.getByRole('heading', { name: 'Erste Frage' })).toBeFocused();
  return bodies;
}

const radio = (page: Page, name: string) => page.getByRole('radio', { name, exact: true });
const confirmButton = (page: Page) => page.getByRole('button', { name: 'Antwort bestätigen' });
const background = (locator: Locator) => locator.evaluate((node) => getComputedStyle(node).backgroundColor);

test('Auswahl sendet nichts, Wahl lässt sich ändern, Bestätigen sendet genau die zuletzt gewählte Option', async ({
  page,
}) => {
  const bodies = await startMocked(page);
  await expect(page.getByRole('radiogroup', { name: 'Erste Frage' })).toBeVisible();
  await expect(page.getByRole('radio', { checked: true })).toHaveCount(0);
  await expect(confirmButton(page)).toBeDisabled();

  await radio(page, 'Ja').click();
  await expect(radio(page, 'Ja')).toBeChecked();
  await expect(confirmButton(page)).toBeEnabled();
  await radio(page, 'Nein').click();
  await expect(radio(page, 'Ja')).not.toBeChecked();
  await expect(radio(page, 'Nein')).toBeChecked();
  await expect(page.locator('[data-feedback]')).toHaveCount(0);
  expect(bodies).toHaveLength(1);

  await confirmButton(page).click();
  await expect(page.getByRole('heading', { name: 'Zweite Frage' })).toBeFocused();
  expect(bodies).toHaveLength(2);
  expect(bodies[1]!.answers).toEqual([{ taskId: 'frage', optionId: 'nein' }]);
});

test('nach dem Bestätigen gesperrt, Wahl bleibt markiert, Rückmeldung erst jetzt und fokussiert', async ({ page }) => {
  const bodies = await startMocked(page);
  await radio(page, 'Ja').click();
  await confirmButton(page).click();
  await expect(page.getByRole('heading', { name: 'Zweite Frage' })).toBeFocused();
  await expect(page.locator('[data-feedback]')).toHaveCount(0);

  await radio(page, 'Vielleicht').click();
  await confirmButton(page).click();
  const feedback = page.locator('[data-feedback]');
  await expect(feedback).toContainText('Erst prüfen, dann handeln.');
  // Fokus auf dem Anfang der Rückmeldung, damit Screenreader sie vorlesen (Review Sol).
  await expect(feedback).toBeFocused();
  await expect(confirmButton(page)).toHaveCount(0);
  for (const radioOption of await page.getByRole('radio').all()) await expect(radioOption).toBeDisabled();
  const chosen = page.getByRole('radio', { name: 'Vielleicht (deine Wahl)' });
  await expect(chosen).toBeChecked();
  await radio(page, 'Ja').click({ force: true });
  await expect(chosen).toBeChecked();
  expect(bodies).toHaveLength(3);
  expect(bodies[2]!.answers.at(-1)).toEqual({ taskId: 'frage-2', optionId: 'vielleicht' });

  await page.getByRole('button', { name: 'Weiter', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Dritte Frage' })).toBeFocused();
  await expect(page.getByRole('radio', { checked: true })).toHaveCount(0);
  await expect(confirmButton(page)).toBeDisabled();
  expect(bodies).toHaveLength(3);
});

test('Tastatur: Tab in die Gruppe, Enter oder Leertaste wählt, Pfeiltasten wechseln, Tab zu „Antwort bestätigen“', async ({
  page,
}) => {
  const bodies = await startMocked(page);
  await page.keyboard.press('Tab');
  await expect(radio(page, 'Ja')).toBeFocused();
  await expect(radio(page, 'Ja')).not.toBeChecked();
  await page.keyboard.press('Enter');
  await expect(radio(page, 'Ja')).toBeChecked();
  for (const [key, name] of [
    ['ArrowDown', 'Nein'],
    ['ArrowRight', 'Vielleicht'],
    ['ArrowDown', 'Ja'],
    ['ArrowUp', 'Vielleicht'],
    ['ArrowLeft', 'Nein'],
  ] as const) {
    await page.keyboard.press(key);
    await expect(radio(page, name)).toBeFocused();
    await expect(radio(page, name)).toBeChecked();
  }
  await page.keyboard.press('Tab');
  await expect(confirmButton(page)).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(radio(page, 'Nein')).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Space');
  await expect(radio(page, 'Vielleicht')).toBeChecked();
  expect(bodies).toHaveLength(1);
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Zweite Frage' })).toBeFocused();
  expect(bodies[1]!.answers).toEqual([{ taskId: 'frage', optionId: 'vielleicht' }]);
});

test('Hover und Fokus sehen anders aus als die Auswahl, auch unter dem Mauszeiger bei einer neuen Aufgabe', async ({
  page,
}) => {
  await startMocked(page);
  await page.keyboard.press('Tab');
  await expect(radio(page, 'Ja')).toBeFocused();
  const focused = await background(radio(page, 'Ja'));
  await radio(page, 'Nein').hover();
  const hovered = await background(radio(page, 'Nein'));
  await radio(page, 'Nein').click();
  const chosen = await background(radio(page, 'Nein'));
  expect(focused).not.toBe(chosen);
  expect(hovered).not.toBe(chosen);
  await confirmButton(page).click();
  await expect(page.getByRole('heading', { name: 'Zweite Frage' })).toBeFocused();
  await radio(page, 'Nein').hover();
  expect(await background(radio(page, 'Nein'))).toBe(hovered);
});

test('ein weiteres Enter nach dem Bestätigen überspringt die Rückmeldung nicht', async ({ page }) => {
  const bodies = await startMocked(page);
  await radio(page, 'Ja').click();
  await confirmButton(page).click();
  await expect(page.getByRole('heading', { name: 'Zweite Frage' })).toBeFocused();
  await radio(page, 'Vielleicht').focus();
  await page.keyboard.press('Space');
  await page.keyboard.press('Tab');
  await expect(confirmButton(page)).toBeFocused();
  // Ein gehaltenes Enter erzeugt weitere Tastendrücke; sie dürfen „Weiter“ nicht auslösen.
  await page.keyboard.press('Enter');
  const feedback = page.locator('[data-feedback]');
  await expect(feedback).toBeFocused();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await expect(feedback).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Dritte Frage' })).toHaveCount(0);
  expect(bodies).toHaveLength(3);
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Weiter', exact: true })).toBeFocused();
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`Fokuskontur ist im ${colorScheme === 'light' ? 'hellen' : 'dunklen'} Modus nicht limettengrün`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme });
    await startMocked(page);
    await page.keyboard.press('Tab');
    await expect(radio(page, 'Ja')).toBeFocused();
    const outline = await radio(page, 'Ja').evaluate((node) => getComputedStyle(node).outlineColor);
    expect(outline).not.toBe('rgb(226, 252, 88)');
  });
}
