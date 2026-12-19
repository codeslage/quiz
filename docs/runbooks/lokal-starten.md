# Runbook: Quiz lokal starten

> Stand: 2026-12-19 · Bezug: `specs/01-quiz/plan.md` (Schritt 1, AK-25), `specs/02-ai-heroes/plan.md` (Schritte 2 und 9, AK-36 und AK-34), ADR 0001, ADR 0003, ADR 0004; in `codeslage/werkstatt`: ADR 0009 (dev = lokal), ADR 0010 (Docker Desktop)
> Wer: der Inhaber oder eine Claude-Sitzung, im Checkout von `codeslage/quiz`

## 1. Voraussetzungen

- Node 24 und pnpm (über Corepack), Docker Desktop läuft.
- `pnpm install` ist gelaufen.
- `.env` aus `.env.example` angelegt, `POSTGRES_PASSWORD` auf einen eigenen Wert gesetzt (in `DATABASE_URL` denselben Wert eintragen). Nur Buchstaben und Ziffern verwenden: Das Passwort steht ohne Kodierung in der Verbindungsadresse, `#`, `/` oder `@` machen sie ungültig (z. B. `openssl rand -hex 16`). `.env` kommt nie ins Repo (Constitution VI).

## 2. Starten und stoppen

```bash
pnpm dev:up
```

Baut das Image, startet Postgres und die App und wartet, bis beide gesund sind. Beim Start spielt die App fehlende Migrationen aus `drizzle/` ein. Beim allerersten Start legt das die Tabellen an und die **KI-Kompetenz-Quest** als erstes veröffentlichtes Quiz (Seed, AK-23). Der Seed läuft genau einmal: Ein später endgültig gelöschtes Quiz kommt bei einem Neustart nicht zurück. Die App läuft unter <http://127.0.0.1:3100>, die Datenbank unter `127.0.0.1:5433`; beide sind nur lokal erreichbar.

```bash
pnpm dev:down
```

Stoppt alles. Die Daten bleiben im Volume `quiz_db-data` erhalten. Endgültig löschen ginge nur mit `docker compose down -v`; das ist eine zerstörerische Aktion und braucht die ausdrückliche Freigabe des Inhabers (Constitution V).

## 3. Prüfen

- <http://127.0.0.1:3100/health> antwortet mit `{"status":"ok"}`.
- Erstes Quiz vorhanden: `docker compose exec db psql -U quiz -d quiz -c "select slug, title from quizzes"` zeigt `ki-kompetenz-quest`. Spielen lässt es sich unter <http://127.0.0.1:3100/q/ki-kompetenz-quest>.
- `pnpm test` (Unit, ohne Dienste), `pnpm test:integration` (braucht die laufende Datenbank, `.env` geladen: `set -a; . ./.env; set +a`; die Tests arbeiten in einer eigenen Datenbank `quiz_test` und lassen die lokalen Daten in Ruhe), `pnpm test:e2e` (braucht einmalig den Browser: `pnpm exec playwright install chromium`; startet ein eigenes Compose-Projekt `quiz-e2e` mit eigenem Volume, die lokalen Daten bleiben unberührt; vorher `pnpm dev:down`, sonst bricht der Lauf wegen der belegten Ports ab).

Der reguläre E2E-Lauf prüft beide Anmeldeseiten ohne Passwort. Den aktiven Zugang separat prüfen, wenn die Ports wieder frei sind. Das Testpasswort gilt nur für diesen Aufruf und das Compose-Projekt `quiz-e2e-login`.

```bash
E2E_LOCAL_LOGIN_PASSWORD="$(openssl rand -hex 16)" pnpm exec playwright test local-login
```

## 4. Einstellungen

