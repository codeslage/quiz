## Review: feature/ai-heroes-spec (ab2487b) · Vorhaben 02-ai-heroes · Tasks – (Stufe 1 Specify, 3. Durchlauf)

Ergebnis: ✅ mergebar (keine 🔴). Ein 🟡 sollte vor der Spec-Freigabe ⛔ behoben werden.

**Geprüft:** Ich habe den Diff `origin/main...ab2487b` gelesen: `spec.md`, `zeiten.md`, `reviews/specify.md` und `reviews/specify-2.md`. Die Spec habe ich vollständig gelesen, die Änderungen seit eb0c01c Wort für Wort verglichen. `prettier --check specs/02-ai-heroes/` ist grün. Code, Tests und Typecheck gibt es nicht. `docs/ai-heroes.html` liegt weiter unversioniert im Arbeitsverzeichnis und gehört nicht zum Diff.

**Befunde aus dem 2. Durchlauf:** Alle vier sind erledigt.

| #   | Befund                                        | Erledigt durch                                                                                                                                                                                                                                                  |
| --- | --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Vergleich zweier Berichte                     | AK-25 (`:156`): Pro Gruppe gibt es genau einen unveränderlichen Abschlussbericht, erst nach Teilnahmeschluss. Es gibt keine Zwischenstände, auch nicht für das Beratungsteam, und keine Neuberechnung. AK-29 (`:165`) bindet die Gruppe an einen Inhaltsstand. |
| 2   | Mindestzahl gegen falsche Menge gemessen      | AK-21 und AK-22 (`:152 f.`) messen jetzt „gewertete Durchgänge nach AK-24“. AK-24 (`:155`) prüft das mit einem Testfall: 4 Erstspiele und 6 Wiederholungen ergeben keine Freigabe. Frage 4 ist angepasst.                                                     |
| 3   | Abgleich einer Kontaktanfrage mit Durchgängen | AK-33 (`:174`): Gespeichert werden nur noch getrennte Häufigkeiten. Einzelantworten, Profile, Rollenkombinationen und Hero Cards werden nicht gespeichert. Auch das Beratungsteam kann keine Einzelspiele abrufen. Ein Testfall mit seltener Rollenkombination prüft das. |
| 4   | Feste Meldeschwelle und Spielzeiten           | Die Schwelle ist jetzt ein Pilotwert in Frage 5 (`:224`). AK-24 nutzt nur einen kurzlebigen Gruppenzähler ohne Bezug zu einzelnen Spielen. Das verträgt sich mit AK-33.                                                                                       |

### Befunde

| # | Grad | Datei:Zeile | Befund | Fehlerfall | Artikel |
|---|---|---|---|---|---|
| 1 | 🟡 | `spec.md:222` (Frage 3), `:201` (Check XIV), `:209` (Risiko), `:174` (AK-33) | Frage 3 und der Constitution-Check zu XIV versprechen, das Regelwerk nach den ersten 30 Durchgängen mit echten Daten zu prüfen. AK-33 verbietet aber jetzt, Profile, Hero-Einstufungen oder Daten aus Exploration und Validation zu speichern. Gespeichert werden nur Häufigkeiten aus Discovery. Die Schwellen _k_, _H_, _V_, _I_ und _R_ hängen aber an Exploration und Validation. | Nach 30 Spielen will das Beratungsteam _H_ prüfen. Es gibt dafür keine Daten, weil Kompetenzwerte aus Exploration und Validation nie gespeichert wurden. Die Zusage in XIV ist so nicht erfüllbar, und das Risiko „ungeprüft an echten Daten“ bleibt dauerhaft bestehen. Vorschlag: Entweder Frage 3 und XIV auf andere Wege umstellen (Referenzprofile, Rückmeldungen aus Kontaktanfragen oder freiwillige Tests), oder in einem AK eine eigene, gerundete Häufigkeit der Hero-Einstufungen nur für das Beratungsteam erlauben, mit denselben Schutzregeln wie AK-22 und AK-23. | XIV, VIII |
| 2 | ⚪ | `spec.md:156` (AK-25), `:166` (AK-30) | „Teilnahmeschluss“ ist nicht definiert. Unklar bleibt, wer ihn setzt, ob er mit „Gruppe archivieren“ zusammenfällt und ob er sich zurücknehmen lässt. | Das Beratungsteam archiviert eine Gruppe und reaktiviert sie später. Dann entsteht entweder ein zweiter Bericht (gegen AK-25) oder neue Spiele zählen nicht (gegen AK-30). Vorschlag: einen Eintrag in „Begriffe“ ergänzen, z. B. „Teilnahmeschluss = Archivieren, endgültig“. | IV |
| 3 | ⚪ | `spec.md:211` | Unter „Risiken: Rückschluss auf Einzelne“ steht als Gegenmittel weiter „AK-22 bis AK-24“. Das wichtigste Gegenmittel gegen den Vergleich über Zeiträume ist jetzt AK-25. | Nur ein Verweis, kein Fehler im Ablauf. | XII |

