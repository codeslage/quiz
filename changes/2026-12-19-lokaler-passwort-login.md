# Change: Lokaler Passwort-Login für Admin und Beratungsteam

> Klasse: **K** · Status: **Freigegeben** · Stand: 2026-12-19
> Bezug: `CONSTITUTION.md` (v1.2.1), `docs/prozess/aenderungsklassen.md`, ADR 0002 (Admin-Login mit Google), ADR 0005 (Zugang Beratungsteam)
> Notfall: nein

## Ziel

Für die lokale Abnahme sollen sich Admin und Beratungsteam ohne eigenen Google-OAuth-Client anmelden können, mit E-Mail-Adresse und einem lokalen Passwort. Der Google-Login bleibt unverändert und ist beim echten PoC wieder der einzige Weg. Anlass: Ohne eingerichteten OAuth-Client ist die Redaktion lokal nicht erreichbar („invalid_client“). Der Inhaber hat das am 2026-12-19 im Grundsatz bestätigt.

## Änderung

- **Einstellung `LOCAL_LOGIN_PASSWORD`** (optional, mindestens 12 Zeichen) in `src/server/config.ts` und `.env.example`, ohne Wert. Ist sie leer oder fehlt sie, ändert sich nichts.
- **Nur lokal:** Ist `LOCAL_LOGIN_PASSWORD` gesetzt und zeigt `BETTER_AUTH_URL` nicht auf `127.0.0.1` oder `localhost`, bricht der Start mit dem Namen der Variable ab.
- **Better Auth `emailAndPassword`:** Ist sie aktiv, gilt `disableSignUp: true`. Es gibt kein neues Paket. Beim Start legt die App für jede Adresse aus `ADMIN_EMAILS` und `HEROES_TEAM_EMAILS` ein bestätigtes Konto mit Passwort-Zugang an oder aktualisiert es. Gespeichert wird nur der Hash, den Better Auth erzeugt. Andere Adressen können sich nicht registrieren und nicht anmelden. Die bestehende Prüfung je Bereich (`access.ts`) bleibt.
- **Login-Seiten** `/admin/login` und `/heroes/admin/login`: Bei aktivem lokalem Login gibt es zusätzlich ein Formular mit den Feldern „E-Mail“ und „Passwort“ und dem Knopf „Anmelden“. Falsche Angaben ergeben eine Meldung mit `role="alert"`, ohne zu verraten, ob die Adresse existiert.
- **Compose und Doku:** Compose reicht `LOCAL_LOGIN_PASSWORD` durch. Neuer ADR 0009 „Lokaler Passwort-Login“ (ergänzt ADR 0002). Runbooks `admin-login.md`, `lokal-starten.md` und `ai-heroes-lokal.md` werden ergänzt. Die CI prüft die Anmeldeformulare in einem zweiten Compose-Lauf mit zufälligem Testpasswort.
- **Begrenzung:** Beide Bereiche teilen sich pro Prozess zehn Passwort-Anmeldeversuche je 15 Minuten. Der Zähler erfasst keine IP-Adressen.
- **Tests zuerst:**
  - Unit (Konfiguration): Start bricht bei gesetztem Passwort und fremder Adresse ab; ein zu kurzes Passwort wird abgelehnt.
  - Integration:
    - Anmeldung mit erlaubter Adresse und richtigem Passwort ergibt eine Sitzung.
    - Ein falsches Passwort und eine fremde Adresse werden abgelehnt.
    - Eine Registrierung ist abgelehnt.
    - Ohne `LOCAL_LOGIN_PASSWORD` ist die Passwort-Anmeldung abgelehnt.
    - Eine Adresse nur aus `HEROES_TEAM_EMAILS` öffnet die Redaktion, aber nicht den Quiz-Admin.
  - E2E: Das Formular erscheint nur bei aktivem lokalem Login.

## Risiko & Rückweg

- **Risiko:** ein Passwort-Zugang zu Admin-Oberflächen (Artikel VII).
  - Begrenzt durch: nur aktiv mit gesetzter Einstellung; Abbruch außerhalb von `localhost`; nur erlaubte Adressen; keine Registrierung; das Passwort liegt nur in der `.env` (Artikel VI).
  - Restrisiko: Wer lokal Zugriff auf Rechner und `.env` hat, kann sich anmelden. Das ist für die lokale Abnahme vertretbar.
  - Für den PoC und jeden Server bleibt die Einstellung leer. Der Startabbruch verhindert ein versehentliches Einschalten bei einer öffentlichen Adresse.
- **Rückweg:** `LOCAL_LOGIN_PASSWORD` aus der `.env` entfernen und neu starten, dann ist der Passwort-Login aus. Für eine vollständige Rücknahme den PR zurücknehmen. Angelegte Passwort-Zugänge in `auth_account` (Anbieter `credential`) können bleiben, weil sie ohne die Einstellung nicht nutzbar sind.

## Nachweis

