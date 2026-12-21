// Abnahmetests Schritt 8b: Berichtsanzeige, Sperre, Freigabe, Management-Seite (AK-20, AK-21, AK-22, AK-24, AK-25).
import { expect, test } from '@playwright/test';
import {
  CONTACT_NAME,
  archiveGroup,
  cleanup,
  createFixture,
  customerPath,
  fetchAnonymous,
  gotoReport,
  groupRow,
  loginAdmin,
  makeMarker,
  releaseGroup,
  reportCount,
  reportPath,
  setReleaseBlocked,
  statusOf,
  type Fixture,
} from './heroes-bericht-helpers.ts';

type Key = 'open' | 'few' | 'many' | 'blocked' | 'release';

const KEYS: readonly Key[] = ['open', 'few', 'many', 'blocked', 'release'];
const PLAYS: Record<Key, number> = { open: 12, few: 9, many: 12, blocked: 12, release: 12 };
const ARCHIVED: readonly Key[] = ['few', 'many', 'blocked', 'release'];
const NOTE_KEYS: readonly Key[] = ['few', 'many', 'blocked'];
const NOTE = 'Selbstauskünfte schließen Mehrfachzählungen nicht aus.';
const BLOCK_TEXT = 'Auffällig viele Abschlüsse in kurzer Zeit – bitte prüfen';
const ROW_NAMES = ['Interesse', 'Erfahrung', 'Kompetenz'];
const LEVEL_NAMES = ['Stufe 0', 'Stufe 1', 'Stufe 2', 'Stufe 3'];
const HIDDEN = [/Exploration/, /Validation/, /Hero-Einstufung/, /im Aufbau/];
const MANAGEMENT_HIDDEN = [...HIDDEN, /bestätigt/];

const marker = makeMarker('report');
const fixtures = new Map<Key, Fixture>();
let managementPath = '';

function fx(key: Key): Fixture {
  const found = fixtures.get(key);
  if (!found) {
    throw new Error(`Fixture fehlt: ${key}`);
  }
  return found;
}

test.describe.configure({ mode: 'serial' });

test.beforeAll(async () => {
  for (const [index, key] of KEYS.entries()) {
    fixtures.set(key, await createFixture(marker, index + 1, PLAYS[key]));
  }
});

test.afterAll(async () => {
  await cleanup(marker);
});

test.beforeEach(async ({ page }) => {
  await loginAdmin(page);
});

test.describe('AK-25 vor dem Teilnahmeschluss', () => {
  test('AK-25: Offene Gruppe hat keinen Link „Bericht“, /report liefert 404, Management-Link nicht abrufbar', async ({
    page,
    request,
  }) => {
    const open = fx('open');
    await page.goto(customerPath(open));
    await expect(groupRow(page, open)).toContainText('offen');
    await expect(groupRow(page, open).getByRole('link', { name: 'Bericht', exact: true })).toHaveCount(0);
    const response = await page.goto(reportPath(open));
    expect(response?.status()).toBe(404);
    expect(await reportCount(open.groupId)).toBe(0);
    expect(await statusOf(request, '/heroes/r/vorabtoken')).toBe(404);
  });
});

