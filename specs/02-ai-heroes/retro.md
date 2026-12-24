# 02 – AI Heroes: Retro

> Stand: 2026-12-24
> SDD-Stufen: 4 Verify · 5 Retro

## Abnahme (Stufe 4)

Verify ohne int (`sdd-ablauf.md`, bis Phase S): abgenommen wird auf `main` @ `9689ed4`. Geprüft von Claude Opus 5.5 am 2026-12-24.

**Läufe auf `main` @ `9689ed4`**

| Lauf                                                                             | Ergebnis                                                                                                 |
| -------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Unit (`pnpm test`)                                                               | ✅ 349 grün                                                                                              |
| Integration (`pnpm test:integration`, lokale Test-DB)                            | ✅ 246 grün                                                                                              |
| E2E (`pnpm test:e2e`, eigenes Compose-Projekt)                                   | ✅ 166 grün                                                                                              |
| CI auf `main` (Lint, TypeScript, Astro, Knip, Depcruise, Tests, Öffentlich-Scan) | ✅ Lauf 51535577909 grün                                                                                 |
| Geplante Läufe                                                                   | keine: das Repo hat keinen Workflow mit Zeitplan; der Historien-Scan läuft in jeder CI über alle Commits |

**AKs**

| AK    | Tasks                                    | Nachweis (Tests)                                                                                                                                                                                                                                                                                                        | Ergebnis                            |
| ----- | ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| AK-1  | T-15                                     | `heroes-play.spec`, `play.int.test`                                                                                                                                                                                                                                                                                     | ✅                                  |
| AK-2  | T-16                                     | `heroes-play.spec`                                                                                                                                                                                                                                                                                                      | ✅                                  |
| AK-3  | T-03, T-06, T-14, T-16                   | `heroes-play.spec`, `content.test`, `engine.test`, `play.int.test`                                                                                                                                                                                                                                                      | ✅                                  |
| AK-4  | T-06, T-08                               | `engine.test`, `profiles.test`                                                                                                                                                                                                                                                                                          | ✅                                  |
| AK-5  | T-08, T-18                               | `profiles.test`                                                                                                                                                                                                                                                                                                         | ✅                                  |
| AK-6  | T-06, T-07, T-08                         | `card.test`, `engine.test`, `profiles.test`                                                                                                                                                                                                                                                                             | ✅                                  |
| AK-7  | T-13, T-14, T-16                         | `heroes-play.spec`, `demo.int.test`, `play.int.test`                                                                                                                                                                                                                                                                    | ✅                                  |
| AK-8  | T-16, T-41, T-42                         | `heroes-anspielen-spiel-acceptance.spec`, `heroes-play.spec`, `play.int.test`                                                                                                                                                                                                                                           | ✅                                  |
| AK-9  | T-06, T-08                               | `engine.test`, `profiles.test`                                                                                                                                                                                                                                                                                          | ✅                                  |
| AK-10 | T-07, T-14, T-18                         | `heroes-play.spec`, `card.test`, `play.int.test`                                                                                                                                                                                                                                                                        | ✅                                  |
| AK-11 | T-01, T-02, T-05, T-08, T-40             | `profiles.test`; manuell: T-40 `reviews/testspiele.md`                                                                                                                                                                                                                                                                  | ✅ automatisiert · ⏳ manuell offen |
| AK-12 | T-02, T-07, T-08                         | `card.test`, `profiles.test`                                                                                                                                                                                                                                                                                            | ✅                                  |
| AK-13 | T-07, T-18                               | `card.test`                                                                                                                                                                                                                                                                                                             | ✅                                  |
| AK-14 | T-18                                     | `heroes-play.spec`, `card.test`                                                                                                                                                                                                                                                                                         | ✅                                  |
| AK-15 | T-18, T-39                               | `heroes-play.spec`, `content.test`; manuell: T-39 `reviews/abnahme-lokal.md`                                                                                                                                                                                                                                            | ✅ automatisiert · ⏳ manuell offen |
| AK-16 | T-01, T-07                               | `card.test`                                                                                                                                                                                                                                                                                                             | ✅                                  |
| AK-17 | T-19, T-20, T-41, T-42                   | `heroes-anspielen-stand-acceptance.spec`                                                                                                                                                                                                                                                                                | ✅                                  |
| AK-18 | T-25                                     | `heroes-contact-acceptance.spec`, `heroes-contact.spec`, `contacts.int.test`                                                                                                                                                                                                                                            | ✅                                  |
| AK-19 | T-25, T-26                               | `heroes-admin.spec`, `heroes-contact-acceptance.spec`, `contacts.int.test`                                                                                                                                                                                                                                              | ✅                                  |
| AK-20 | T-12, T-26, T-34                         | `heroes-bericht-acceptance.spec`, `heroes-contact-acceptance.spec`, `lint-rules.test`, `access.int.test`, `reports.int.test`                                                                                                                                                                                            | ✅                                  |
| AK-21 | T-21, T-32, T-34                         | `heroes-bericht-acceptance.spec`, `report.test`, `tally.test`                                                                                                                                                                                                                                                           | ✅                                  |
| AK-22 | T-32, T-34                               | `heroes-bericht-acceptance.spec`, `lint-rules.test`, `report.test`, `reports.int.test`                                                                                                                                                                                                                                  | ✅                                  |
| AK-23 | T-32, T-34                               | `report.test`                                                                                                                                                                                                                                                                                                           | ✅                                  |
| AK-24 | T-15, T-22, T-23, T-24, T-32, T-33, T-34 | `heroes-bericht-acceptance.spec`, `heroes-play.spec`, `heroes-resume.spec`, `groups.int.test`, `play.int.test`, `reports.int.test`                                                                                                                                                                                      | ✅                                  |
| AK-25 | T-33, T-34                               | `heroes-bericht-acceptance.spec`, `heroes-gruppen-acceptance.spec`, `groups.int.test`, `reports.int.test`                                                                                                                                                                                                               | ✅                                  |
| AK-26 | T-10, T-11, T-26, T-28                   | `heroes-admin.spec`, `heroes-contact-acceptance.spec`, `heroes-redaktion-acceptance.spec`, `access.int.test`                                                                                                                                                                                                            | ✅                                  |
| AK-27 | T-03, T-28, T-29                         | `heroes-redaktion-acceptance.spec`, `heroes-redaktion-fields.spec`, `content.test`, `content.int.test`                                                                                                                                                                                                                  | ✅                                  |
| AK-28 | T-03, T-04, T-05, T-30                   | `heroes-redaktion-fields.spec`, `heroes-redaktion-publish-acceptance.spec`, `content.test`, `content.int.test`                                                                                                                                                                                                          | ✅                                  |
| AK-29 | T-13, T-30, T-33                         | `heroes-gruppen-acceptance.spec`, `heroes-redaktion-publish-acceptance.spec`, `content.int.test`, `groups.int.test`                                                                                                                                                                                                     | ✅                                  |
| AK-30 | T-33                                     | `heroes-gruppen-acceptance.spec`, `demo.int.test`, `groups.int.test`                                                                                                                                                                                                                                                    | ✅                                  |
| AK-31 | T-09, T-35                               | `heroes-admin.spec`, `heroes-loeschen-acceptance.spec`, `groups.int.test`                                                                                                                                                                                                                                               | ✅                                  |
| AK-32 | T-14, T-17, T-25, T-27, T-28, T-29, T-30 | `heroes-admin.spec`, `heroes-contact-acceptance.spec`, `heroes-redaktion-acceptance.spec`, `heroes-redaktion-fields.spec`, `heroes-redaktion-publish-acceptance.spec`, `heroes-xss.spec`, `requests.test`, `contact.test`, `step.int.test`, `contacts.int.test`, `content.int.test`, `groups.int.test`, `play.int.test` | ✅                                  |
| AK-33 | T-09, T-12, T-21, T-23, T-24, T-44, T-45 | `heroes-spielcode-acceptance.spec`, `requests.test`, `tally.test`, `saved-games.test`, `play.int.test`, `saved-games.int.test`                                                                                                                                                                                          | ✅                                  |
| AK-34 | T-26, T-36, T-37, T-45                   | `heroes-admin.spec`, `heroes-contact-acceptance.spec`, `contacts.int.test`, `retention.int.test`                                                                                                                                                                                                                        | ✅                                  |
| AK-35 | T-11, T-12, T-38                         | gesamte CI auf `main` (Unit, Integration, E2E, Lint, Knip, Depcruise), `lint-rules.test`, `access.int.test`                                                                                                                                                                                                             | ✅                                  |
| AK-36 | T-04, T-10, T-13, T-38, T-39             | `heroes-demo.spec`, `content.test`, `demo.int.test`; manuell: T-39 `reviews/abnahme-lokal.md`                                                                                                                                                                                                                           | ✅ automatisiert · ⏳ manuell offen |
| AK-37 | T-16, T-17, T-18, T-39, T-41, T-42       | `heroes-anspielen-spiel-acceptance.spec`, `heroes-play.spec`; manuell: T-39 `reviews/abnahme-lokal.md`                                                                                                                                                                                                                  | ✅ automatisiert · ⏳ manuell offen |
| AK-38 | T-41, T-42                               | `heroes-anspielen-spiel-acceptance.spec`                                                                                                                                                                                                                                                                                | ✅                                  |
| AK-39 | T-41, T-43, T-44, T-45                   | `heroes-anspielen-stand-acceptance.spec`, `heroes-resume.spec`, `heroes-spielcode-acceptance.spec`, `requests.test`, `saved-games.test`, `retention.int.test`, `saved-games.int.test`                                                                                                                                   | ✅                                  |
| AK-40 | T-41, T-43                               | `heroes-anspielen-stand-acceptance.spec`                                                                                                                                                                                                                                                                                | ✅                                  |