Alle Einstellungen stehen mit Erklärung in `.env.example`. Für die lokale Abnahme ohne OAuth-Client in der lokalen `.env` ein eigenes `LOCAL_LOGIN_PASSWORD` mit mindestens zwölf Zeichen setzen und `pnpm dev:up` ausführen. `BETTER_AUTH_URL` muss auf `127.0.0.1` oder `localhost` zeigen. Die [Anleitung zur Anmeldung](admin-login.md#lokale-abnahme-ohne-oauth-client) erklärt Adressen und Rückweg. Leer oder ohne diese Variable bleibt nur die Anmeldung über Google.

Für die Google-Anmeldung braucht es einen eigenen OAuth-Client. `BETTER_AUTH_SECRET` muss immer gesetzt sein (`openssl rand -hex 32`), sonst bricht `pnpm dev:up` mit dem Namen der Variable ab. Für die Google-Werte reichen bis zum Anlegen des Clients die Platzhalter aus `.env.example`; dann startet die App, nur die Anmeldung mit Google geht nicht. Wer eine `.env` von vor PR-6 hat, übernimmt die neuen Zeilen aus `.env.example`. Seit AI Heroes (Schritt 2) ist auch `HEROES_TEAM_EMAILS` Pflicht, selbst wenn nur das Quiz genutzt wird: mindestens eine Adresse des Beratungsteams, sonst bricht `pnpm dev:up` mit „HEROES_TEAM_EMAILS fehlt“ ab. Beim Start prüft die App sie und bricht mit dem Namen der fehlerhaften Variable ab. Für das Rate-Limit gelten `RATE_LIMIT_PUBLIC` (Standard 10 Einsendungen je IP und Stunde) und `RATE_LIMIT_GROUP` für Gruppen-Links (Standard 60, damit ein Workshop hinter einer Firmen-IP durchkommt). Gezählt wird nur im Arbeitsspeicher, ein Neustart setzt die Zähler zurück (ADR 0004). Wer lokal oft hintereinander spielt, stößt deshalb an die Grenze: dann `RATE_LIMIT_PUBLIC` in `.env` erhöhen und `pnpm dev:up` neu ausführen.

## 5. AI Heroes mit Demo-Daten

Für die lokale Abnahme von AI Heroes (Spec 02, AK-36) in `.env` `HEROES_DEMO=true` setzen und `pnpm dev:up` ausführen. Beim Start legt die App dann nach den Migrationen an:

- den fiktiven Demo-Kunden „Demo: Kieselbach Gartenmöbel GmbH (fiktiv)“,
- einen Inhaltsstand aus dem freigegebenen Demo-Inhalt `seed/ai-heroes-demo/content.json`, veröffentlicht wie in der Redaktion: Regelwerk kopiert, IDs durch zufällige UUIDs ersetzt, Kompetenz-Optionen gemischt,
- eine offene Gruppe mit dem festen Demo-Code `DEMOHEROES`.

Das passiert genau einmal: Gibt es die Gruppe mit dem Demo-Code schon, ändert ein weiterer Start nichts. Die Log-Zeile `heroes demo ready` bestätigt den Schritt; ist der Demo-Inhalt ungültig, bricht der Start mit `start aborted` und Pfad und Grund ab. Prüfen: `docker compose exec db psql -U quiz -d quiz -c "select label, play_code from hero_groups"` zeigt `DEMOHEROES`. Gespielt wird unter <http://127.0.0.1:3100/heroes/DEMOHEROES> (ohne Anmeldung; Startseite mit Hinweis und Erstspiel-Frage, danach das Spiel bis zur Übergabe an die Hero Card). `pnpm test:e2e` startet immer mit `HEROES_DEMO=true`. Außerhalb von lokal und E2E bleibt `HEROES_DEMO=false`.

### Redaktion prüfen

1. Als Mitglied des Beratungsteams unter `/heroes/admin/login` anmelden (siehe `admin-login.md`). Unter „Kunden“ einen fiktiven Kunden mit Beratungsende anlegen. Über den Namen den leeren Entwurf öffnen.
2. Zuerst eine Mission mit Phase anlegen, dann Aufgaben zuordnen. Für Kompetenz einen Kontext, die Rückmeldung und mindestens eine Option mit Stufe 3 eintragen. Hinzufügen und Entfernen ändern zunächst nur das Formular. Mit „Entwurf speichern“ lässt sich auch ein unvollständiger Stand sichern.
3. Ohne JavaScript funktionieren die Formulare ebenfalls. Nur die Hinweise zur Wortzahl und zu den 48 Plätzen entfallen. Sie blockieren das Speichern nie.
4. Unter „Versionen“ auf „Veröffentlichen“ klicken. Bei einer Ablehnung den Hinweisen zu den Feldern folgen. Für eine erfolgreiche Probe den vollständigen Demo-Entwurf verwenden. Eine erfolgreiche Veröffentlichung speichert den Formularinhalt und legt eine neue Version an. Die neueste steht oben. Bestehende Versionen und die Zuordnung der Demo-Gruppe bleiben unverändert.

### Gruppen prüfen

Für die [lokale Abnahme von AI Heroes](ai-heroes-lokal.md) vor dem Archivieren mindestens zehn Erstspiele abschließen. Das Runbook führt bis zur Freigabe des Berichts und zum Löschen der Testgruppe.

1. Im veröffentlichten Kunden unter „Gruppen“ eine eigene Testgruppe anlegen. Den Spiel-Link öffnen. Die Basisadresse kommt aus `BETTER_AUTH_URL`. Weitere Veröffentlichungen ändern die Version der Gruppe nicht.
2. „Link neu erzeugen“ wählen. Der alte Link liefert sofort 404. Beim lokalen Demo-Kunden erkennt die App die Demo-Gruppe auch am Kunden- und Gruppennamen. Ein Neustart stellt den ursprünglichen Code nach einem Linkwechsel nicht wieder her.
3. Nur für die eigene Testgruppe „Archivieren“ wählen. Erst die exakte Eingabe „Teilnahmeschluss“ und „Endgültig archivieren“ schließen die Teilnahme unwiderruflich. Dabei entsteht ein Abschlussbericht und die Zähler werden gelöscht. Danach liefert auch der neue Link 404. Die Redaktion zeigt keine Zwischenstände.

### Löschlauf für AI Heroes prüfen

Nach den Migrationen und der optionalen Demo-Einrichtung startet der Server den Löschlauf für alle Kunden. Er läuft sofort und dann alle 24 Stunden. Sobald das Beratungsende nach Berliner Zeit vergangen ist, löscht er offene und archivierte Gruppen samt Zählern, Gesamtzahlen und Berichten. Kunden und Inhaltsstände bleiben erhalten. Unabhängig davon löscht er Kontaktanfragen samt Weitergaben, wenn der letzte Kontakt mehr als zwölf Monate zurückliegt. Freiwillig gespeicherte Spielstände werden beim Abschluss gelöscht. Der Löschlauf entfernt alle Stände, deren Frist von sieben Tagen seit dem letzten Speichern abgelaufen ist.

`docker compose logs app` zeigt je erfolgreichem Lauf eine Zeile `heroes retention` mit der Anzahl gelöschter Gruppen (`groups`), Kontaktanfragen (`contacts`) und Spielstände (`savedGames`), auch wenn alle drei null sind. Bei `heroes retention failed` die Fehlermeldung prüfen. Der Server läuft weiter und versucht es zum nächsten Termin erneut.

## 6. Schema ändern

Nach einer Änderung an `src/db/schema.ts`:

```bash
pnpm db:generate
```

Die neue Migration in `drizzle/` kommt in denselben PR. Migrationen, die Daten löschen, sind im PR zu markieren und brauchen die Freigabe des Inhabers.

## 7. Wenn etwas schiefgeht

- **App startet nicht, Log nennt eine Einstellung:** `.env` prüfen; die Meldung nennt nur den Namen, nie den Wert.
- **Port belegt:** `lsof -i :3100` bzw. `:5433` zeigt, wer ihn nutzt. Andere Sitzungen oder Projekte nicht einfach stoppen, sondern nachfragen.
