# Manueller Test T-19 (AK-13): echte Anmeldung mit Google

> Stand: 2026-11-30 · Bezug: `docs/runbooks/admin-login.md` (Abschnitt 3), `specs/01-quiz/spec.md` (AK-13)
> Automatisch geprüft (`src/server/admin*.test.ts`, `src/server/auth*.int.test.ts`, `e2e/admin-auth.spec.ts`):
> - Ohne Sitzung leiten Admin-Seiten zur Anmeldung um, Admin-Aktionen antworten mit 401.
> - Gefälschte Sitzungen und Sitzungen nicht (mehr) erlaubter Konten werden abgelehnt.
> - Fremde oder unbestätigte Konten werden nicht angelegt.
> - Die Sitzung des erlaubten Kontos öffnet die Admin-Startseite.
>
> Nicht automatisch prüfbar ist der Weg über Google selbst. Den testet der Inhaber (👤), nachdem er den OAuth-Client nach dem Runbook angelegt hat (T-18).

| Schritt (Runbook, Abschnitt 3) | Erwartet | Ergebnis | Bemerkung |
| ------------------------------ | -------- | -------- | --------- |
| 1. `/admin` öffnen | Weiterleitung zur Anmeldeseite | | |
| 2. „Mit Google anmelden“ mit dem codeslage-Konto | „Angemeldet als …“ | | |
| 3. „Abmelden“ | zurück zur Anmeldeseite, `/admin` leitet wieder um | | |
| 4. Anmelden mit einem anderen Google-Konto (optional) | Hinweis „nicht freigeschaltet“, kein Zugang | | |
