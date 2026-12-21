# Runbook: Admin-Login einrichten

> Stand: 2026-12-19 · Bezug: `specs/01-quiz/spec.md` (AK-13, Frage 1, Frage 12), `plan.md` (Schritt 6), ADR 0002, ADR 0009, `tasks.md` (T-18, T-19)
> Wer: der Inhaber (👤), einmalig. Claude hat keinen Zugriff auf die Google Cloud Console und bekommt die Werte nicht zu sehen.

Im PoC und auf Servern ist die Admin-Oberfläche des Quiz (`/admin`) nur nach Anmeldung mit Google erreichbar, und nur für Konten, die in `ADMIN_EMAILS` stehen und bei Google bestätigt sind. Dafür braucht das Quiz einen eigenen OAuth-Client.

Die Redaktion von AI Heroes (`/heroes/admin`, Anmeldung unter `/heroes/admin/login`) nutzt denselben OAuth-Client, prüft aber nur `HEROES_TEAM_EMAILS` (ADR 0005, AK-26). Ein Konto wird angelegt, wenn es in einer der beiden Listen steht; Zugang bekommt es nur zum Bereich seiner Liste.

## Lokale Abnahme ohne OAuth-Client

1. In der lokalen `.env` die Adressen für `ADMIN_EMAILS` und `HEROES_TEAM_EMAILS` eintragen. Für Zugang zu beiden Bereichen dieselbe Adresse in beide Listen aufnehmen. Die Google-Platzhalter aus `.env.example` dürfen stehen bleiben. Für `BETTER_AUTH_SECRET` einen eigenen Wert erzeugen (`openssl rand -hex 32`).
2. `BETTER_AUTH_URL=http://127.0.0.1:3100` verwenden. Mit `openssl rand -base64 18` ein Zufallspasswort erzeugen und die Ausgabe in der lokalen `.env` als `LOCAL_LOGIN_PASSWORD` eintragen (mindestens zwölf Zeichen). Es gilt für alle Adressen in beiden Listen. Bei einem anderen Host als `127.0.0.1` oder `localhost` bricht der Start ab.
3. `pnpm dev:up` ausführen. Auf <http://127.0.0.1:3100/admin/login> oder <http://127.0.0.1:3100/heroes/admin/login> „E-Mail“ und „Passwort“ ausfüllen und „Anmelden“ wählen. Die Adresse muss in der Liste des jeweiligen Bereichs stehen. Für eine andere lokale Instanz Host und Port wie in `BETTER_AUTH_URL` verwenden.
4. Zum Wechseln das Passwort in der lokalen `.env` ändern und `pnpm dev:up` wiederholen. Zum Abschalten zuerst abmelden, dann `LOCAL_LOGIN_PASSWORD` leeren und neu starten. Das Formular verschwindet. Bereits laufende Sitzungen enden durch die Änderung allein nicht.

Der lokale Zugang hat keine 2FA. Für den PoC und auf jedem Server `LOCAL_LOGIN_PASSWORD` leer lassen und Google wie folgt einrichten ([ADR 0009](../adr/0009-lokaler-passwort-login.md)).

## 1. OAuth-Client anlegen (Google Cloud Console)

1. <https://console.cloud.google.com/> mit dem codeslage-Konto öffnen, oben ein Projekt wählen oder ein neues anlegen, z. B. „codeslage-quiz“.
2. **APIs & Dienste → OAuth-Zustimmungsbildschirm** (bzw. „Google Auth Platform → Branding“):
   - Nutzertyp: **Intern**, wenn das codeslage-Konto zu einem Google-Workspace gehört. Dann können sich nur Konten der eigenen Organisation anmelden. Sonst **Extern** und im Testmodus nur das eigene Konto als Testnutzer eintragen.
   - App-Name „codeslage Quiz (lokal)“, Support-Mail und Entwickler-Kontakt: das codeslage-Konto.
   - Bereiche: nur `openid`, `email`, `profile` (Standard, nichts hinzufügen).
