# 02 – AI Heroes: Protokoll Testspiele (T-40)

> Vorlage von Opus 5.5 (KI-Entwurf), ausgefüllt vom Beratungsteam. Bezug: AK-11 (manueller Teil), Regelwerk R1–R6.
> Nur fiktive Fälle. Protokolliert werden **nur Abweichungen** je Testfall und die Entscheidung zur Regelanpassung, ohne Personenbezug, ohne Einzelantworten, ohne Kontaktanfragen.

## Kurzanleitung

1. **Vorher** (ohne zu spielen) je Testfall eine fiktive Person beschreiben (Stichworte zu Interesse, Erfahrung, Können je Rolle) und das erwartete Ergebnis festlegen: Hero, Rising Hero oder „noch nicht genug Hinweise“, je Rolle. Die Erwartung in die Tabelle „Erwartungen“ eintragen und erst dann spielen.
2. Mindestens die fünf Pflichtfälle aus AK-11 abdecken: genau ein Hero; mehrere Heroes; Hero und Rising Hero; nur Rising Hero; keine ausreichende Evidenz. Dazu empfohlen: hohe Selbstauskunft bei schwachem Können (darf nie Hero werden, AK-12).
3. Gespielt wird lokal über den **Demo-Link** (Runbook, Abschnitt 6), nicht über die Testgruppe für den Bericht, sonst stimmt dort die Zahl der Erstspiele nicht. Jede Person spielt so, wie die fiktive Person antworten würde.
4. Stoppuhr je Phase: Start beim ersten Bildschirm der Phase, Ende beim ersten Bildschirm der nächsten. Die Phasen erkennt man am Missionstitel, nicht an der Art der Aufgabe (Praxisfälle gibt es in jeder Phase): im Demo-Inhalt „Saisonstart“ = Discovery, „Hochbetrieb“ = Exploration, „Bewährungsprobe“ = Validation; die Bewährungsprobe kann entfallen, dann „–“ eintragen.
5. Nach dem Spiel nur eintragen, ob das Ergebnis passt. Bei Abweichung kurz begründen, welche Regel (R1–R6) oder welcher Schwellenwert (k, H, V, I, R, max) vermutlich verantwortlich ist.
6. Am Ende gemeinsam entscheiden: Regeln unverändert, Schwellen anpassen (Change, Werte änderbar ohne neue Spec) oder Strukturänderung (braucht eine Spec-Änderung).

## Rahmen

| Feld                          | Wert |
| ----------------------------- | ---- |
| Datum                         |      |
| Commit (`main`)               |      |
| Inhaltsstand (Kunde, Version) |      |
| Regelwerk-Version             |      |
| Anzahl Testspiele             |      |

## Erwartungen (vor dem Spielen ausfüllen)

| Fall | Kurzbeschreibung der fiktiven Person  | Erwartung (je Rolle: Hero / Rising / –; oder „offen“) |
| ---- | ------------------------------------- | ----------------------------------------------------- |
| F1   | genau ein Hero                        |                                                       |
| F2   | mehrere Heroes                        |                                                       |
| F3   | Hero und Rising Hero                  |                                                       |
| F4   | nur Rising Hero                       |                                                       |
| F5   | keine ausreichende Evidenz            |                                                       |
| F6   | hohe Selbstauskunft, schwaches Können |                                                       |

## Ergebnisse

| Fall | Discovery (min) | Exploration (min) | Validation (min) | Aufgaben gesamt | Ergebnis passt? | Abweichung und vermutete Regel |
| ---- | --------------- | ----------------- | ---------------- | --------------- | --------------- | ------------------------------ |
| F1   |                 |                   |                  |                 |                 |                                |
| F2   |                 |                   |                  |                 |                 |                                |
| F3   |                 |                   |                  |                 |                 |                                |
| F4   |                 |                   |                  |                 |                 |                                |
| F5   |                 |                   |                  |                 |                 |                                |
| F6   |                 |                   |                  |                 |                 |                                |

## Entscheidung zur Regelanpassung

- [ ] Regelwerk unverändert
- [ ] Schwellenwerte anpassen (welche, von → auf, Begründung; als Change `changes/JJJJ-MM-TT-…`)
- [ ] Strukturänderung nötig (Spec-Änderung, Begründung)

Begründung:

-
