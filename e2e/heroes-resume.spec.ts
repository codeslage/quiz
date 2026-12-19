import { expect, test } from '@playwright/test';
import { hashCode } from '../src/server/heroes/codes.ts';
import { withSql } from './db.ts';
import { chooseAnswer, DEMO, playToCard } from './heroes.ts';
import {
  RESUME_NOTICE,
  RETURNING,
  START,
  currentHeading,
  expectFirstPlaySent,
  expectInvalidStart,
  expectResumedAt,
  findTask,
  resumeWithCode,
  optionFor,
  playUntil,
  roleRule,
  saveCode,
  startFirstGame,
} from './heroes-anspielen-helpers.ts';

test.use({ reducedMotion: 'reduce' });

test('AK-39: nach Löschung des Spielstands liefert ein Klick auf Speichern einen neuen Spielcode', async ({
  page,
  context,
}) => {
  await startFirstGame(page);
  const oldCode = (await saveCode(page)).replace('-', '');
  await playUntil(page, roleRule, { stopAt: 2 });
  const heading = await currentHeading(page);
  await withSql((sql) => sql`delete from hero_saved_games where code_hash = ${hashCode(oldCode)}`);

  const saves: unknown[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).pathname === '/api/heroes/save') saves.push(request.postDataJSON());
  });
  const newCode = await saveCode(page);
  expect(newCode.replace('-', '')).not.toBe(oldCode);
  expect(saves).toHaveLength(2);
  expect(saves[0]).toMatchObject({ saveCode: oldCode });
  expect(saves[1]).not.toHaveProperty('saveCode');
  expect(await saveCode(page)).toBe(newCode);

  const { page: resumed } = await resumeWithCode(context, newCode);
  await resumed.getByRole('button', { name: START }).click();
  await expectResumedAt(resumed, heading, 2);
});

test('AK-39: während einer Rückmeldung in Mission 2 speichern und nach der bestätigten Wahl fortsetzen', async ({
  page,
  context,
}) => {
  await startFirstGame(page);
  await playUntil(page, roleRule, { stopAt: 25 });
  const heading = await currentHeading(page);
  const option = optionFor(findTask(heading), 3);
  const confirmation = page.waitForRequest('/api/heroes/step');
  await chooseAnswer(page, option.text);
  await expect(page.locator('[data-feedback]')).toBeFocused();
  const code = await saveCode(page);
  await page.getByRole('button', { name: 'Weiter', exact: true }).click();
  await expect(page.locator('[data-progress]')).toHaveText('Frage 26 · Mission 2 von 3');
  const nextHeading = await currentHeading(page);
  const { page: resumed, stepBodies } = await resumeWithCode(context, `  ${code.toLowerCase()}  `);
  await expect(resumed.getByText(RESUME_NOTICE)).toBeFocused();
  await expect(resumed.locator('[data-privacy]')).toBeHidden();
  await expect(resumed.locator('[data-intro]')).toBeHidden();
  expect(stepBodies).toHaveLength(0);
  await resumed.getByRole('button', { name: START }).click();
  // AK-39: Wer während einer Rückmeldung speichert, setzt an der nächsten offenen Frage fort.
  await expectResumedAt(resumed, nextHeading, 26);
  expectFirstPlaySent(stepBodies, true);
  expect(stepBodies[0]).toMatchObject({ answers: (await confirmation).postDataJSON().answers });
  await expect(resumed.locator('[data-tag]')).toHaveText('Mission 02');
  await expect(resumed.locator('[data-task] h2')).toBeFocused();
  await expect(resumed.locator('[data-feedback]')).toHaveCount(0);
  expect(await saveCode(resumed)).toBe(code);
  const { page: next } = await resumeWithCode(context, code.replace('-', ''));
  await next.getByRole('button', { name: RETURNING }).click();
  await expectResumedAt(next, await currentHeading(resumed), 26);
  await expect(next.locator('[data-task] h2')).toBeFocused();
  await expect(next.locator('[data-feedback]')).toHaveCount(0);
});

for (const status of [400, 409]) {
  test(`AK-39: bei Ablehnung mit ${status} zurück zur Startseite`, async ({ page, context }) => {
    await startFirstGame(page);
    await playUntil(page, roleRule, { stopAt: 2 });
    const { page: resumed } = await resumeWithCode(context, await saveCode(page));
    await resumed.route('/api/heroes/step', (route) => route.fulfill({ status }));
    await resumed.getByRole('button', { name: START }).click();
    await expectInvalidStart(resumed);
    await expect(resumed.locator('[data-privacy]')).toBeVisible();
    await expect(resumed.locator('[data-intro]')).toBeVisible();
    await resumed.unroute('/api/heroes/step');
    await resumed.getByRole('button', { name: RETURNING }).click();
    await expect(resumed.locator('[data-progress]')).toHaveText('Frage 1 · Mission 1 von 3');
  });
}

test('AK-39: nach verlorener Abschlussantwort lässt sich kein Stand speichern', async ({ page }) => {
  await startFirstGame(page);
  // Ohne Kandidaten endet das Spiel mit der letzten Gegenprobe.
  await playUntil(page, () => 0, { stopAt: 32 });
  const task = findTask(await currentHeading(page));
  await page.route('/api/heroes/step', async (route) => {
    const response = await route.fetch();
    expect(await response.json()).toMatchObject({ kind: 'card' });
    await route.abort();
  });
  await chooseAnswer(page, optionFor(task, 0).text);
  await expect(page.getByRole('alert')).toContainText('Wir konnten den Abschluss nicht bestätigen');
  await expect(page.getByRole('button', { name: 'Stand speichern' })).toHaveCount(0);
});

// Kommt mit der Rückmeldung zur letzten Frage schon die Card, ist der Abschluss gebucht: kein „Stand speichern“
// (Review PR-11, AK-24). Bei allen anderen Rückmeldungen bleibt das Speichern möglich.
test('AK-39: Rückmeldung zur letzten Frage bietet kein „Stand speichern“', async ({ page }) => {
  const kinds: string[] = [];
  page.on('response', async (response) => {
    if (new URL(response.url()).pathname === '/api/heroes/step') kinds.push((await response.json()).kind);
  });
  const checked: string[] = [];
  await page.goto(DEMO);
  await playToCard(page, ({ role }) => (role === 'coding' ? 3 : 0), {
    onFeedback: async () => {
      await expect.poll(() => kinds.length).toBeGreaterThan(checked.length);
      const kind = kinds.at(-1)!;
      checked.push(kind);
      await expect(page.getByRole('button', { name: 'Stand speichern' })).toHaveCount(kind === 'card' ? 0 : 1);
    },
  });
  expect(checked.at(-1)).toBe('card');
});
