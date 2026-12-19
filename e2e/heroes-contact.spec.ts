import { expect, test } from '@playwright/test';
import { DEMO, demoContent, playToCard } from './heroes.ts';

test.use({ reducedMotion: 'reduce' });
// Gewählt sieht überall gleich aus: Limette wie eine gewählte Antwort im Spiel.
const LIME = 'rgb(226, 252, 88)';
for (const open of [false, true]) {
  test(
    'Freiwillige Einladung ohne Übermittlung – ' + (open ? 'offenes Profil' : 'mehrere Rollen'),
    async ({ page }) => {
      await page.goto(DEMO);
      await playToCard(page, ({ role }) => (open ? 0 : role === 'coding' ? 3 : role === 'prompt' ? 2 : 0));
      const requests: string[] = [];
      page.on('request', (r) => requests.push(r.url()));
      const invite = page.getByRole('region', { name: 'Wie geht es für dich weiter?' });
      await expect(invite).toContainText('Community');
      await expect(invite).toContainText('Mentoring');
      if (open) {
        await expect(page.locator('[data-hero-card]')).toContainText('Noch nicht genug Hinweise');
        await expect(page.locator('[data-role]')).toHaveCount(0);
        await expect(invite.getByRole('checkbox')).toHaveCount(0);
      } else {
        for (const name of [
          'Coding Hero – Ich möchte andere begleiten.',
          'Prompt Master – Ich wünsche mir Begleitung.',
        ]) {
          const wish = invite.getByRole('checkbox', { name });
          await expect(wish).not.toBeChecked();
          await wish.check();
          await expect(wish).toBeChecked();
          await wish.uncheck();
        }
        const coding = invite.getByRole('group', { name: /Coding Hero/ });
        const prompt = invite.getByRole('group', { name: /Prompting/ });
        await expect(invite).toContainText(demoContent.roles.find((r) => r.role === 'coding')!.offer);
        await coding.getByText('Ja, gern').click();
        await prompt.getByText('Heute nicht').click();
        await expect(coding.getByText('Ja, gern')).toHaveAttribute('aria-pressed', 'true');
        await expect(prompt.getByText('Heute nicht')).toHaveAttribute('aria-pressed', 'true');
        // Hover auf der anderen Wahl sieht nicht aus wie „gewählt“.
        const pressedBackground = await coding
          .getByText('Ja, gern')
          .evaluate((b) => getComputedStyle(b).backgroundColor);
        await coding.getByText('Heute nicht').hover();
        await expect(coding.getByText('Heute nicht')).not.toHaveCSS('background-color', pressedBackground);
        await expect(coding.getByText('Heute nicht')).not.toHaveCSS('background-color', LIME);
        await expect(coding.getByText('Ja, gern')).toHaveCSS('background-color', LIME);
      }
      const community = invite.getByRole('group', { name: 'Community und Mentoring' });
      await community.getByText('Ja, ich möchte mehr erfahren').click();
      await expect(invite).toContainText('Einwilligung');
      await community.getByText('Heute nicht').click();
      await expect(invite).toContainText('Deine Hero Card bleibt');
      await expect(page.locator('[data-hero-card]')).toBeVisible();
      await page.emulateMedia({ media: 'print' });
      await expect(invite).toBeHidden();
      expect(requests).toEqual([]);
    },
  );
}

// T-25 (AK-18): Das Formular erscheint erst nach „Ja“, verschwindet bei „Heute nicht“ mit erhaltenen Eingaben und
// zeigt eine Ablehnung des Servers an, ohne den Eingang zu bestätigen. Der Rest steht in den Abnahmetests
// (heroes-contact-acceptance.spec.ts).
test('Kontaktformular nur nach „Ja“, Eingaben bleiben, Ablehnung des Servers sichtbar', async ({ page }) => {
  await page.goto(DEMO);
  await playToCard(page, () => 0);
  const community = page.getByRole('group', { name: 'Community und Mentoring' });
  await community.getByText('Ja, ich möchte mehr erfahren').click();
  await page.getByLabel('Name').fill('Nora Beispiel');
  await community.getByText('Heute nicht').click();
  await expect(page.getByLabel('Name')).toHaveCount(0);
  await community.getByText('Ja, ich möchte mehr erfahren').click();
  await expect(page.getByLabel('Name')).toHaveValue('Nora Beispiel');

  await page.route('/api/heroes/contact', (route) =>
    route.fulfill({ status: 400, json: { error: 'Die Kontaktanfrage ist unvollständig oder ungültig.' } }),
  );
  await page.getByLabel('E-Mail').fill('nora@example.org');
  await page.getByLabel('Kontakt erlauben').check();
  await page.getByRole('button', { name: 'Kontaktanfrage senden' }).click();
  await expect(page.getByRole('alert')).toHaveText('Die Kontaktanfrage ist unvollständig oder ungültig.');
  await expect(page.getByText('Kontaktanfrage eingegangen')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Kontaktanfrage senden' })).toBeEnabled();
});
