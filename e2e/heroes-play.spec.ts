import { expect, test, type Page } from '@playwright/test';
import type { HeroTask } from '../src/domain/heroes/content.ts';
import { roles, type Role } from '../src/domain/heroes/ruleset.ts';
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
      // Jede Aufgabe gleich: nichts vorausgewählt, Bestätigen erst nach einer Wahl, Rückmeldung erst danach.
      await expect(page.getByRole('radiogroup', { name: task.text })).toBeVisible();
      await expect(page.getByRole('radio', { checked: true })).toHaveCount(0);
      await expect(page.getByRole('button', { name: 'Antwort bestätigen' })).toBeDisabled();
      await expect(page.locator('[data-feedback]')).toHaveCount(0);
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

// Nach einer Antwort steht der Fokus auf der Rückmeldung (nach einem Praxisfall) oder auf der nächsten Aufgabe.
const focusAfterAnswer = (page: Page, previous: string) =>
  page.evaluate((prev) => {
    const active = document.activeElement;
    if (active instanceof HTMLElement && active.hasAttribute('data-feedback')) return 'feedback';
    return active instanceof HTMLHeadingElement && active.textContent !== prev ? 'task' : '';
  }, previous);

// AK-37 (Grundlage, ausführlich in T-17): mit der Tastatur spielbar, Fokus springt auf die neue Aufgabe.
test('mit der Tastatur spielbar: Enter wählt, Enter auf „Antwort bestätigen“ sendet, nach einem Praxisfall Tab und Enter auf „Weiter“', async ({
  page,
}) => {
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
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await expect.poll(() => focusAfterAnswer(page, before)).not.toBe('');
    if ((await focusAfterAnswer(page, before)) === 'feedback') {
      feedbackSeen = true;
      // Von der Rückmeldung per Tab zu „Weiter“, dann Enter.
      await page.keyboard.press('Tab');
      await page.keyboard.press('Enter');
      await expect.poll(() => focusAfterAnswer(page, before)).toBe('task');
    }
  }
  expect(feedbackSeen).toBe(true);
});

// T-18, AK-10, AK-14, AK-15. P3 aus reference-profiles.json.
test('P3 zeigt Hero und Rising gleichrangig und druckt die Card ohne Namen', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  test.setTimeout(120_000);
  await page.goto(DEMO);
  const requests: string[] = [];
  page.on('request', (request) => requests.push(new URL(request.url()).pathname));
  let promptCases = 0;
  const played = await playToCard(page, ({ role, dimension }) => {
    if (dimension === 'experience') return 0;
    if (role === 'coding') return 3;
    if (role !== 'prompt') return 0;
    if (dimension === 'interest') return 3;
    // Discovery, Gegenprobe, Vertiefung, Validation.
    return ([2, 2, 1, 0] as const)[promptCases++]!;
  });
  const card = page.locator('[data-hero-card]');
  await expect(card.locator('[data-role]')).toHaveCount(2);
  for (const [role, name, competence] of [
    ['coding', 'Coding Hero', 'bestätigt'],
    ['prompt', 'Rising · Prompt Master', 'im Aufbau'],
  ] as const) {
    const entry = card.locator(`[data-role="${role}"]`);
    await expect(entry.getByRole('heading', { level: 3 })).toHaveText(name);
    const { nextStep } = demoContent.roles.find((r) => r.role === role)!;
    await expect(entry.locator('dt')).toHaveText(['Kompetenz', 'Erfahrung', 'Interesse']);
    await expect(entry.locator('dd')).toHaveText([competence, 'noch nie', 'sehr gern']);
    await expect(entry.getByRole('heading', { name: 'Nächster Schritt' })).toBeVisible();
    await expect(entry).toContainText(nextStep);
  }
  await expect(card).toContainText(/Inhaltsstand\D*\d+/);
  await expect(card).toContainText(/Regelwerk\D*1\.0\.0/);
  await expect(card).toContainText('Orientierung, keine Beurteilung');
  // Nur Start und Antworten, auch während der Anzeige keine weitere Anfrage.
  expect(requests).toEqual(Array<string>(played.length + 1).fill('/api/heroes/step'));

  await page.emulateMedia({ media: 'print' });
  await expect(card).toBeVisible();
  for (const title of ['Deine Hero Card', 'Coding Hero', 'Rising · Prompt Master'])
    await expect(card.getByRole('heading', { name: title, exact: true })).toBeVisible();
  await expect(page.getByText('Hero Card drucken')).toBeHidden();
  expect(await page.locator('body').innerText()).not.toMatch(/\b(Vorname|Nachname|Name|Spielername)\b/i);
  await expect(page.locator('input:visible, textarea:visible')).toHaveCount(0);
});

test('P5 zeigt im offenen Profil alle Interessen und Angebote ohne Rollenzuweisung', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  test.setTimeout(120_000);
  await page.goto(DEMO);
  await playToCard(page, () => 1);
  const card = page.locator('[data-hero-card]');
  await expect(card).toContainText('Noch nicht genug Hinweise');
  await expect(card.locator('[data-role]')).toHaveCount(0);
  const interests = card.locator('[data-interest]');
  await expect(interests).toHaveCount(roles.length);
  for (const { offer } of demoContent.roles)
    await expect(interests.filter({ hasText: offer })).toContainText('eher weniger');
});

test('P6 zeigt nur die zweite Rolle der Rotation als Hero trotz Interesse an der ersten', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  test.setTimeout(120_000);
  await page.goto(DEMO);
  let first: Role | undefined;
  let second: Role | undefined;
  await playToCard(page, ({ role, dimension }) => {
    first ??= role;
    second ??= roles[(roles.indexOf(first) + 1) % roles.length]!;
    if (dimension === 'interest' && role === first) return 3;
    return dimension === 'competence' && role === second ? 3 : 0;
  });
  const entry = page.locator('[data-hero-card] [data-role]');
  await expect(entry).toHaveCount(1);
  await expect(entry).toHaveAttribute('data-role', second!);
  await expect(entry.locator('h3')).toHaveText(ROLE_NAMES[roles.indexOf(second!)]!);
  await expect(entry).toContainText('bestätigt');
});