test.describe('AK-25 Teilnahmeschluss', () => {
  test('AK-25: Archivieren erzeugt je Gruppe genau einen Bericht', async ({ page }) => {
    for (const key of ARCHIVED) {
      await archiveGroup(page, fx(key));
    }
    for (const key of ARCHIVED) {
      expect(await reportCount(fx(key).groupId)).toBe(1);
    }
    await setReleaseBlocked(fx('blocked').groupId);
    expect(await reportCount(fx('open').groupId)).toBe(0);
  });

  test('AK-25: Archivierte Gruppe hat Link „Bericht“, vor der Freigabe gibt es keinen Management-Link', async ({
    page,
  }) => {
    const many = fx('many');
    await page.goto(customerPath(many));
    await expect(groupRow(page, many)).toContainText('archiviert');
    await groupRow(page, many).getByRole('link', { name: 'Bericht', exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/heroes/admin/groups/${many.groupId}/report`));
    await expect(page.locator('body')).not.toContainText('/heroes/r/');
  });
});

test.describe('AK-22 zu wenige Teilnahmen', () => {
  test('AK-22: Unter 10 Erstspielen nur „noch zu wenige Teilnahmen“, ohne Zahl, Tabelle und Freigabe', async ({
    page,
  }) => {
    await gotoReport(page, fx('few'));
    const body = page.locator('body');
    await expect(body).toContainText('noch zu wenige Teilnahmen');
    await expect(body).not.toContainText(/\b9\b/);
    await expect(body).not.toContainText('gewertete Erstspiele');
    await expect(page.getByRole('table')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Freigeben', exact: true })).toHaveCount(0);
  });
});

test.describe('AK-21 Bericht ab 10 Erstspielen', () => {
  test('AK-21: Anzahl, Tabellen je Rolle mit Interesse, Erfahrung, Kompetenz, nichts zu Exploration oder Hero', async ({
    page,
  }) => {
    await gotoReport(page, fx('many'));
    const body = page.locator('body');
    await expect(body).toContainText('12 gewertete Erstspiele');
    const table = page.getByRole('table').first();
    await expect(table).toBeVisible();
    for (const name of [...ROW_NAMES, ...LEVEL_NAMES]) {
      await expect(table).toContainText(name);
    }
    for (const pattern of HIDDEN) {
      await expect(body).not.toContainText(pattern);
    }
  });

  test('AK-21: Abfrageparameter ändern den Bericht nicht', async ({ page }) => {
    await gotoReport(page, fx('many'));
    const plain = await page.locator('body').innerText();
    await page.goto(`${reportPath(fx('many'))}?first_plays=3&role=x&released=1`);
    expect(await page.locator('body').innerText()).toBe(plain);
  });
});

test.describe('AK-24 Hinweis und Sperre', () => {
  test('AK-24: Hinweis zu Selbstauskünften ist immer sichtbar', async ({ page }) => {
    for (const key of NOTE_KEYS) {
      await gotoReport(page, fx(key));
      await expect(page.locator('body')).toContainText(NOTE);
    }
  });

  test('AK-24: Ohne Sperre gibt es „Freigeben“ und keinen Sperrtext', async ({ page }) => {
    await gotoReport(page, fx('many'));
    await expect(page.getByRole('button', { name: 'Freigeben', exact: true })).toBeVisible();
    await expect(page.locator('body')).not.toContainText(BLOCK_TEXT);
  });
});

test.describe('AK-24 gesperrte Freigabe', () => {
  test('AK-24: Bei Sperre Text und „Als geprüft bestätigen“, aber kein „Freigeben“', async ({ page }) => {
    await gotoReport(page, fx('blocked'));
    await expect(page.locator('body')).toContainText(BLOCK_TEXT);
    await expect(page.getByRole('button', { name: 'Als geprüft bestätigen' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Freigeben', exact: true })).toHaveCount(0);
  });

  test('AK-24: Nach „Als geprüft bestätigen“ erscheint „Freigeben“', async ({ page }) => {
    await gotoReport(page, fx('blocked'));
    await page.getByRole('button', { name: 'Als geprüft bestätigen' }).click();
    await expect(page.getByRole('button', { name: 'Freigeben', exact: true })).toBeVisible();
  });
});

test.describe('AK-25 Freigabe', () => {
  test('AK-25: Freigeben zeigt den Management-Link und den Status „freigegeben“', async ({ page }) => {
    managementPath = await releaseGroup(page, fx('release'));
    expect(managementPath).toMatch(/^\/heroes\/r\/[\w-]+$/);
    await expect(page.locator('body')).toContainText('freigegeben');
    await expect(page.locator('body')).not.toContainText('nicht freigegeben');
  });
});

test.describe('AK-21 Management-Seite', () => {
  test('AK-21: Management-Seite ohne Anmeldung zeigt den Bericht ohne Knöpfe, mit Referrer-Policy', async ({
    browser,
  }) => {
    const result = await fetchAnonymous(browser, managementPath);
    expect(result.status).toBe(200);
    expect(result.referrer).toBe('no-referrer');
    expect(result.text).toContain('12 gewertete Erstspiele');
    expect(result.text).toContain(NOTE);
    expect(result.text).not.toContain('Freigeben');
    expect(result.text).not.toContain('Als geprüft bestätigen');
    for (const pattern of MANAGEMENT_HIDDEN) {
      expect(result.text).not.toMatch(pattern);
    }
  });

  test('AK-25: Unbekannter Token ergibt 404, Abfrageparameter haben keine Wirkung', async ({ browser, request }) => {
    expect(await statusOf(request, '/heroes/r/unbekannter-token-zzz')).toBe(404);
    const plain = await fetchAnonymous(browser, managementPath);
    const query = await fetchAnonymous(browser, `${managementPath}?first_plays=1&role=x`);
    expect(query.status).toBe(200);
    expect(query.text).toBe(plain.text);
  });
});

test.describe('AK-20 Kontaktdaten', () => {
  test('AK-20: Weder Management-Seite, Spielseite noch anonyme Redaktion zeigen Kontaktdaten', async ({ browser }) => {
    const release = fx('release');
    const paths = [managementPath, `/heroes/${release.code}`, customerPath(release)];
    for (const path of paths) {
      const result = await fetchAnonymous(browser, path);
      expect(result.text).not.toContain(CONTACT_NAME);
      expect(result.text).not.toContain('@example.org');
    }
  });
});

test.describe('AK-25 erneutes Freigeben', () => {
  test('AK-25: Erneutes Freigeben erzeugt einen neuen Link, der alte ergibt 404', async ({ page, request }) => {
    const oldPath = managementPath;
    managementPath = await releaseGroup(page, fx('release'), oldPath);
    expect(managementPath).not.toBe(oldPath);
    expect(await statusOf(request, oldPath)).toBe(404);
    expect(await statusOf(request, managementPath)).toBe(200);
  });
});
