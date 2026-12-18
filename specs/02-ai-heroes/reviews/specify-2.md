## Review: feature/ai-heroes-spec (eb0c01c) · Vorhaben 02-ai-heroes · Tasks – (Stufe 1 Specify, 2. Durchlauf)

Ergebnis: ✅ mergebar (keine 🔴). Drei 🟡 sollten vor der Spec-Freigabe ⛔ behoben werden.

**Geprüft:** Der Diff `origin/main...eb0c01c` enthält nur drei Dateien: `specs/02-ai-heroes/spec.md`, `zeiten.md` und `reviews/specify.md`. Ich habe alle drei vollständig gelesen. Abgeglichen habe ich sie mit `CONSTITUTION.md`, `docs/prozess/code-review.md`, `sdd-ablauf.md`, `governance.md` (Abschnitt „Öffentlich vs. intern“) und `specs/_vorlagen/spec.md`. Außerdem habe ich `git diff 5c10142 eb0c01c` mit den Befunden des ersten Durchlaufs verglichen.

`prettier --check specs/02-ai-heroes/` ist grün. Tests, Lint und Typecheck habe ich nicht ausgeführt, weil der Diff keinen Code enthält. `docs/ai-heroes.html` liegt unversioniert im Arbeitsverzeichnis und gehört nicht zum Diff.

**Stand der Befunde aus dem 1. Durchlauf:** Alle acht sind behoben.

| #   | Befund                     | Behoben durch                                                                                  |
| --- | -------------------------- | ---------------------------------------------------------------------------------------------- |
| 1   | Gegenprobe ↔ AK-4/R6/AK-9  | Neue Definition `spec.md:46`: gilt für jede Rolle, auch für die führende. AK-9 ergänzt (`:125`) |
| 2   | Zeitstempel                | AK-33 (`:174`): keine genauen Spielzeiten, Reihenfolgen oder gemeinsamen Kennungen; gemeinsamer Fristtermin |
| 3   | Missbrauch des Links       | AK-24 (`:155`): Sperre bei auffälligen Abschlüssen, Hinweis im Bericht                          |
| 4   | Quelle bei R3              | `:72`: „Kompetenz in Discovery/Exploration“                                                     |
| 5   | Text für Rising Heroes     | AK-17 (`:143`): eigener Text                                                                    |
| 6   | Folge eines Widerrufs      | AK-19 (`:145`)                                                                                  |
| 7   | Schrittweite der Rundung   | AK-23 (`:154`): 5 Prozentpunkte                                                                 |
| 8   | Verweis auf die Demo       | `:5`: „nicht eingecheckt, nur Anschauung“                                                      |

### Befunde

| # | Grad | Datei:Zeile | Befund | Fehlerfall | Artikel |
|---|---|---|---|---|---|
| 1 | 🟡 | `specs/02-ai-heroes/spec.md:152` (AK-21), `:154` (AK-23) | AK-23 sperrt nur *wählbare* Zeitfenster. Nacheinander freigegebene Berichte derselben Gruppe sind nicht abgedeckt. AK-21 zeigt außerdem oberhalb der Mindestzahl die genaue Zahl der Durchgänge. Die Spec nennt „Differenzbildung über Zeiträume“ selbst als Risiko (`:211`), kein AK deckt es aber ab. | Bericht 1: 10 Durchgänge, hohes Interesse an Coding bei 30 %. Danach spielt genau eine weitere Person. Bericht 2: 11 Durchgänge, 4 von 11 = 36 %, gerundet 35 %. Wer beide Berichte nebeneinanderlegt, weiß, dass die neue Person hohes Interesse an Coding hat. Die Rundung auf 5 Punkte verhindert das bei kleinen Gruppen nicht. Vorschlag: In einem AK festlegen, dass ein neuer Bericht erst nach mindestens _n_ weiteren Durchgängen freigegeben wird, oder dass die Zahl der Durchgänge nur gerundet erscheint. Die Werte ergänzt Frage 4. | VIII |
| 2 | 🟡 | `spec.md:153` (AK-22), `:224` (Frage 5) | Die Mindestzahl in AK-22 bezieht sich auf „Durchgänge“. Nach dem Vorschlag zu Frage 5 zählen in der Auswertung aber nur Erstdurchgänge. Die Schwelle wird also an einer anderen Menge gemessen als die Menge, die angezeigt wird. | Mindestzahl 10. In einer Gruppe spielen 4 Personen zum ersten Mal, 6 Durchgänge sind Wiederholungen. AK-22 ist mit 10 Durchgängen erfüllt, die Auswertung zeigt aber Werte aus nur 4 Personen. Bei einer einzelnen Erstperson wären ihre Antworten direkt ablesbar. Vorschlag: „weniger *gezählte* Durchgänge (nach der Regel aus Frage 5)“. | VIII |
| 3 | 🟡 | `spec.md:144` (AK-18), `:174` (AK-33), `:146` (AK-20) | AK-18 verbietet einen *Verweis* zwischen Kontaktanfrage und Durchgang. Der Durchgang speichert aber das Ergebnis (AK-33), und die Kontaktanfrage darf freiwillig Rollen nennen. Ob das Beratungsteam einzelne Durchgänge einsehen kann, regelt kein AK. AK-20 und AK-21 schränken nur Management und Auswertung ein. | In einer Gruppe hat nur ein einziger Durchgang die Kombination „Hero AI Guardian + Rising Hero Coding“. Eine Kontaktanfrage nennt genau diese Rollen. Das Beratungsteam findet über das Ergebnis den einzigen passenden Durchgang und sieht alle Antworten der Person. Die Person hat aber nur die Rollen freigegeben (S8: „getrennt von meinen Antworten“). Vorschlag: Ein AK legt fest, dass niemand einzelne Durchgänge einsehen kann, auch das Beratungsteam nicht, außer anonymisiert für Prüfzwecke. | VIII |
| 4 | ⚪ | `spec.md:155` (AK-24), `:174` (AK-33) | AK-24 setzt die Erkennungsschwelle fest auf „50 Abschlüsse in einer Minute“. Alle anderen Schwellen sind Startwerte im Plan bzw. offene Fragen. Die Erkennung braucht zudem Abschlusszeiten je Link. AK-33 verbietet genaue Spielzeiten in Durchgängen und Protokollen. | Die Umsetzung von AK-24 protokolliert Abschlusszeitpunkte je Link minutengenau und verstößt damit wörtlich gegen AK-33. Umgekehrt: Eine Person spielt 30-mal über zwei Stunden verteilt, das wird nie erkannt. Vorschlag: Die Schwelle als Startwert ins Regelwerk bzw. in Frage 5 aufnehmen. Im AK festhalten, dass der Zähler kurzlebig ist und nicht mit Durchgängen verknüpft wird. | II, VIII |

