// Abnahmetests Schritt 8b: endgültiges Löschen einer Gruppe (AK-31).
import { expect, test } from '@playwright/test';
import {
  archiveGroup,
  cleanup,
  countGroupRows,
  createFixture,
  customerPath,
  deletePath,
  groupRow,
  loginAdmin,
  makeMarker,
  releaseGroup,
  statusOf,
  type Fixture,
} from './heroes-bericht-helpers.ts';

const CONFIRM = 'Löschen';
const WRONG_VALUES = ['', CONFIRM.toLowerCase(), CONFIRM.toUpperCase(), `${CONFIRM} bitte`];

const marker = makeMarker('deletion');
let main: Fixture;
let other: Fixture;
let managementPath = '';

test.describe.configure({ mode: 'serial' });

test.beforeAll(async () => {
  main = await createFixture(marker, 11, 12);
  other = await createFixture(marker, 12, 12);
});

test.afterAll(async () => {
  await cleanup(marker);
});

test.beforeEach(async ({ page }) => {
  await loginAdmin(page);
});

type GroupState = 'archived' | 'open';

async function expectIntact(fx: Fixture, state: GroupState): Promise<void> {
  const rows = await countGroupRows(fx.groupId);
  const archived = state === 'archived';
  expect(rows.groups).toBe(1);
  expect(rows.reports).toBe(archived ? 1 : 0);
  expect(rows.totals).toBe(archived ? 0 : 1);
  if (archived) expect(rows.tallies).toBe(0);
  else expect(rows.tallies).toBeGreaterThan(0);
}

test.describe('AK-31 Vorbereitung', () => {
  test('AK-31: Voraussetzung – Gruppe ist archiviert und freigegeben, Management-Link erreichbar', async ({
    page,
    request,
  }) => {
    await archiveGroup(page, main);
    managementPath = await releaseGroup(page, main);
    expect(await statusOf(request, managementPath)).toBe(200);
    await expectIntact(main, 'archived');
    await expectIntact(other, 'open');
  });
});

test.describe('AK-31 Löschseite', () => {
  test('AK-31: Löschseite nennt Gruppenname, Zähler und Bericht (vorhanden)', async ({ page }) => {
    await page.goto(customerPath(main));
    await groupRow(page, main).getByRole('link', { name: 'Löschen', exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/heroes/admin/groups/${main.groupId}/delete`));
    const body = page.locator('body');
    await expect(body).toContainText(main.label);
    await expect(body).toContainText('Zähler');
    await expect(body).toContainText(/Bericht[\s\S]*vorhanden/);
    await expect(body).not.toContainText('nicht vorhanden');
  });

  test('AK-31: Löschseite einer Gruppe ohne Bericht nennt „nicht vorhanden“', async ({ page }) => {
    await page.goto(deletePath(other));
    await expect(page.locator('body')).toContainText(other.label);
    await expect(page.locator('body')).toContainText(/Bericht[\s\S]*nicht vorhanden/);
  });
});

test.describe('AK-31 falsche Bestätigung', () => {
  test('AK-31: Falsche oder leere Bestätigung zeigt eine Meldung und löscht nichts', async ({ page }) => {
    for (const value of WRONG_VALUES) {
      await page.goto(deletePath(main));
      await page.getByLabel('Bestätigung').fill(value);
      await page.getByRole('button', { name: 'Endgültig löschen' }).click();
      await expect(page.locator('[role="alert"]').first()).toContainText(/\S/);
      await expect(page.locator('body')).not.toContainText('Gruppe gelöscht');
      await expectIntact(main, 'archived');
    }
  });
});

test.describe('AK-31 richtige Bestätigung', () => {
  test('AK-31: Richtige Bestätigung löscht Gruppe, Zähler, Gesamtzahl und Bericht', async ({ page }) => {
    await page.goto(deletePath(main));
    await page.getByLabel('Bestätigung').fill(CONFIRM);
    await page.getByRole('button', { name: 'Endgültig löschen' }).click();
    await expect(page).toHaveURL(new RegExp(`/heroes/admin/customers/${main.customerId}`));
    await expect(page.locator('body')).toContainText('Gruppe gelöscht');
    await expect(page.locator('body')).not.toContainText(main.label);
    expect(await countGroupRows(main.groupId)).toEqual({ groups: 0, tallies: 0, totals: 0, reports: 0 });
  });

  test('AK-31: Nach dem Löschen sind Spiel-Link und Management-Link 404, andere Gruppen bleiben', async ({
    request,
  }) => {
    expect(await statusOf(request, `/heroes/${main.code}`)).toBe(404);
    expect(await statusOf(request, managementPath)).toBe(404);
    await expectIntact(other, 'open');
  });
});
