import { expect, test } from '@playwright/test';
import { chooseAnswer, DEMO } from './heroes.ts';

const endpoint = '/api/heroes/step';
const step = {
  kind: 'task',
  mission: { number: 1, title: 'Mission', intro: 'Einleitung' },
  task: {
    id: 'frage',
    text: 'Frage',
    options: [
      { id: 'ja', text: 'Ja' },
      { id: 'nein', text: 'Nein' },
    ],
  },
};

test('Ungültige Schritte mit HTTP 200 lassen den Start erneut zu', async ({ page }) => {
  const replies = [
    { kind: 'task' },
    { ...step, mission: { number: 1, title: 'Mission' } },
    { ...step, task: { ...step.task, options: [step.task.options[0], { text: 'Nein' }] } },
    { ...step, feedback: { verdict: 'good', better: 'Hinweis' } },
    { kind: 'card' },
    {
      kind: 'card',
      card: {
        contentVersion: '1',
        rulesetVersion: '1',
        notice: 'Orientierung, keine Beurteilung',
        profile: { kind: 'roles', roles: [{}] },
      },
    },
  ];
  let index = 0;
  await page.route(endpoint, (route) => route.fulfill({ json: replies[index++] ?? step }));
  await page.goto(DEMO);
  const start = page.getByRole('button', { name: 'Ich spiele zum ersten Mal' });
  for (let i = 0; i < replies.length; i++) {
    await start.click();
    await expect(start).toBeEnabled();
    await expect(page.getByRole('alert')).toContainText('Der nächste Schritt konnte nicht geladen werden');
  }
  await start.click();
  await expect(page.locator('[data-task] h2')).toBeFocused();
});

test('Erneut versuchen sendet die Antwort während des Wartens nur einmal', async ({ page }) => {
  const pending = Promise.withResolvers<void>();
  const requests: (string | null)[] = [];
  await page.route(endpoint, async (route) => {
    requests.push(route.request().postData());
    if (requests.length === 2) return route.fulfill({ json: { kind: 'card' } });
    if (requests.length > 2) await pending.promise;
    await route.fulfill({ json: step });
  });
  await page.goto(DEMO);
  await page.getByRole('button', { name: 'Ich spiele zum ersten Mal' }).click();
  await chooseAnswer(page, 'Ja');
  const retry = page.getByRole('button', { name: 'Erneut versuchen' });
  try {
    await retry.evaluate((button: HTMLButtonElement) => {
      button.click();
      button.click();
    });
    await expect(retry).toBeDisabled();
  } finally {
    pending.resolve();
  }
  await expect(page.locator('[data-task] h2')).toBeFocused();
  expect(requests).toHaveLength(3);
  expect(requests[2]).toBe(requests[1]);
});
