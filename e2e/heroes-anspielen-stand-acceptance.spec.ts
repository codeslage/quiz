import { test, expect, type Page } from '@playwright/test';
import { DEMO, playToCard } from './heroes.ts';
import {
  INVITATION,
  RETURNING,
  START,
  boxOf,
  currentHeading,
  escapeRegExp,
  expectInvalidStart,
  expectFirstPlaySent,
  expectNoLeak,
  expectResumedAt,
  finishAndReadCard,
  manipulate,
  openResumeLink,
  playUntil,
  recordRequests,
  roleRule,
  saveLink,
  settle,
  standOf,
  startFirstGame,
} from './heroes-anspielen-helpers.ts';

// Abnahmetests für Schritt 11 (T-41): Weiterspiel-Link, Einladung, Abschluss.

const LINK_WARNING = 'Der Link enthält deine bisherigen Antworten. Teile ihn nicht.';
// Bei roleRule empfiehlt die Card genau Coding (Hero) und Prompting (Rising).
const RECOMMENDED_ROLE_COUNT = 2;

async function expectRoleGroups(page: Page): Promise<void> {
  const region = page.getByRole('region', { name: INVITATION });
  await expect(region).toBeVisible();
  const roleGroups = region
    .getByRole('group')
    .filter({ has: page.getByRole('button', { name: 'Ja, gern', exact: true }) });
  await expect(roleGroups).toHaveCount(RECOMMENDED_ROLE_COUNT);
  for (let i = 0; i < RECOMMENDED_ROLE_COUNT; i++) {
    await expect(roleGroups.nth(i).getByRole('button', { name: 'Heute nicht', exact: true })).toBeVisible();
  }
  await expect(region.getByRole('button', { name: 'Heute nicht', exact: true })).toHaveCount(RECOMMENDED_ROLE_COUNT);
}

async function expectDoneState(page: Page): Promise<void> {
  const doneBlock = page.locator('[data-done]');
  await expect(doneBlock).toBeVisible();
  await expect(doneBlock.getByRole('heading', { name: 'Danke fürs Mitspielen!' })).toBeFocused();
  await expect(page.getByText('Du kannst diese Seite jetzt schließen.')).toBeVisible();
  await expect(page.locator('[data-hero-card]')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Hero Card drucken' })).toBeVisible();
  await expect(page.getByRole('region', { name: INVITATION })).not.toBeVisible();
}

test.use({ reducedMotion: 'reduce' });

test('AK-17: Einladung zeigt je Rolle Ja, gern und Heute nicht, Ankreuzfelder erst im Kontaktformular', async ({
  page,
}) => {
  await page.goto(DEMO);
  await playToCard(page, roleRule);
  await expect(page.locator('[data-hero-card]')).toBeVisible();
  await expectRoleGroups(page);
  const region = page.getByRole('region', { name: INVITATION });
  await expect(page.getByText('Ich möchte andere begleiten.')).toHaveCount(0);
  await expect(page.getByText('Ich wünsche mir Begleitung.')).toHaveCount(0);
  await expect(region.getByRole('checkbox')).toHaveCount(0);
  await region
    .getByRole('group', { name: 'Community und Mentoring' })
    .getByRole('button', { name: 'Ja, ich möchte mehr erfahren' })
    .click();
  await expect(page.getByRole('checkbox', { name: 'Begleitung anbieten' })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: 'Begleitung suchen' })).toBeVisible();
});