**Reviews:** Für jeden PR #31–#48 liegt ein Review nach `code-review.md` vor (`reviews/specify*.md`, `plan*.md`, `T-01` bis `T-21-24-2`, `T-16-antwort`, `PR-06` bis `PR-12`; Change-Seiten für #46 und #48). Keine 🔴 sind offen. Zwei 🔴 wurden nicht durch Code behoben, sondern begründet entschieden und sind hier zur Bestätigung durch den Inhaber genannt:

- `T-16-antwort` Befund 4: Die Auswahl in der Einladung zeigt Limette mit Häkchen statt Unterstreichung. Das wurde bewusst beibehalten, weil vorher der Hover auffälliger war als die Auswahl.
- `T-16-antwort` Befund 5 und `PR-06` Befund 1: Abnahmetests und Umsetzung vom selben Modell, begründete Ausnahme in `tasks.md`.
- Nachtrag #48 (Change-Seite `2026-12-24-heroes-fortsetzen-ohne-erstspiel`): Die Umsetzung (Astra) und das Review (Opus) haben bestehende Abnahmetests aus Schritt 11 und 12 selbst angepasst, nicht die Testautorin. Nach `code-review.md` ist das ein 🔴. Begründung: Es wurden nur Erwartungen an die abgeschaffte Erstspiel-Frage durch das neue Verhalten ersetzt, keine Prüfung abgeschwächt (im Review bestätigt).