### Checkliste

| # | Prüfpunkt | ✅/❌/– | Anmerkung |
|---|---|---|---|
| 1 | Auftrag | ✅ | Der Diff enthält nur Spec, Zeitprotokoll und Reviews der Stufe 1. Keine Technik, kein Code. |
| 2 | Korrektheit | ✅ | Die AKs zur Auswertung (AK-21 bis AK-25, AK-33, AK-34) und Frage 7 sind stimmig. Die Begriffe „Gruppenaggregate“ und „gewertet“ sind durchgängig umgestellt. Offen ist nur Befund 1. |
| 3 | Tests | ✅ | Die neuen Testfälle in AK-24 und AK-33 sind konkret und prüfbar. |
| 4 | Eingaben | ✅ | AK-32 ist unverändert. |
| 5 | Sicherheit | ✅ | Keine Secrets, keine Kundendaten im öffentlichen Repo. |
| 6 | Datenschutz | ✅ | Die drei Wege, Einzelne zu erkennen, aus dem 2. Durchlauf sind geschlossen. Dass `docs/dsgvo.md` fehlt, steht als ⚠️ in Frage 7. |
| 7 | Mensch im Loop | ✅ | Der Bericht geht erst nach Freigabe durch das Beratungsteam weiter (AK-25). Bei Verdacht wird die Freigabe gesperrt (AK-24). |
| 8 | Zerstörerisches | ✅ | AK-31 und AK-34 sind sinngemäß auf Aggregate und Bericht angepasst. |
| 9 | Code-Qualität | – | kein Code |
| 10 | Abhängigkeiten | – | keine |
| 11 | Fehler | ✅ | wie zuvor (AK-1, AK-32, AK-34) |
| 12 | Doku | ✅ | `reviews/specify-2.md` ist eingecheckt. Dieser Durchlauf gehört in eine eigene Datei (`reviews/specify-3.md`). In `zeiten.md` steht die Zeile „Spec“ noch auf „offen“ und muss vor dem Gate abgeschlossen werden. |

### Zusammenfassung für den Inhaber

Der Branch enthält weiterhin nur den fachlichen Entwurf, kein Programm. Die drei Datenschutz-Lücken aus dem letzten Review sind sauber geschlossen. Das geschieht vor allem durch zwei Entscheidungen: Gespeichert werden nur noch Zählwerte, keine einzelnen Spiele. Und am Ende gibt es genau einen Bericht pro Gruppe.

Diese Sparsamkeit hat eine Folge: Ob die Einstufungsregeln in der Praxis fair sind, lässt sich mit echten Daten nicht mehr prüfen. Die Spec verspricht das aber noch (Frage 3). Entscheide, wie die Regeln stattdessen überprüft werden sollen.

Lege außerdem fest, wann genau eine Gruppe als abgeschlossen gilt. Danach fehlen für die Freigabe noch die Antworten auf die blockierenden Fragen 1, 4, 5 und 7.
