import { expect, test } from '@playwright/test';
import { insertQuiz, removeQuiz } from './db.ts';
import { best, playThrough, QUEST, quizContent } from './quest.ts';

test.afterAll(() => removeQuiz('e2e-nur-entwurf'));

// AK-1, AK-7: Start ohne Anmeldung, Hinweis zur Speicherung mit Link.
test('Startseite zeigt Einleitung, Hinweis zur Speicherung und Start', async ({ page }) => {
  await page.goto(QUEST);
  await expect(page.getByRole('heading', { level: 1, name: 'KI-Kompetenz-Quest' })).toBeVisible();
  const notice = page.locator('[data-privacy]');
  await expect(notice).toContainText('Was gespeichert wird');
  await expect(notice).toContainText('keine IP-Adresse');
  await expect(notice.getByRole('link', { name: 'Datenschutzerklärung' })).toHaveAttribute(
    'href',
    process.env.PRIVACY_URL ?? 'https://codeslage.de/datenschutz/',
  );
  await expect(page.getByRole('button', { name: 'Quiz starten' })).toBeVisible();
});

// AK-1, AK-14: Unbekannte Quizze und reine Entwürfe sind nicht spielbar.
test('unbekannte Quizze und Entwürfe antworten mit 404', async ({ page }) => {
  expect((await page.goto('/q/gibt-es-nicht'))?.status()).toBe(404);
  await expect(page.getByRole('heading', { name: 'Quiz nicht gefunden' })).toBeVisible();
  await insertQuiz('e2e-nur-entwurf', null);
  expect((await page.goto('/q/e2e-nur-entwurf'))?.status()).toBe(404);
});

// AK-2: Nach der Antwort gesperrt, beste und gewählte Antwort markiert, Erklärung sichtbar.
test('nach einer Antwort sind die Optionen gesperrt und markiert', async ({ page }) => {
  await page.goto(QUEST);
  const quiz = await quizContent(page);
  const first = quiz.questions[0]!;
  await page.getByRole('button', { name: 'Quiz starten' }).click();
  const options = page.locator('button.opt');
  await options.nth(0).click();
  for (const option of await options.all()) await expect(option).toBeDisabled();
  await expect(options.nth(best(first))).toHaveClass(/best/);
  await expect(options.nth(0)).toHaveClass(/miss/);
  await expect(page.locator('.fb')).toContainText('Daneben');
  await expect(page.locator('.fb')).toContainText(first.explanation);
});

// AK-1, AK-3: Bis zur Ergebnisseite durchspielen; Werte wie in der Original-Quest (Referenzfall „alles-beste“).
test('alles beste Antworten ergibt Meister mit allen Abzeichen', async ({ page }) => {
  await page.goto(QUEST);
  await playThrough(page, best);
  await expect(page.locator('[data-rank]')).toHaveText('Meister');
  await expect(page.locator('.xp')).toHaveText('700 XP · 100 % der möglichen Punkte · längste Serie 15×');
  await expect(page.locator('.card').first().locator('.row')).toHaveCount(5);
  await expect(page.getByRole('heading', { name: 'Abzeichen: 6 von 6' })).toBeVisible();
  await expect(page.locator('.tip')).toHaveText(/Alle Bereiche liegen bei mindestens 80 Prozent/);
  await expect(page.getByRole('img', { name: 'Netzdiagramm der Bereiche' })).toBeVisible();
  await expect(page.locator('main')).toContainText('Das ist eine Selbsteinschätzung zur Orientierung');
  await expect(page.locator('[data-compare]')).toContainText('aller Spielenden');
});

// AK-3: Referenzfall „gemischt“ mit Tipps für die zwei schwächsten Bereiche.
test('gemischte Antworten ergeben Entdecker mit zwei Tipps', async ({ page }) => {
  await page.goto(QUEST);
  await playThrough(page, (q, i) => i % q.answers.length);
  await expect(page.locator('[data-rank]')).toHaveText('Entdecker');
  await expect(page.locator('.xp')).toHaveText('180 XP · 40 % der möglichen Punkte · längste Serie 1×');
  await expect(page.locator('.tip b')).toHaveText(['Grundlagen:', 'Prüfen:']);
  await expect(page.locator('.bd.on')).toHaveCount(0);
});