**Offen für die Abnahme**

- T-39 (lokale Abnahme: VoiceOver, Druck/PDF in Safari und Chrome, Start nach Runbook) und T-40 (Testspiele nach AK-11): Vorlagen `reviews/abnahme-lokal.md` und `reviews/testspiele.md`, noch nicht ausgefüllt. Sie decken den manuellen Teil von AK-11, AK-15, AK-36 und AK-37 ab.
- Nicht blockierende Spec-Fragen ohne Antwort: 8 (Betriebsrat beim Kunden), 9 (Produktivbetrieb, Phase S), 10 (Zusage gegen Personalentscheidungen), 12 (`docs/ai-heroes.html` ins Repo?). 8 und 10 klärt der Kunde vor dem Einsatz, 9 kommt mit Phase S.

Abgenommen durch den Inhaber am:

## Soll/Ist

|              | Soll (grob, Roadmap) | Ist (Arbeitszeit) |
| ------------ | -------------------- | ----------------- |
| Zeit         |                      |                   |
| Kosten/Monat |                      |                   |

→ Übertrag in die Soll/Ist-Tabelle in `specs/03-roadmap.md`

## Modelle

| Art der Task (z. B. Logik, Routine, UI, Infra, Text) | Modell | Tasks | gelungen ohne Ausweichen | Arbeitszeit | Beobachtung |
| ---------------------------------------------------- | ------ | ----- | ------------------------ | ----------- | ----------- |
|                                                      |        |       |                          |             |             |

Folgerung für die Modellzuordnung des Inhabers (ändern ja/nein, was):

## Was lief gut?

## Was lief schlecht / was hat überrascht?

## Was ändern wir? (ggf. Constitution, Vorlagen, Befehle)

Jeder Vorschlag wird entschieden; „offen“ gibt es nicht (`sdd-ablauf.md`, „Retro-Vorschläge werden umgesetzt“).

| Vorschlag | Entscheidung (ja / nein / vertagt bis JJJJ-MM-TT) | Umsetzung (Change, Task oder PR) |
| --------- | ------------------------------------------------- | -------------------------------- |
|           |                                                   |                                  |

## Offene Vorschläge früherer Retros

Stand der noch nicht umgesetzten Vorschläge aus früheren Retros, mit Verweis.

## Content-Notizen

Zitate, Zahlen und Anekdoten für Case Study, Talk und Podcast → `docs/content/`
