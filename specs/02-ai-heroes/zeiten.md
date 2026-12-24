# 02 – AI Heroes: Zeitprotokoll

> Bezug: `tasks.md` (Spalte Ist), `retro.md` (Soll/Ist), Constitution Artikel XIV, `docs/prozess/sdd-ablauf.md` („Zeiterfassung“)

Methode:

- **Ab Stufe 1:** Jede Stufe und jede Task bekommt Zeilen, auch Specify, Plan, Analyze, Verify und Retro. In der Spalte „Was“ steht die Task (`T-xx`) oder der Name der Stufe (z. B. `Spec`, `Plan`, `Verify`, `Retro`).
- **Art:** `Arbeit` oder `Wartezeit`. Wartezeit auf den Inhaber (Antworten, Freigaben, Schritte 👤) zählt mit, so wie in einem echten Projekt, steht aber in **eigenen Zeilen**. Eine Zeile enthält nie beides: Die Wartezeit endet mit der ersten Ablesung der Systemuhr nach der Antwort, danach beginnt eine neue Zeile `Arbeit`.
- **Start und Ende** nach der Systemuhr (`date`), nicht geschätzt. Ende heißt: Test grün, Protokoll geschrieben bzw. Stufe abgeschlossen.
- **Pausen** zwischen Sitzungen zählen nicht: Eine Task oder Stufe kann mehrere Zeilen haben.
- **Parallele Tasks:** Die Zeit zählt nur einmal. Sie gehört der Task, an der die Sitzung gerade arbeitet; die Zeilen überlappen sich nicht.
- **Summen:** Unter der Tabelle stehen je Stufe bzw. Task Arbeit, Wartezeit und Gesamt.
- **Auswertung:** Das **Ist ist die Gesamtzeit** (Arbeit + Wartezeit), weil auch das Soll die Abstimmung enthält. Die Summe je Task wird auf Viertelstunden gerundet (mindestens 0,25 h) und in `tasks.md` als Ist eingetragen. Retro und eine spätere Abrechnung weisen Arbeit und Wartezeit zusätzlich getrennt aus; dafür zählen die genauen Minuten aus dieser Tabelle.

