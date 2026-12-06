# 01 – Quiz-Plattform: Zeitprotokoll

> Bezug: `tasks.md` (Spalte Ist), `retro.md` (Soll/Ist), Constitution Artikel XIV, `docs/prozess/sdd-ablauf.md` („Zeiterfassung“)

Methode:

- **Ab Stufe 1:** Jede Stufe und jede Task bekommt Zeilen, auch Specify, Plan, Analyze, Verify und Retro. In der Spalte „Was“ steht die Task (`T-xx`) oder der Name der Stufe (z. B. `Spec`, `Plan`, `Verify`, `Retro`).
- **Art:** `Arbeit` oder `Wartezeit`. Wartezeit auf den Inhaber (Antworten, Freigaben, Schritte 👤) zählt mit, so wie in einem echten Projekt, steht aber in **eigenen Zeilen**. Eine Zeile enthält nie beides: Die Wartezeit endet mit der ersten Ablesung der Systemuhr nach der Antwort, danach beginnt eine neue Zeile `Arbeit`.
- **Start und Ende** nach der Systemuhr (`date`), nicht geschätzt. Ende heißt: Test grün, Protokoll geschrieben bzw. Stufe abgeschlossen.
- **Pausen** zwischen Sitzungen zählen nicht: Eine Task oder Stufe kann mehrere Zeilen haben.
- **Parallele Tasks:** Die Zeit zählt nur einmal. Sie gehört der Task, an der die Sitzung gerade arbeitet; die Zeilen überlappen sich nicht.
- **Summen:** Unter der Tabelle stehen je Stufe bzw. Task Arbeit, Wartezeit und Gesamt.
- **Auswertung:** Das **Ist ist die Gesamtzeit** (Arbeit + Wartezeit), weil auch das Soll die Abstimmung enthält. Die Summe je Task wird auf Viertelstunden gerundet (mindestens 0,25 h) und in `tasks.md` als Ist eingetragen. Retro und eine spätere Abrechnung weisen Arbeit und Wartezeit zusätzlich getrennt aus; dafür zählen die genauen Minuten aus dieser Tabelle.

