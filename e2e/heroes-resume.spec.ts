import { expect, test } from '@playwright/test';
import { chooseAnswer } from './heroes.ts';
import {
  currentHeading,
  expectInvalidStart,
  expectResumedAt,
  findTask,
  optionFor,
  playUntil,
  roleRule,
  saveLink,
  startFirstGame,
} from './heroes-anspielen-helpers.ts';

test.use({ reducedMotion: 'reduce' });

test('AK-39: während einer Rückmeldung in Mission 2 speichern und mit bestätigter Wahl fortsetzen', async ({
  page,
  context,
}) => {
  await startFirstGame(page);
  await playUntil(page, roleRule, { stopAt: 25 });
  const heading = await currentHeading(page);
  const option = optionFor(findTask(heading), 3);
  await chooseAnswer(page, option.text);
  await expect(page.locator('[data-feedback]')).toBeFocused();
  const link = await saveLink(page);
  const resumed = await context.newPage();
  await resumed.goto(link);
  await expectResumedAt(resumed, heading, 25);
  await expect(resumed.locator('[data-tag]')).toHaveText('Mission 02');
  await expect(resumed.locator('[data-feedback]')).toBeFocused();
  await expect(resumed.getByRole('radio', { checked: true })).toContainText(option.text);
  await expect(resumed.getByRole('radio', { checked: true })).toBeDisabled();
  await resumed.getByRole('button', { name: 'Weiter', exact: true }).click();
  await expect(resumed.locator('[data-progress]')).toHaveText('Frage 26 · Mission 2 von 3');
  const next = await context.newPage();
  await next.goto(await saveLink(resumed));
  await expectResumedAt(next, await currentHeading(resumed), 26);
  await expect(next.locator('[data-feedback]')).toHaveCount(0);
});

for (const status of [400, 409]) {
  test(`AK-39: bei Ablehnung mit ${status} zurück zur Startseite`, async ({ page, context }) => {
    await startFirstGame(page);
    const link = await saveLink(page);
    const resumed = await context.newPage();
    await resumed.route('/api/heroes/step', (route) => route.fulfill({ status }));
    await resumed.goto(link);
    await expectInvalidStart(resumed);
    await resumed.unroute('/api/heroes/step');
    await resumed.getByRole('button', { name: 'Ich habe schon einmal gespielt' }).click();
    await expect(resumed.locator('[data-progress]')).toHaveText('Frage 1 · Mission 1 von 3');
  });
}
