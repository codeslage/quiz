# Manueller Test T-03 (AK-25): lokaler Start nach Runbook

> Datum: 2026-11-30, 10:18–10:19 · Wer: Claude-Sitzung auf dem Mac des Inhabers (Docker Desktop) · Stand: Branch `feature/quiz-grundgeruest`
> Bezug: `docs/runbooks/lokal-starten.md`, `specs/01-quiz/spec.md` (AK-25)

| #   | Schritt (Runbook)                                     | Erwartet                                      | Ergebnis |
| --- | ----------------------------------------------------- | --------------------------------------------- | -------- |
| 1   | `pnpm dev:up`                                         | App und Postgres gesund                       | ✅ beide Container „Healthy“ |
| 2   | `curl http://127.0.0.1:3100/health`                   | `{"status":"ok"}`, HTTP 200                   | ✅ `{"status":"ok"}`, 200 |
| 3   | `pnpm dev:down`, dann `pnpm dev:up`                   | startet erneut, Volume bleibt                 | ✅ erneut gesund, Volume `quiz_db-data` vorhanden, Migrationen ohne Fehler übersprungen |
| 4   | `/health` nach Neustart                               | HTTP 200                                      | ✅ 200 |
| 5   | Datenbank stoppen (`docker compose stop db`), `/health` | HTTP 503, Fehler im Log mit Kontext          | ✅ `{"status":"database unavailable"}`, 503; Log `{"level":"error","msg":"health check: database unavailable",…}` |
| 6   | Image ohne `DATABASE_URL` bzw. mit `mysql://u:…@x/y` starten | Start bricht ab, Meldung nennt nur den Namen | ✅ `start aborted … DATABASE_URL (siehe .env.example)`, Passwort nicht in der Meldung |
| 7   | `pnpm dev:down`                                       | alles gestoppt                                | ✅ |

Befund beim Test: Das Skript hieß zuerst `up`. `pnpm up` ist aber ein eingebauter pnpm-Befehl (`update`) und hat statt des Starts das Lockfile aktualisiert. Behoben: Skripte heißen `dev:up` und `dev:down` (wie in `werkstatt`), das Lockfile wurde auf den committeten Stand zurückgesetzt.