3. **APIs & Dienste → Anmeldedaten → Anmeldedaten erstellen → OAuth-Client-ID**:
   - Anwendungstyp: **Webanwendung**, Name „quiz lokal“.
   - Autorisierte JavaScript-Quellen: `http://127.0.0.1:3100`
   - Autorisierte Weiterleitungs-URIs: `http://127.0.0.1:3100/api/auth/callback/google`
4. Client-ID und Clientschlüssel kopieren. Sie gehören in die lokale `.env`, nirgendwo sonst hin (Constitution VI). Am besten zusätzlich im Passwortmanager ablegen.

## 2. Werte in `.env` eintragen

In `~/Developer/codeslage/quiz/.env` (Vorlage: `.env.example`):

```dotenv
GOOGLE_CLIENT_ID=<Client-ID aus Schritt 1>
GOOGLE_CLIENT_SECRET=<Clientschlüssel aus Schritt 1>
ADMIN_EMAILS=<deine codeslage-Adresse>
HEROES_TEAM_EMAILS=<Adressen des Beratungsteams, durch Kommas getrennt>
BETTER_AUTH_URL=http://127.0.0.1:3100
BETTER_AUTH_SECRET=<Ausgabe von: openssl rand -hex 32>
```

Danach neu starten:

```bash
pnpm dev:up
```

## 3. Prüfen (manueller Test zu AK-13, Protokoll `specs/01-quiz/reviews/T-19-manuell.md`)

1. <http://127.0.0.1:3100/admin> öffnen: Weiterleitung zur Anmeldeseite.
2. „Mit Google anmelden“, mit dem codeslage-Konto anmelden: Die Admin-Startseite zeigt „Angemeldet als …“.
3. „Abmelden“: Zurück auf der Anmeldeseite, `/admin` leitet wieder zur Anmeldung.
4. Optional: mit einem anderen Google-Konto anmelden (z. B. privat). Erwartet: „Dieses Konto ist für die Admin-Oberfläche nicht freigeschaltet.“, kein Zugang.

## 4. Später (Phase S)

- Für den Server einen **eigenen** OAuth-Client mit der echten Adresse anlegen, nicht den lokalen weiterverwenden.
- Google als Zweck „Admin-Login“ in `docs/dsgvo.md` von `werkstatt` eintragen (Spec, Frage 12).
- `BETTER_AUTH_SECRET` neu erzeugen und nur in Coolify hinterlegen.
- In `auth_session` stehen die Browser-Kennung (User-Agent) des Inhabers und abgelaufene Sitzungen ohne Löschfrist. Mit Frage 12 für `docs/dsgvo.md` klären, ob abgelaufene Sitzungen regelmäßig gelöscht werden (Review PR-6).

## 5. Wenn etwas schiefgeht

- **„Zu viele Anmeldeversuche“ (HTTP 429):** Beide Bereiche teilen sich zehn Passwort-Anmeldungen pro 15 Minuten. Auch erfolgreiche Versuche zählen. Bis 15 Minuten nach dem ersten Versuch warten und dann erneut anmelden.
- **Anmeldeseite meldet „Die Anmeldung hat nicht geklappt“:** Bei Google abgebrochen, oder die Seite wurde über `localhost` statt `127.0.0.1` geöffnet (dann passt das Sitzungs-Cookie nicht). Über `http://127.0.0.1:3100/admin` neu beginnen. „Nicht freigeschaltet“ heißt dagegen: Das Konto steht nicht in `ADMIN_EMAILS` oder ist bei Google unbestätigt.
- **„redirect_uri_mismatch“ bei Google:** Die Weiterleitungs-URI in Schritt 1.3 muss exakt `http://127.0.0.1:3100/api/auth/callback/google` sein. `localhost` statt `127.0.0.1` zählt als andere Adresse.
- **App startet nicht, Log nennt eine Einstellung:** `.env` prüfen. Die Meldung nennt nur den Namen der Variable.
- **Clientschlüssel versehentlich geteilt:** In der Console den Schlüssel neu erzeugen und `.env` anpassen.
