# quiz

Quiz-Plattform von codeslage: Quizze, die jede Person einzeln spielt, mit anonymer Auswertung über viele Spielende und Admin-Oberfläche. Spec, Plan und Tasks: `specs/01-quiz/`.

- **Lokal starten:** `pnpm install`, `.env` aus `.env.example` anlegen, dann `pnpm dev:up` (App unter <http://127.0.0.1:3100>). Details im Runbook `docs/runbooks/lokal-starten.md`.
- **Prüfen:** `pnpm test` (Unit), `pnpm test:integration` (mit Datenbank), `pnpm test:e2e` (startet Compose selbst), `pnpm lint`, `pnpm typecheck`.
- Regeln und Prüfungen kommen aus dem CodeslageWerkzeugKasten (CWK). Welche Dateien dazugehören, steht in `cwk/manifest.json` von `codeslage/werkstatt`. Geändert werden sie dort, nicht hier. Ergänzungen des Projekts stehen in `eslint.project.js` und `prettier.project.js`.
- `cwk.json` nennt den CWK-Stand, ob das Repo Code hat und wohin die Doku gehört.
