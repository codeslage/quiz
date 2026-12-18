import { expect, test, type Page } from '@playwright/test';
import type { HeroTask } from '../src/domain/heroes/content.ts';
import { DEMO, demoContent, playToCard, ROLE_NAMES } from './heroes.ts';
import { insertClosedGroup, removeGroup } from './heroes-db.ts';

const CLOSED = 'ZUGEMACHT2';
const NOT_FOUND = 'Diesen Spiel-Link gibt es nicht oder nicht mehr.';

test.afterAll(() => removeGroup(CLOSED));

// T-15, AK-1: Der Demo-Link startet ohne Anmeldung; vor dem Start stehen Story, Hinweis und Erstspiel-Frage.
test('Startseite zeigt Story, Hinweis mit Datenschutz-Link und die Erstspiel-Frage', async ({ page }) => {
  const response = await page.goto(DEMO);
  expect(response?.status()).toBe(200);
  await expect(page).toHaveURL(DEMO);
  await expect(page).toHaveTitle('AI Heroes');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(demoContent.story.title);
  await expect(page.locator('main')).toContainText(demoContent.story.intro);
  const notice = page.locator('[data-privacy]');
  await expect(notice).toContainText(demoContent.story.notice);
  for (const part of ['Was gespeichert wird', 'Wer was sieht', 'Wie lange']) await expect(notice).toContainText(part);
  await expect(notice.getByRole('link', { name: 'Datenschutzerklärung' })).toHaveAttribute(
    'href',
    process.env.PRIVACY_URL ?? 'https://codeslage.de/datenschutz/',
  );
  await expect(page.getByRole('group', { name: 'Spielst du zum ersten Mal?' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Ich spiele zum ersten Mal' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Ich habe schon einmal gespielt' })).toBeVisible();
});

test('falscher, ungültiger und geschlossener Code antworten mit 404', async ({ page }) => {
  await insertClosedGroup(CLOSED);
  for (const code of ['UNBEKANNT2', 'kaputt', CLOSED]) {
    expect((await page.goto(`/heroes/${code}`))?.status()).toBe(404);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Spiel-Link nicht gefunden');
    await expect(page.locator('main')).toContainText(NOT_FOUND);
    await expect(page.locator('[data-privacy]')).toHaveCount(0);
  }
});

// AK-24 (Vorbereitung für T-23): Die Antwort auf die Erstspiel-Frage geht mit jeder Schrittanfrage mit.
for (const [button, firstPlay] of [
  ['Ich spiele zum ersten Mal', true],
  ['Ich habe schon einmal gespielt', false],
] as const) {
  test(`„${button}“ sendet firstPlay ${firstPlay}`, async ({ page }) => {
    await page.goto(DEMO);
    const request = page.waitForRequest('/api/heroes/step');
    await page.getByRole('button', { name: button }).click();
    expect((await request).postDataJSON()).toMatchObject({ code: 'DEMOHEROES', firstPlay, answers: [] });
    await expect(page.locator('[data-task] h2')).toBeFocused();
  });
}

// Alle Texte aus dem Inhalt, längste zuerst; was danach übrig bleibt, schreibt die Seite selbst.
const contentTexts = [
  demoContent.story.title,
  demoContent.story.intro,
  demoContent.story.notice,
  ...demoContent.missions.flatMap((m) => [m.title, m.intro]),
  ...demoContent.tasks.flatMap((t) => [
    t.text,
    ...t.options.map((o) => o.text),
    ...(t.feedback ? [t.feedback.better, t.feedback.reason] : []),
  ]),
].sort((a, b) => b.length - a.length);
const pageOwnText = (text: string) => contentTexts.reduce((rest, part) => rest.split(part).join(' '), text);

const BLOCKED = /\b(Punkte?|XP|Rang|Ränge|Level|Bestenliste|Sekunden?)\b/i;
const editorialIds = demoContent.tasks.flatMap((t) => [t.id, ...t.options.map((o) => o.id)]);

// AK-2, AK-7: keine Spielmechanik mit Wertung oder Zeit, kein Rollenname, keine redaktionelle ID.
async function expectNeutral(page: Page): Promise<void> {
  await expect(page).toHaveTitle('AI Heroes');
  const text = await page.locator('body').innerText();
  expect(pageOwnText(text)).not.toMatch(BLOCKED);
  for (const name of ROLE_NAMES) expect(text).not.toContain(name);
  await expect(page.locator('[role=progressbar], progress, meter, [role=timer]')).toHaveCount(0);
  const html = await page.content();
  for (const id of editorialIds) expect(html).not.toContain(id);
  const tokens = await page.evaluate(() =>
    [...document.querySelectorAll('*')].flatMap((node) => [...node.attributes].flatMap((a) => a.value.split(/\s+/))),
  );
  expect(tokens).not.toContain('best');
}

// T-16, AK-2, AK-3, AK-7, AK-8: über alle Schritte bis zur Card.
test('das ganze Spiel bleibt neutral, zeigt Rückmeldungen und stellt die Discovery-Menge des Inhalts', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.goto(DEMO);
  await expectNeutral(page);
  const discoveryMission = demoContent.missions.find((m) => m.phase === 'discovery')!;
  const discovery: string[] = [];
  const played = await playToCard(page, () => 3, {
    onTask: async (task: HeroTask) => {
      await expectNeutral(page);
      const mission = await page.locator('[data-stage] h1').textContent();
      if (mission === discoveryMission.title) discovery.push(task.text);
    },
    onFeedback: async (task: HeroTask) => {
      const feedback = page.locator('[data-feedback]');
      await expect(feedback).toContainText(task.feedback!.better);
      await expect(feedback).toContainText(task.feedback!.reason);
      const text = await feedback.innerText();
      for (const name of ROLE_NAMES) expect(text).not.toContain(name);
      await expectNeutral(page);
    },
  });
  const expected = demoContent.tasks.filter((t) => t.missionId === discoveryMission.id).map((t) => t.text);
  expect(discovery.toSorted()).toEqual(expected.toSorted());
  expect(played.length).toBeLessThanOrEqual(48);
  await expect(page.locator('[data-hero-card] h2')).toBeFocused();
});

// Nach einer Antwort steht der Fokus auf „Weiter“ (nach einem Praxisfall) oder auf der nächsten Aufgabe.
const focusAfterAnswer = (page: Page, previous: string) =>
  page.evaluate((prev) => {
    const active = document.activeElement;
    if (active instanceof HTMLButtonElement && active.textContent === 'Weiter') return 'feedback';
    return active instanceof HTMLHeadingElement && active.textContent !== prev ? 'task' : '';
  }, previous);

// AK-37 (Grundlage, ausführlich in T-17): mit der Tastatur spielbar, Fokus springt auf die neue Aufgabe.
test('mit der Tastatur spielbar, nach einem Praxisfall weiter mit Enter', async ({ page }) => {
  await page.goto(DEMO);
  await page.getByRole('button', { name: 'Ich spiele zum ersten Mal' }).focus();
  await page.keyboard.press('Enter');
  const heading = page.locator('[data-task] h2');
  let feedbackSeen = false;
  for (let step = 0; step < 8 && !feedbackSeen; step++) {
    await expect(heading).toBeFocused();
    const before = (await heading.textContent()) ?? '';
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await expect.poll(() => focusAfterAnswer(page, before)).not.toBe('');
    if ((await focusAfterAnswer(page, before)) === 'feedback') {
      feedbackSeen = true;
      await page.keyboard.press('Enter');
      await expect.poll(() => focusAfterAnswer(page, before)).toBe('task');
    }
  }
  expect(feedbackSeen).toBe(true);
});