test('AK-39: Stand speichern fehlt auf der Startseite und erscheint während einer Aufgabe', async ({ page }) => {
  await page.goto(DEMO);
  await expect(page.getByRole('button', { name: START })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Stand speichern' })).toHaveCount(0);
  await page.getByRole('button', { name: START }).click();
  await currentHeading(page);
  await expect(page.getByRole('button', { name: 'Stand speichern' })).toBeVisible();
});

test('AK-39: ungültiger Stand „kaputt“ zeigt Hinweis und die normale Startseite', async ({ page }) => {
  await page.goto(`${DEMO}#s=kaputt`);
  await expectInvalidStart(page);
});

test('AK-39: manipulierter Stand zeigt Hinweis und die normale Startseite', async ({ page, context }) => {
  await startFirstGame(page);
  await playUntil(page, roleRule, { stopAt: 3 });
  const link = await saveLink(page);
  // Neue Seite, weil ein reiner Hash-Wechsel auf derselben Seite nicht neu lädt.
  const fresh = await context.newPage();
  await fresh.goto(manipulate(link));
  await expectInvalidStart(fresh);
});

test('AK-39: unbekannter Code mit gültigem Stand antwortet 404', async ({ page, context }) => {
  await startFirstGame(page);
  await playUntil(page, roleRule, { stopAt: 3 });
  const stand = standOf(await saveLink(page));
  const fresh = await context.newPage();
  const response = await fresh.goto(`/heroes/ZZZZZZZZZZ#s=${stand}`);
  expect(response?.status()).toBe(404);
});

test('AK-39: Weiterspiel-Link setzt in neuer Seite bei Frage 6 fort und ergibt dieselbe Hero Card', async ({
  page,
  context,
}) => {
  const seen = recordRequests(context);
  await startFirstGame(page);
  await playUntil(page, roleRule, { stopAt: 6 });
  const heading = await currentHeading(page);
  const link = await saveLink(page);
  const { page: resumed, stepBodies } = await openResumeLink(context, link);
  await resumed.getByRole('button', { name: RETURNING }).click();
  await expectResumedAt(resumed, heading, 6);
  const cardResumed = await finishAndReadCard(resumed, 6);
  const cardOriginal = await finishAndReadCard(page, 6);
  expect(cardResumed).toBe(cardOriginal);
  expectFirstPlaySent(stepBodies, false);
  expectNoLeak(seen, standOf(link));
});

test('AK-39 Fortsetzen mit „Ich spiele zum ersten Mal“ sendet firstPlay true', async ({ page, context }) => {
  await startFirstGame(page);
  await playUntil(page, roleRule, { stopAt: 6 });
  const heading = await currentHeading(page);
  const link = await saveLink(page);
  const { page: resumed, stepBodies } = await openResumeLink(context, link);
  await resumed.getByRole('button', { name: START }).click();
  await expectResumedAt(resumed, heading, 6);
  // Erst das Durchspielen löst sicher Step-Anfragen aus.
  await finishAndReadCard(resumed, 6);
  expectFirstPlaySent(stepBodies, true);
});

test('AK-40: Fertig zeigt Dank mit Fokus, behält die Hero Card und sendet nichts', async ({ page, context }) => {
  await page.goto(DEMO);
  await playToCard(page, roleRule);
  const invitation = page.getByRole('region', { name: INVITATION });
  const done = page.getByRole('button', { name: 'Fertig', exact: true });
  await expect(invitation).toBeVisible();
  await expect(done).toBeVisible();
  await expect(invitation.getByRole('button', { name: 'Fertig', exact: true })).toHaveCount(0);
  const invitationBox = await boxOf(invitation);
  expect((await boxOf(done)).y).toBeGreaterThanOrEqual(invitationBox.y + invitationBox.height - 1);
  const seen = recordRequests(context);
  await done.click();
  await expectDoneState(page);
  await settle(page);
  expect(seen).toEqual([]);
});

test.describe('Zwischenablage', () => {
  test.use({ permissions: ['clipboard-read', 'clipboard-write'] });

  test('AK-39: Weiterspiel-Link mit Warnung, schreibgeschütztem Feld und Kopierknopf, ohne Stand im Netz', async ({
    page,
    context,
  }) => {
    const seen = recordRequests(context);
    await startFirstGame(page);
    await playUntil(page, roleRule, { stopAt: 3 });
    const link = await saveLink(page);
    await expect(page.getByText(LINK_WARNING)).toBeVisible();
    await expect(page.getByLabel('Weiterspiel-Link')).not.toBeEditable();
    const origin = new URL(page.url()).origin;
    expect(link).toMatch(new RegExp(`^${escapeRegExp(origin + DEMO)}#s=.+$`));
    await page.getByRole('button', { name: 'Link kopieren' }).click();
    await expect(page.getByText('Link kopiert')).toBeVisible();
    const clipboard = await page.evaluate(() => navigator.clipboard.readText());
    expect(clipboard).toBe(link);
    expectNoLeak(seen, standOf(link));
  });
});