| Prüfung                                                                                   | Testart                                  | Ergebnis                                                                                                                                                           |
| ----------------------------------------------------------------------------------------- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Start bricht bei gesetztem Passwort und fremder Adresse ab, Mindestlänge                  | automatisiert (Unit)                     | 360 grün. Direkter Start mit fremdem Host, `127.0.0.2`, `[::1]`, `localhost.` oder zu kurzem Passwort endet vor der Migration mit Status 1 und dem Variablennamen. |
| Anmeldung erlaubt/abgelehnt, keine Registrierung, aus ohne Einstellung, Bereiche getrennt | automatisiert (Integration)              | 231 grün, darunter 9 zum Passwort-Login mit Großschreibung, Passwortwechsel, Google-Verknüpfung und entferntem Zugang.                                             |
| Gemeinsames Limit für beide Bereiche                                                      | automatisiert (Integration)              | Vor der Korrektur gelang Versuch 11 mit HTTP 200. Jetzt liefert er HTTP 429 ohne Sitzung. Nach 15 Minuten gelingt die Anmeldung wieder.                            |
| Fehler beim Einrichten lokaler Konten                                                     | Unit und Start mit eigener Testdatenbank | Erzwungener Postgres-Fehler führt zu Status 1. Das Log enthält den Code `23514` ohne Abfrageparameter, Adresse oder Passwort.                                      |
| Formular nur bei aktivem lokalem Login                                                    | automatisiert (E2E)                      | 160 grün ohne Passwort, beide Formulare fehlen. Zusätzlich 2 grün mit Testpasswort, Fehlermeldung und Anmeldung.                                                   |
| Anmeldung in der Demo-Instanz mit der Adresse des Inhabers                                | manuell                                  | Offen, die automatisierten Läufe verwenden ausschließlich Testkonten.                                                                                              |

Rotlauf vor der Umsetzung (`6c1f741`) mit sechs fehlgeschlagenen Unit-Tests, abgebrochener Integrationssuite (Einrichtung der Konten fehlte) und zwei fehlenden E-Mail-Feldern im aktiven E2E-Lauf. Die getrennten Compose-Läufe vermeiden Konflikte mit den direkt angelegten Sitzungen der regulären Tests. Aufruf im [Runbook](../docs/runbooks/lokal-starten.md#3-prüfen).

Auch Lint, TypeScript, Astro, Knip, Dependency Cruiser, Rechtschreibung und Formatierung sind grün. Die Läufe fanden ohne lokale `.env` in Arbeitskopien statt. Für den regulären E2E-Lauf wurde ein eigenes Compose-Projekt auf Port 3100 verwendet.

## Modell und Arbeitszeit

Umsetzung: GPT-6.3 Astra (Ausweichen Claude Opus 5.5), Tests zuerst. Review: Claude Opus 5.5 (`code-reviewer`).

| Was                          | Modell        | Start    | Ende     | Dauer   |
| ---------------------------- | ------------- | -------- | -------- | ------- |
| Change-Seite                 | Opus 5.5      | 14:24    | 14:30    | 0:06    |
| Umsetzung und Tests          | GPT-6.3 Astra | 14:42:58 | 14:50:57 | 0:07:59 |
| Review-Befunde und Prüfungen | GPT-6.3 Astra | 14:56:21 | 15:04:58 | 0:08:37 |

## Constitution-Kurzcheck

- V ✅ Nichts wird gelöscht, das Abschalten geht über die Einstellung.
- VI ✅ Das Passwort steht nur in der `.env`; `.env.example` enthält keinen Wert.
- VII ⚠️ Ein Passwort-Zugang widerspricht dem Ziel „2FA auf allen Konten“. Er ist deshalb technisch auf `localhost` begrenzt und standardmäßig aus. Beim PoC gilt weiter Google mit 2FA.
- XI ✅ Kein neues Paket; Better Auth bringt die Funktion mit.
- XII ✅ ADR 0009 und Runbooks im selben PR.
- XVI ✅ Abgelehnte Anmeldungen werden ohne Adresse protokolliert.

## Review

Claude Opus 5.5 prüfte `8cb5655` und meldete fünf Befunde, davon zwei blockierend.

- 🔴 `e2e/local-login.spec.ts:11–15` und `.github/workflows/ci.yml:95` · Ohne `E2E_LOCAL_LOGIN_PASSWORD` prüft die CI weder das sichtbare Formular noch die Fehlermeldung oder das Absenden.

  Umsetzung: Der E2E-Job führt im CWK-Projektblock nach dem regulären Lauf beide Formulartests mit einem pro Lauf zufällig erzeugten Passwort aus.

- 🔴 `specs/01-quiz/spec.md:82` und `docs/adr/0002-admin-login-better-auth.md:3–4` · AK-13 erlaubt ausschließlich die Google-Anmeldung. Der Verweis auf die lokale Ausnahme fehlt.

  Umsetzung: AK-13 nennt die freigegebene Ausnahme mit Links auf ADR 0009 und diese Änderung. Die Spec dokumentiert die Freigabe des Inhabers und ADR 0002 verweist auf ADR 0009.

- 🟡 `src/server/auth.ts` · Ohne IP-Erfassung begrenzt Better Auth die Versuche auf `/sign-in/email` nicht.

  Umsetzung: Ein gemeinsamer Zähler vor der Passwortprüfung erlaubt zehn Versuche in 15 Minuten. Danach erhalten beide Bereiche HTTP 429 mit derselben Meldung. Der Integrationstest prüft die Sperre und deren Ablauf. Runbook, `.env.example` und ADR 0009 geben `openssl rand -base64 18` vor.

- 🔵 `src/start.ts:20–24` · Bei einem Fehler in `ensureLocalAccounts` fehlte die Ursache im Startprotokoll.

  Umsetzung: Die Meldung nennt den Postgres-Code oder die Fehlerklasse. Abfrage, Parameter und Adressen bleiben aus dem Log.

- 🔵 `src/server/config.test.ts` und `src/server/local-login.int.test.ts` · Testfälle für ähnliche Hostnamen und Großschreibung der Adresse fehlten.

  Umsetzung: Die Konfigurationstests lehnen `127.0.0.2`, `http://[::1]` und `localhost.` ab. Der Integrationstest meldet `ADMIN@example.org` am bestehenden Konto an.

## Freigabe

Freigegeben durch den Inhaber am: 2026-12-19
