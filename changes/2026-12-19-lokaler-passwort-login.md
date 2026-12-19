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
- **Compose und Doku:** Compose reicht `LOCAL_LOGIN_PASSWORD` durch. Neuer ADR 0009 „Lokaler Passwort-Login“ (ergänzt ADR 0002). Runbooks `admin-login.md`, `lokal-starten.md` und `ai-heroes-lokal.md` werden ergänzt. Die E2E-Konfiguration bleibt beim bisherigen Weg.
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

| Prüfung                                                                                   | Testart                     | Ergebnis                                                                                                             |
| ----------------------------------------------------------------------------------------- | --------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Start bricht bei gesetztem Passwort und fremder Adresse ab, Mindestlänge                  | automatisiert (Unit)        | 356 grün. Auch der direkte Aufruf von `src/start.ts` bricht in beiden Fällen mit Status 1 und dem Variablennamen ab. |
| Anmeldung erlaubt/abgelehnt, keine Registrierung, aus ohne Einstellung, Bereiche getrennt | automatisiert (Integration) | 229 grün, darunter 7 zum Passwort-Login mit Passwortwechsel, bestehender Google-Verknüpfung und entferntem Zugang.   |
| Formular nur bei aktivem lokalem Login                                                    | automatisiert (E2E)         | 160 grün ohne Passwort, beide Formulare fehlen. Zusätzlich 2 grün mit Testpasswort, Fehlermeldung und Anmeldung.     |
| Anmeldung in der Demo-Instanz mit der Adresse des Inhabers                                | manuell                     | Offen, die automatisierten Läufe verwenden ausschließlich Testkonten.                                                |

Rotlauf vor der Umsetzung (`6c1f741`) mit sechs fehlgeschlagenen Unit-Tests, abgebrochener Integrationssuite (Einrichtung der Konten fehlte) und zwei fehlenden E-Mail-Feldern im aktiven E2E-Lauf. Die getrennten Compose-Läufe vermeiden Konflikte mit den direkt angelegten Sitzungen der regulären Tests. Aufruf im [Runbook](../docs/runbooks/lokal-starten.md#3-prüfen).

Auch Lint, TypeScript, Astro, Knip, Dependency Cruiser, Rechtschreibung und Formatierung sind grün. Die Läufe fanden ohne lokale `.env` in Arbeitskopien statt. Für den regulären E2E-Lauf wurde ein eigenes Compose-Projekt auf Port 3100 verwendet.

## Modell und Arbeitszeit

Umsetzung: GPT-6.3 Astra (Ausweichen Claude Opus 5.5), Tests zuerst. Review: Claude Opus 5.5 (`code-reviewer`).

| Was                 | Modell        | Start    | Ende     | Dauer   |
| ------------------- | ------------- | -------- | -------- | ------- |
| Change-Seite        | Opus 5.5      | 14:24    | 14:30    | 0:06    |
| Umsetzung und Tests | GPT-6.3 Astra | 14:42:58 | 14:50:57 | 0:07:59 |

## Constitution-Kurzcheck

- V ✅ Nichts wird gelöscht, das Abschalten geht über die Einstellung.
- VI ✅ Das Passwort steht nur in der `.env`; `.env.example` enthält keinen Wert.
- VII ⚠️ Ein Passwort-Zugang widerspricht dem Ziel „2FA auf allen Konten“. Er ist deshalb technisch auf `localhost` begrenzt und standardmäßig aus. Beim PoC gilt weiter Google mit 2FA.
- XI ✅ Kein neues Paket; Better Auth bringt die Funktion mit.
- XII ✅ ADR 0009 und Runbooks im selben PR.
- XVI ✅ Abgelehnte Anmeldungen werden ohne Adresse protokolliert.

## Review

Kurzreview nach `code-review.md` mit Modell und Umsetzung je Befund.

## Freigabe

Freigegeben durch den Inhaber am: 2026-12-19