| Was            | Art       | Start            | Ende             | Dauer | Bemerkung                                                                                                  |
| -------------- | --------- | ---------------- | ---------------- | ----- | ---------------------------------------------------------------------------------------------------------- |
| Spec           | Arbeit    | 2026-12-18 14:40 | 2026-12-18 15:19 | 0:39  | Bestandsaufnahme, Entwurf, Reviews und Korrekturen                                                         |
| Spec           | Wartezeit | 2026-12-18 15:19 | 2026-12-18 15:47 | 0:28  | Bis zur ersten Zeitablesung nach Freigabe einschließlich möglicher Sitzungsunterbrechung                   |
| Clarify        | Arbeit    | 2026-12-18 15:47 | 2026-12-18 15:48 | 0:01  | Vier Entscheidungen dokumentiert                                                                           |
| Plan           | Arbeit    | 2026-12-18 15:48 | 2026-12-18 16:03 | 0:15  | Architekturplanung und Reviews                                                                             |
| Plan           | Wartezeit | 2026-12-18 16:03 | 2026-12-18 16:31 | 0:28  | Freigabe                                                                                                   |
| Tasks          | Arbeit    | 2026-12-18 16:32 | 2026-12-18 16:37 | 0:05  | Modellwahl und Aufgaben                                                                                    |
| Analyze        | Arbeit    | 2026-12-18 16:37 | 2026-12-18 16:39 | 0:02  | Konsistenz und Abdeckung                                                                                   |
| T-01           | Arbeit    | 2026-12-18 16:39 | 2026-12-18 16:40 | 0:01  | Astra; danach Abbruch wegen Codex-Limit (Pause, zählt nicht)                                               |
| T-02           | Arbeit    | 2026-12-18 16:46 | 2026-12-18 16:47 | 0:01  | Opus übernimmt die Steuerung, Auftrag an Qwen4; Start aus dem Verlauf rekonstruiert                        |
| T-03           | Arbeit    | 2026-12-18 16:47 | 2026-12-18 16:54 | 0:07  | Opus, parallel zu Qwen (Zeit zählt hier)                                                                   |
| T-02           | Arbeit    | 2026-12-18 16:54 | 2026-12-18 16:57 | 0:03  | Prüfung, Typkorrektur, Commit 99143ce                                                                      |
| T-04           | Arbeit    | 2026-12-18 16:57 | 2026-12-18 17:03 | 0:06  | Opus-Agent, Commit 0195a1a                                                                                 |
| T-02           | Arbeit    | 2026-12-18 17:04 | 2026-12-18 17:14 | 0:10  | Vergleichslauf Sonnet und Umstellung der Modellwahl                                                        |
| T-01–04        | Arbeit    | 2026-12-18 17:14 | 2026-12-18 17:18 | 0:04  | Review PR-1a und Befunde eingearbeitet                                                                     |
| T-05           | Wartezeit | 2026-12-18 17:18 | 2026-12-18 17:18 | 0:00  | Freigabe des Demo-Inhalts durch den Inhaber, unverändert                                                   |
| T-06/07        | Arbeit    | 2026-12-18 17:19 | 2026-12-18 17:27 | 0:08  | Opus-Agent statt Astra, gemeinsames Modul evidence.ts                                                      |
| T-08           | Arbeit    | 2026-12-18 17:27 | 2026-12-18 17:30 | 0:03  | Sonnet-Agent, alle 10 Profile × 8 Rotationen grün                                                          |
| T-06–08        | Arbeit    | 2026-12-18 19:40 | 2026-12-18 19:44 | 0:04  | Review PR-1b (zweiter Lauf nach Opus-Limit 17:31–19:40, Pause zählt nicht) und Befunde eingearbeitet       |
| T-10           | Arbeit    | 2026-12-18 20:33 | 2026-12-18 20:36 | 0:03  | Sonnet-Agent                                                                                               |
| T-09/12        | Arbeit    | 2026-12-18 20:36 | 2026-12-18 20:43 | 0:07  | Opus-Agent statt Astra; Integrationstests gegen eine temporäre Postgres                                    |
| T-11           | Arbeit    | 2026-12-18 20:43 | 2026-12-18 20:49 | 0:06  | Opus-Agent statt Astra; E2E gegen temporäre Postgres                                                       |
| T-13           | Arbeit    | 2026-12-18 20:49 | 2026-12-18 20:55 | 0:06  | Opus-Agent statt Astra                                                                                     |
| T-09–13        | Arbeit    | 2026-12-18 20:55 | 2026-12-18 21:00 | 0:05  | Review PR-2 und Befunde eingearbeitet, Docker-Build geprüft                                                |
| T-17           | Arbeit    | 2026-12-18 22:12 | 2026-12-18 22:15 | 0:03  | Sicherheit und Tastaturtests                                                                               |
| T-14–17        | Arbeit    | 2026-12-18 22:15 | 2026-12-18 22:18 | 0:03  | Review, Korrekturen und Nachprüfung durch Astra wegen Opus-Limit                                           |
| T-19           | Arbeit    | 2026-12-19 01:51 | 2026-12-19 01:52 | 0:01  | Entwurf von Opus, Textfreigabe am 2026-12-19 erteilt                                                       |
| T-18           | Arbeit    | 2026-12-19 01:52 | 2026-12-19 01:55 | 0:03  | Hero Card und Tests                                                                                        |
| T-20           | Arbeit    | 2026-12-19 01:55 | 2026-12-19 01:57 | 0:02  | Einladung und Tests im Browser                                                                             |
| T-18–20        | Arbeit    | 2026-12-19 02:00 | 2026-12-19 02:01 | 0:01  | Korrekturen nach Review und Test der Mentoring-Auswahl                                                     |
| T-21–24        | Arbeit    | 2026-12-19 02:01 | 2026-12-19 02:04 | 0:03  | Zählung, Meldeschwelle, Transaktion und Wiederholung parallel                                              |
| T-19           | Wartezeit | 2026-12-19 06:38 | 2026-12-19 06:40 | 0:02  | Textfreigabe eingetragen, PR #37                                                                           |
| T-25/26        | Arbeit    | 2026-12-19 06:40 | 2026-12-19 06:53 | 0:13  | Opus-Agent statt Astra, Abnahmetests grün                                                                  |
| T-25/26        | Arbeit    | 2026-12-19 06:53 | 2026-12-19 07:05 | 0:12  | Review PR-06, Korrekturen (Sonnet), unabhängige Prüfung der Abnahmetests (Sonnet), Doku                    |
| T-16, T-27–30  | Arbeit    | 2026-12-19 07:17 | 2026-12-19 08:12 | 0:55  | Antwortablauf (PR #39) und Redaktion (Schritt 7) parallel; Zeit nur einmal gezählt, nicht je Task trennbar |
| T-31–33        | Arbeit    | 2026-12-19 08:12 | 2026-12-19 08:42 | 0:30  | Vertrag, Abnahmetests (Sonnet), Umsetzung (Astra), Review (Opus), Grenze reports/groups ↔ contacts         |
| T-34/35        | Arbeit    | 2026-12-19 08:42 | 2026-12-19 09:40 | 0:58  | Vertrag, Abnahmetests (Sonnet), Umsetzung (Astra), Testkorrektur, Review (Opus), Befunde                   |
| T-36/37        | Arbeit    | 2026-12-19 09:40 | 2026-12-19 09:50 | 0:10  | Vertrag, Fristtests (Sonnet); Abbruch am Claude-Limit (Pause bis 11:55, zählt nicht)                       |
| T-36/37        | Arbeit    | 2026-12-19 11:55 | 2026-12-19 12:08 | 0:13  | Teststand, Umsetzung (Astra), Review (Opus), Grenzfalltests                                                |
| T-38           | Arbeit    | 2026-12-19 12:08 | 2026-12-19 12:20 | 0:12  | Vertrag, Runbook (Astra), Vorlagen T-39/T-40 (Opus), Review                                                |
| T-41–43        | Arbeit    | 2026-12-19 13:00 | 2026-12-19 14:20 | 1:20  | Anspielen, Entscheidungen, Spec-Änderung, Tests (Sonnet), Umsetzung (Astra), zwei Reviews (Opus), Befunde  |
| Passwort-Login | Arbeit    | 2026-12-19 14:24 | 2026-12-19 15:06 | 0:42  | Change K: Change-Seite, Umsetzung (Astra), Review (Opus), Befunde                                          |
| T-44/45        | Arbeit    | 2026-12-19 15:06 | 2026-12-19 15:42 | 0:36  | Entscheidung, Spec, ADR 0010, Tests (Sonnet), Umsetzung (Astra), Review (Opus), Befunde                    |
| Fortsetzen     | Arbeit    | 2026-12-19 15:56 | 2026-12-19 15:58 | 0:02  | Change K nach dem Anspielen: Umsetzung und Testanpassung (Astra), nicht eingecheckt                        |
| Fortsetzen     | Arbeit    | 2026-12-24 08:05 | 2026-12-24 08:17 | 0:12  | Prüfen, Commit, Review (Opus), Befunde, Change-Seite, PR #48                                               |
| Verify         | Arbeit    | 2026-12-24 08:24 | 2026-12-24 08:31 | 0:07  | Opus 5.5: Tasks, AK-Nachweise, Läufe auf main, Reviews, retro.md Abnahme                                   |

## Summen

| Was            | Arbeit | Wartezeit | Gesamt |
| -------------- | ------ | --------- | ------ |
| Spec           | 0:39   | 0:28      | 1:07   |
| Clarify        | 0:01   | 0:00      | 0:01   |
| Plan           | 0:15   | 0:28      | 0:43   |
| Tasks          | 0:05   | 0:00      | 0:05   |
| Analyze        | 0:02   | 0:00      | 0:02   |
| T-01           | 0:01   | 0:00      | 0:01   |
| T-02           | 0:14   | 0:00      | 0:14   |
| T-03           | 0:07   | 0:00      | 0:07   |
| T-04           | 0:06   | 0:00      | 0:06   |
| T-01–04        | 0:04   | 0:00      | 0:04   |
| T-05           | 0:00   | 0:00      | 0:00   |
| T-06/07        | 0:08   | 0:00      | 0:08   |
| T-08           | 0:03   | 0:00      | 0:03   |
| T-06–08        | 0:04   | 0:00      | 0:04   |
| T-10           | 0:03   | 0:00      | 0:03   |
| T-09/12        | 0:07   | 0:00      | 0:07   |
| T-11           | 0:06   | 0:00      | 0:06   |
| T-13           | 0:06   | 0:00      | 0:06   |
| T-09–13        | 0:05   | 0:00      | 0:05   |
| T-17           | 0:03   | 0:00      | 0:03   |
| T-14–17        | 0:03   | 0:00      | 0:03   |
| T-19           | 0:01   | 0:00      | 0:01   |
| T-18           | 0:03   | 0:00      | 0:03   |
| T-20           | 0:02   | 0:00      | 0:02   |
| T-18–20        | 0:01   | 0:00      | 0:01   |
| T-21–24        | 0:03   | 0:00      | 0:03   |
| T-25/26        | 0:25   | 0:00      | 0:25   |
| T-16, T-27–30  | 0:55   | 0:00      | 0:55   |
| T-31–33        | 0:30   | 0:00      | 0:30   |
| T-34/35        | 0:58   | 0:00      | 0:58   |
| T-36/37        | 0:23   | 0:00      | 0:23   |
| T-38           | 0:12   | 0:00      | 0:12   |
| T-41–43        | 1:20   | 0:00      | 1:20   |
| Passwort-Login | 0:42   | 0:00      | 0:42   |
| T-44/45        | 0:39   | 0:00      | 0:39   |
| Fortsetzen     | 0:14   | 0:00      | 0:14   |
| Verify         | 0:07   | 0:00      | 0:07   |

Für T-14 bis T-16 fehlen genaue Startzeiten nach dem Sitzungswechsel.

Nicht gemessen: Wartezeit auf die Entscheidung zu Push und PRs sowie Push und Öffnen von #31–#33 (zwischen 19:44 und 20:33, Uhr nicht abgelesen).
