import { expect, test } from '@playwright/test';

for (const [area, email] of [
  ['/admin', 'e2e-admin@example.org'],
  ['/heroes/admin', 'e2e-team@example.org'],
] as const) {
  test(`${area} zeigt das Formular nur bei aktivem lokalem Login`, async ({ page }) => {
    await page.goto(`${area}/login`);
    await expect(page.getByRole('button', { name: 'Mit Google anmelden' })).toBeVisible();
    const submit = page.getByRole('button', { name: 'Anmelden', exact: true });
    if (!process.env.E2E_LOCAL_LOGIN_PASSWORD) {
      await expect(page.locator('input[type=email], input[type=password]')).toHaveCount(0);
      await expect(submit).toHaveCount(0);
      return;
    }
    await page.getByLabel('E-Mail').fill(email);
    const password = page.getByLabel('Passwort');
    await expect(password).toHaveAttribute('type', 'password');
    await password.fill('falsch');
    await submit.click();
    await expect(page.getByRole('alert')).toHaveText('E-Mail oder Passwort ist falsch.');
    await password.fill(process.env.E2E_LOCAL_LOGIN_PASSWORD);
    await submit.click();
    await expect(page).toHaveURL(area);
    await expect(page.getByText(`Angemeldet als ${email}`)).toBeVisible();
  });
}