| Was     | Art       | Start            | Ende             | Dauer | Bemerkung                                                                                                                                                             |
| ------- | --------- | ---------------- | ---------------- | ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Spec    | Arbeit    | 2026-11-26 21:52 | 2026-11-26 21:54 | 0:02  | Entwurf `spec.md`, Roadmap-Eintrag; die Fragerunde davor im Chat lief ohne Ablesung der Systemuhr und fehlt                                                           |
| Spec    | Wartezeit | 2026-11-26 21:54 | 2026-11-26 22:15 | 0:21  | Freigabe und Antworten auf die Fragen 2–4; darin die kurze Erklärung zu Frage 3 (ohne eigene Ablesung); Ende = erste Ablesung nach der Antwort                        |
| Spec    | Arbeit    | 2026-11-26 22:15 | 2026-11-26 22:16 | 0:01  | Antworten 2–4 eingetragen, AK-9, AK-10, AK-26                                                                                                                         |
| Spec    | Wartezeit | 2026-11-26 22:16 | 2026-11-26 22:26 | 0:10  | Freigabe der Spec; Ende = erste Ablesung nach der Antwort                                                                                                             |
| Spec    | Arbeit    | 2026-11-26 22:26 | 2026-11-26 22:26 | 0:00  | Freigabe eingetragen, Commit                                                                                                                                          |
| Spec    | Arbeit    | 2026-11-27 09:33 | 2026-11-27 09:34 | 0:01  | Umzug in eigenes Repo: Runbook `neues-projekt.md` gelesen, Voraussetzungen geprüft, Recht `admin:org` fehlte; Ende ohne Ablesung, nach dem letzten Befehl geschätzt   |
| Spec    | Wartezeit | 2026-11-27 09:34 | 2026-11-27 09:36 | 0:02  | Inhaber: `gh auth refresh` und `cwk new quiz`; Ende = Anlage des Repos laut GitHub                                                                                    |
| Spec    | Arbeit    | 2026-11-27 09:36 | 2026-11-27 09:43 | 0:07  | CI und Einstellungen des neuen Repos geprüft, Spec umgezogen, README, Roadmap-Verweis in `werkstatt`, beide PRs, Review-Agent                                         |
| Spec    | Arbeit    | 2026-11-27 09:43 | 2026-11-27 09:45 | 0:02  | Review-Befunde umgesetzt, Review abgelegt                                                                                                                             |
| Spec    | Arbeit    | 2026-11-27 09:45 | 2026-11-27 09:55 | 0:10  | Merge-Konflikt CHANGELOG, Review-Datei in `specify.md` umbenannt, CI, Merge beider PRs, Branch gelöscht; Ende ohne Ablesung, geschätzt                                |
| Clarify | Arbeit    | 2026-11-27 20:33 | 2026-11-27 20:34 | 0:01  | Spec gelesen, Lücken gesucht (Rate-Limit vs. keine IP, öffentlicher Durchschnitt), Branch                                                                             |
| Clarify | Wartezeit | 2026-11-27 20:34 | 2026-11-27 20:38 | 0:04  | zwei Fragerunden (Fragen 1, 5–8, 10, 11); Ende = erste Ablesung nach der Antwort                                                                                      |
| Clarify | Arbeit    | 2026-11-27 20:38 | 2026-11-27 20:41 | 0:03  | Antworten eingetragen, AK angepasst, AK-27 und AK-28, Review-Agent, Befunde 1–8 umgesetzt, PR                                                                         |
| Plan    | Arbeit    | 2026-11-27 20:47 | 2026-11-27 20:48 | 0:01  | Vorlage, Architektur, CI-Projektblock und Quest-Regeln gelesen, Branch                                                                                                |
| Plan    | Wartezeit | 2026-11-27 20:48 | 2026-11-27 20:49 | 0:01  | Frage zur Art des Editors; Ende = erste Ablesung nach der Antwort                                                                                                     |
| Plan    | Arbeit    | 2026-11-27 20:49 | 2026-11-27 20:51 | 0:02  | `plan.md`, ADR 0001–0004                                                                                                                                              |
| Plan    | Arbeit    | 2026-11-27 20:51 | 2026-11-27 20:55 | 0:04  | Review-Agent, Befunde 1–11 umgesetzt, Review abgelegt, PR                                                                                                             |
| Plan    | Arbeit    | 2026-11-27 20:55 | 2026-11-27 20:57 | 0:02  | Spec-Check rot: Review-Datei in `plan-1.md` umbenannt, CI grün                                                                                                        |
| Plan    | Wartezeit | 2026-11-27 20:57 | 2026-11-27 20:58 | 0:01  | Freigabe des Plans; Ende = erste Ablesung nach der Antwort                                                                                                            |
| Plan    | Arbeit    | 2026-11-27 20:58 | 2026-11-27 20:58 | 0:00  | Freigabe eingetragen, Merge                                                                                                                                           |
| Tasks   | Arbeit    | 2026-11-27 21:08 | 2026-11-27 21:10 | 0:02  | Vorlage, Retro der Webseite (Kalibrierung), `tasks.md` mit 29 Tasks                                                                                                   |
| Analyze | Arbeit    | 2026-11-27 21:10 | 2026-11-27 21:11 | 0:01  | AK-Abdeckung maschinell geprüft, Analyse in `tasks.md`, Commit                                                                                                        |
| Tasks   | Arbeit    | 2026-11-27 21:11 | 2026-11-27 21:15 | 0:04  | Review-Agent (Sitzung dazwischen neu gestartet), Befunde 1–10 umgesetzt, Review abgelegt                                                                              |
| T-01    | Arbeit    | 2026-11-27 22:12 | 2026-11-27 22:13 | 0:01  | Regeln und CWK-Dateien gelesen: ESLint/Prettier im Projekt nicht erweiterbar                                                                                          |
| T-01    | Wartezeit | 2026-11-27 22:13 | 2026-11-27 22:14 | 0:01  | Entscheidung „Projekt-Ergänzung im CWK“; die CWK-Änderung selbst steht mit ihren Zeiten in `werkstatt/changes/2026-11-27-cwk-projekt-ergaenzung.md`                   |
| T-01    | Arbeit    | 2026-11-30 09:49 | 2026-11-30 09:51 | 0:02  | Pakete, Tests zuerst (Config, Log, Schema, Health)                                                                                                                    |
| T-01    | Arbeit    | 2026-11-30 09:54 | 2026-11-30 09:58 | 0:04  | Astro, Projektdateien ESLint/Prettier, tsconfig, Dockerfile, Lint, Typecheck                                                                                          |
| T-02    | Arbeit    | 2026-11-30 09:58 | 2026-11-30 10:03 | 0:05  | Compose, `.env.example`, Migration, Integrationstests; Knip-Nachzug im CWK (werkstatt #93, Klasse M)                                                                  |
| T-03    | Arbeit    | 2026-11-30 10:03 | 2026-11-30 10:11 | 0:08  | Vitest-Projekte, Playwright gegen Compose, CI-Jobs, Runbook, README, Plan und Tasks nachgezogen                                                                       |
| T-03    | Arbeit    | 2026-11-30 10:11 | 2026-11-30 10:20 | 0:09  | CWK-Sync gestartet, PR #11, Review-Agent, Befunde 2–9 umgesetzt, manueller Test nach Runbook                                                                          |
| T-03    | Arbeit    | 2026-11-30 10:39 | 2026-11-30 10:43 | 0:04  | Sync #9 übernommen, CI, 2. Review, Befunde 1 und 3, Merge                                                                                                             |
| T-06    | Arbeit    | 2026-11-30 15:14 | 2026-11-30 15:15 | 0:01  | Quest aus dem Chat nach `.local/`, Original-Datei mit DOM-Attrappe ausgeführt, Referenzwerte                                                                          |
| T-04    | Arbeit    | 2026-11-30 15:15 | 2026-11-30 15:16 | 0:01  | Tests zuerst, `content.ts` (Entwurf und Veröffentlichung)                                                                                                             |
| T-05    | Arbeit    | 2026-11-30 15:16 | 2026-11-30 15:17 | 0:01  | Tests zuerst, `scoring.ts`                                                                                                                                            |
| T-06    | Arbeit    | 2026-11-30 15:17 | 2026-11-30 15:18 | 0:01  | `content.json`, `reference-cases.json`, README, Quest-Test mit Gegenprobe                                                                                             |
| T-07    | Arbeit    | 2026-11-30 15:18 | 2026-11-30 15:19 | 0:01  | Tests zuerst, Seed-Migration, Checks, E2E                                                                                                                             |
| T-07    | Arbeit    | 2026-11-30 15:20 | 2026-11-30 15:24 | 0:04  | PR #12, Review-Agent, eigene Test-Datenbank, Runbook, Review abgelegt                                                                                                 |
| T-08    | Arbeit    | 2026-11-30 15:55 | 2026-11-30 15:57 | 0:02  | Quest-Layout gelesen, CSS, `getPlayableQuiz` mit Integrationstests, `PRIVACY_URL`, Startseite                                                                         |
| T-09    | Arbeit    | 2026-11-30 15:57 | 2026-11-30 15:58 | 0:01  | `applyAnswer`, Spielablauf `play.ts`, Lint-Verbote für HTML aus Strings mit Tests                                                                                     |
| T-10    | Arbeit    | 2026-11-30 15:58 | 2026-11-30 15:59 | 0:01  | Ergebnisanzeige, Netzdiagramm, Build-Fehler (HTML-Reste in CSS), Durchlauf im Browser                                                                                 |
| T-11    | Arbeit    | 2026-11-30 15:59 | 2026-11-30 16:02 | 0:03  | E2E Spielen, Schadcode, Barrierefreiheit; Kontrast-Befunde behoben; Protokoll Barrierefreiheitsbaum                                                                   |
| T-11    | Arbeit    | 2026-11-30 16:02 | 2026-11-30 16:07 | 0:05  | PR #13, CI (Rechtschreibung), Review-Agent, Befunde 1–5 und 7, Review abgelegt                                                                                        |
| T-11    | Arbeit    | 2026-11-30 16:07 | 2026-11-30 16:12 | 0:05  | 2. Review, Befunde 1–3, Review abgelegt, Merge                                                                                                                        |
| T-12    | Arbeit    | 2026-11-30 16:25 | 2026-11-30 16:26 | 0:01  | Tests zuerst (Einsendung, Speichern), `submission.ts`, `runs.ts`, `POST /api/runs`, Browser schickt ein; dazwischen Fragen des Inhabers zum lokalen Start beantwortet |
| T-13    | Arbeit    | 2026-11-30 16:26 | 2026-11-30 16:27 | 0:01  | Tests zuerst, Rate-Limit im Speicher, `clientIp`, Einstellungen, 429 im Browser                                                                                       |
| T-14    | Arbeit    | 2026-11-30 16:27 | 2026-11-30 16:28 | 0:01  | E2E Speichern, Abbruch, keine Cookies, Ablehnung sichtbar; Runbook, `.env.example`                                                                                    |
| T-14    | Arbeit    | 2026-11-30 16:28 | 2026-11-30 16:33 | 0:05  | PR #14, Review-Agent, Befunde 1–7, Review abgelegt                                                                                                                    |
| T-14    | Arbeit    | 2026-11-30 16:33 | 2026-11-30 16:41 | 0:08  | Befunde 1–7, zweites Review, Scan-Befund in der History analysiert, Befunde 2–3; Ende ohne Ablesung, geschätzt                                                        |
| T-14    | Wartezeit | 2026-11-30 16:41 | 2026-11-30 17:00 | 0:19  | Freigabe des Force-Push (Art. V); Ende = erste Ablesung nach der Antwort                                                                                              |
| T-14    | Arbeit    | 2026-11-30 17:00 | 2026-11-30 17:06 | 0:06  | Branch zu einem Commit zusammengefasst, Force-Push mit Lease, CI, drittes Review, Merge                                                                               |
| T-16    | Arbeit    | 2026-11-30 21:27 | 2026-11-30 21:28 | 0:01  | Branch, Dateien gelesen, Tests zuerst, `aggregate.ts`                                                                                                                 |
| T-15    | Arbeit    | 2026-11-30 21:28 | 2026-11-30 21:30 | 0:02  | Tests zuerst, Gruppen-Spiellink, Einsendung mit Gruppe, Grenze für Gruppen-Links, Seiten mit gemeinsamer Komponente                                                   |
| T-17    | Arbeit    | 2026-11-30 21:30 | 2026-11-30 21:32 | 0:02  | Vergleichsmenge auf dem Server, Vergleich auf der Ergebnisseite, E2E Gruppen und Vergleich, Doku                                                                      |
| T-17    | Arbeit    | 2026-11-30 21:32 | 2026-11-30 21:37 | 0:05  | PR #16, Review-Agent, Befunde 1–6, Review abgelegt, Merge                                                                                                             |
| T-18    | Arbeit    | 2026-11-30 21:40 | 2026-11-30 21:41 | 0:01  | Better Auth geprüft (Lizenz, Alter, Telemetrie), Runbook `admin-login.md`                                                                                             |
| T-19    | Arbeit    | 2026-11-30 21:41 | 2026-11-30 21:46 | 0:05  | Tests zuerst, Einstellungen, Tabellen und Migration, Better Auth, Konto-Prüfung, Middleware, Admin-Seiten, E2E                                                        |
| T-19    | Arbeit    | 2026-12-06 13:16 | 2026-12-06 13:20 | 0:04  | Funde des Scans ermittelt, `.gitleaksignore` (T-22 der Toolkit-Sitzung), Review-Befunde 1–7, Review abgelegt                                                          |
| T-19    | Arbeit    | 2026-12-06 13:20 | 2026-12-06 13:25 | 0:05  | Zitat im Review ersetzt, CI, zweites Review, Log-Status, Merge                                                                                                        |

## Summen

| Was     | Arbeit | Wartezeit | Gesamt |
| ------- | ------ | --------- | ------ |
| Spec    | 0:23   | 0:33      | 0:56   |
| Clarify | 0:04   | 0:04      | 0:08   |
| Plan    | 0:09   | 0:02      | 0:11   |
| Tasks   | 0:06   | 0:00      | 0:06   |
| Analyze | 0:01   | 0:00      | 0:01   |
| T-01    | 0:07   | 0:01      | 0:08   |
| T-02    | 0:05   | 0:00      | 0:05   |
| T-03    | 0:21   | 0:00      | 0:21   |
| T-04    | 0:01   | 0:00      | 0:01   |
| T-05    | 0:01   | 0:00      | 0:01   |
| T-06    | 0:02   | 0:00      | 0:02   |
| T-07    | 0:05   | 0:00      | 0:05   |
| T-08    | 0:02   | 0:00      | 0:02   |
| T-09    | 0:01   | 0:00      | 0:01   |
| T-10    | 0:01   | 0:00      | 0:01   |
| T-11    | 0:13   | 0:00      | 0:13   |
| T-12    | 0:01   | 0:00      | 0:01   |
| T-13    | 0:01   | 0:00      | 0:01   |
| T-14    | 0:20   | 0:19      | 0:39   |
| T-15    | 0:02   | 0:00      | 0:02   |
| T-16    | 0:01   | 0:00      | 0:01   |
| T-17    | 0:07   | 0:00      | 0:07   |
| T-18    | 0:01   | 0:00      | 0:01   |
| T-19    | 0:14   | 0:00      | 0:14   |
