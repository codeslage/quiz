import { expect, test } from '@playwright/test';
import { demoGroup } from './heroes-db.ts';

// AK-36: Playwright startet die Plattform mit HEROES_DEMO=true; danach gibt es genau eine offene Demo-Gruppe mit
// einem Inhaltsstand. Spielbar wird der Demo-Link mit der Startseite (T-15).
test('der Demo-Modus legt beim Start genau eine offene Demo-Gruppe mit einem Inhaltsstand an', async () => {
  expect(await demoGroup()).toEqual({ groups: 1, versions: 1, open: true });
});