### Checkliste

| # | Prüfpunkt | ✅/❌/– | Anmerkung |
|---|---|---|---|
| 1 | Auftrag | ✅ | Der Diff enthält nur Spec, Zeitprotokoll und Review-Datei der Stufe 1. Keine Technik, kein Code. Die Vorlage ist eingehalten und sinnvoll ergänzt (Begriffe, Regelwerk, Abgrenzung). |
| 2 | Korrektheit | ✅ | Der Widerspruch bei der Gegenprobe ist aufgelöst, R1 bis R6 sind in sich stimmig. AK-5 und AK-9 sind mit R6 erfüllbar. Die offenen Stellen betreffen den Datenschutz (Punkt 6). |
| 3 | Tests | ✅ | Jedes AK nennt eine Testart, das Regelwerk ist über Referenzprofile prüfbar. AK-23 ist jetzt testbar. Bei AK-24 ist die Testbarkeit eingeschränkt (Befund 4). |
| 4 | Eingaben | ✅ | AK-32 verlangt eine Schema-Prüfung und dass kein Script ausgeführt wird. |
| 5 | Sicherheit | ✅ | Keine Secrets und nichts aus der Liste „Öffentlich vs. intern“: kein Kundenname, keine Ansprechperson, keine Konten. Zugriff nur für das Beratungsteam (AK-20, AK-26). |
| 6 | Datenschutz | ❌ | Die Zeitstempel-Lücke ist geschlossen. Offen bleiben drei Wege, Einzelpersonen zu erkennen: Differenz zwischen Berichten (Befund 1), Bezugsgröße der Mindestzahl (Befund 2), Abgleich über das Ergebnis (Befund 3). Dass `docs/dsgvo.md` fehlt, ist in Frage 7 korrekt als ⚠️ offen benannt. |
| 7 | Mensch im Loop | ✅ | Veröffentlichung durch das Beratungsteam (AK-27, AK-28), Auswertung erst nach Freigabe (AK-25). |
| 8 | Zerstörerisches | ✅ | Gruppen endgültig löschen nur nach Bestätigung, die vorher das Betroffene zeigt (AK-31). Löschen nach Frist wird protokolliert (AK-34). |
| 9 | Code-Qualität | – | kein Code |
| 10 | Abhängigkeiten | – | keine |
| 11 | Fehler | ✅ | Abgelehnte Links und Eingaben werden sichtbar (AK-1, AK-32), Löschläufe werden protokolliert (AK-34). |
| 12 | Doku | ✅ | Spec 01 bleibt bewusst unverändert. In `zeiten.md` steht die Zeile „Spec“ weiterhin auf „offen“ und muss vor dem Gate abgeschlossen werden. `reviews/specify.md` bewertet den älteren Stand 5c10142. Dieser Durchlauf gehört nach `code-review.md` in eine eigene Datei (z. B. `reviews/specify-2.md`). |

### Zusammenfassung für den Inhaber

Der Branch enthält weiterhin nur den fachlichen Entwurf für AI Heroes, kein Programm. Alle acht Punkte aus dem ersten Review sind sauber eingearbeitet, auch die Regel zur Gegenprobe und der Schutz über die Uhrzeit.

Offen sind drei Datenschutz-Lücken, über die sich einzelne Beschäftigte doch erkennen ließen:

- **Zwei Berichte nebeneinander:** Kommt zwischen zwei Berichten nur eine Person hinzu, lassen sich ihre Angaben ablesen.
- **Mindestzahl:** Die Mindestzahl zählt auch Wiederholungen. Eine Gruppe kann sie also mit wenigen echten Personen erreichen.
- **Seltene Rollen:** Nennt jemand bei der Kontaktanfrage eine seltene Rollenkombination, könnte das Beratungsteam die Spielantworten dieser Person finden.

Ausprobieren kannst du noch nichts. Entscheide vor der Freigabe diese drei Punkte und beantworte die blockierenden Fragen 1, 4, 5 und 7.
