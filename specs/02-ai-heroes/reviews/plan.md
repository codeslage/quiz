## Review: feature/ai-heroes-spec (Plan-Commit 0e76129) · Vorhaben 02-ai-heroes · Tasks – (Stufe 3 Plan)

Ergebnis: ✅ mergebar (keine 🔴, drei 🟡 vor der Plan-Freigabe empfohlen)

### Befunde
| # | Grad | Datei:Zeile | Befund | Fehlerfall | Artikel |
|---|---|---|---|---|---|
| 1 | 🟡 | specs/02-ai-heroes/plan.md:76, :192 (ADR 0006) | `tasks[].id` und `options[].id` werden in der Redaktion frei vergeben und gehen unverändert an den Browser. Der Plan sagt aber, Bewertung und Rolle verlassen den Server vor dem Reveal nie (:14). Weder eine Schema-Regel noch serverseitig vergebene, nichtssagende IDs sichern das ab. Auch die Reihenfolge der Optionen ist nicht geregelt. | Die Redaktion legt die Option-ID `best` oder die Aufgaben-ID `coding-comp-1` an. Diese IDs stehen dann im DOM und in der Netzwerkantwort von `step`. Spielende können die beste Antwort oder die Rolle ablesen, und der strikte Ausgabe-Test aus AK-7 bleibt trotzdem grün. | VII, AK-7 |
| 2 | 🟡 | specs/02-ai-heroes/plan.md:161 | Die Regel zur Gegenunterdrückung ist wörtlich auch dann erfüllt, wenn noch gar kein Feld unterdrückt ist, denn eine leere Menge hat die Summe 0, also weniger als 5. | In der Zeile 5/5/5/5 (N = 20) wird ein Feld mit 5 unterdrückt, obwohl kein Feld unter der Grenze liegt. Der Bericht wird dadurch ohne Grund dünner. Nötig ist die Bedingung „mindestens ein Feld unterdrückt und Summe < 5“, dazu ein Testfall in `report.test.ts`. | II, AK-23 |
| 3 | 🟡 | specs/02-ai-heroes/plan.md:177, :238 | Für `last_contact_at` ist beim Anlegen kein Wert festgelegt (weder NOT NULL noch `created_at` als Startwert). Der Löschlauf richtet sich aber nur nach `last_contact_at`. | Ist das Feld nach dem Absenden NULL, trifft „`last_contact_at` + 12 Monate“ nie zu, und die Kontaktanfrage wird nie gelöscht. Damit ist AK-34 verletzt. Der Testfall „12 Monate ± 1 Tag“ fällt das nicht auf, wenn er das Feld selbst setzt. | VIII, AK-34 |
| 4 | ⚪ | specs/02-ai-heroes/plan.md:84, :88 | Regel 1 verlangt „jeweils mindestens eine“ Discovery-Aufgabe, aber Regel 5 (_max_ = 48) lässt praktisch nur genau eine Aufgabe je Rolle und Dimension zu. | Ein Inhalt mit zwei Aufgaben je Dimension hat schon 48 Discovery-Aufgaben. Mit Gegenproben und Validation kommt der schlimmste Fall auf über 48, und das Veröffentlichen wird abgelehnt. Das ist korrekt, steht aber nicht im Plan und verwirrt die Redaktion. | XV |
| 5 | ⚪ | specs/02-ai-heroes/plan.md:158 | Jede `step`-Anfrage mit vollständigen Antworten zählt. Das gilt auch für einen erneut gesendeten letzten Schritt, etwa nach einem Doppelklick oder einem Retry. ADR 0006 nimmt das für Manipulation in Kauf, für ehrliche Spielende ist es aber nicht geregelt. | Wenn der letzte Request zweimal gesendet wird, ergibt das zwei gewertete Erstspiele. Der Plan sollte festhalten, dass der Client den letzten Schritt nur einmal sendet und nicht automatisch wiederholt. | AK-24 |
| 6 | ⚪ | specs/02-ai-heroes/plan.md:274 | `report.test.ts` ist ein Unit-Test (rein), steht aber unter „Integration“. | Das ist nur eine Ungenauigkeit in der Zuordnung, ohne Auswirkung auf die Abdeckung. | II |

### Checkliste
| # | Prüfpunkt | ✅/❌/– | Anmerkung |
|---|---|---|---|
| 1 | Auftrag | ✅ | Jeder Schritt verweist auf AKs, und AK-1 bis AK-37 sind alle zugeordnet. Der Diff gegen `main` enthält zusätzlich `.github/dependabot.yml` aus #27. Das kommt vom Basisstand und nicht aus diesem Plan. |
| 2 | Korrektheit | ✅ | Ich habe die Aufgabenzahlen der Profile P1–P10 nachgerechnet (32/34/36/48), ebenso die Schwellen (7/9, 5/9), die Dauern und _k_ = 2 → 40. Alles stimmt. Offen ist nur die Randregel in Befund 2. |
| 3 | Tests | ✅ | Jedes AK hat Testart und Ort. Die Referenzprofile laufen über alle Rotationen, dazu ein Eigenschaftstest für _max_. Befund 2 braucht einen eigenen Fall. |
| 4 | Eingaben | ✅ | Zod prüft strikt an `step`, `contact`, den Admin-Formularen und `.env`. Der Server rechnet jeden Schritt nach. |
| 5 | Sicherheit | ✅ | Das Team hat eine eigene Liste, Tokens liegen nur als Hash vor, `checkOrigin` ist aktiv, Kundennamen stehen nicht im Repo. Siehe Befund 1. |
| 6 | Datenschutz | ✅ | Es gibt keine Spieltabelle, Kontakte liegen getrennt, und das Schwärzen der Logs ist geplant. Der ⚠️ zu VIII (dsgvo.md, Rechtsgrundlage) ist begründet. Siehe Befund 3. |
| 7 | Mensch im Loop | ✅ | Inhalte gehen erst nach dem Veröffentlichen raus, der Bericht erst nach der Freigabe. Den KI-Demo-Inhalt prüft der Inhaber. |
| 8 | Zerstörerisches | ✅ | Löschen nur über eine Bestätigungsseite oder nach Frist. Die Migration fasst keine Quiz-Tabellen an. |
| 9 | Code-Qualität | ✅ | Die Modulgrenzen Quiz ↔ Heroes und reports ↔ contacts werden per Lint geprüft. Es gibt kein gemeinsames Gerüst auf Vorrat. |
| 10 | Abhängigkeiten | ✅ | Keine neuen. |
| 11 | Fehler | ✅ | Ablehnungen und Löschläufe werden ohne Inhalte protokolliert, und der Start bricht bei ungültiger Konfiguration ab. |
| 12 | Doku | ✅ | ADR 0005–0008 sind als „Vorgeschlagen“ angelegt, das Runbook ist in Schritt 10 geplant, `project-words.txt` ist ergänzt. cspell und Prettier sind grün. markdownlint ist lokal nicht installiert und lief deshalb nicht. Die Zeile „Plan“ in `zeiten.md` ist noch offen, was zur Stufe passt. |

### Zusammenfassung für den Inhaber
Der Plan setzt AI Heroes als eigenen Bereich in der bestehenden App um. Einzelne Spiele werden dabei nie gespeichert, sondern nur Zähler, und am Ende entsteht genau ein Bericht pro Gruppe. Die Rechenbeispiele für die Hero Card und die Spieldauer habe ich nachgerechnet, sie stimmen. Vor der Freigabe sollten drei Punkte im Plan nachgeschärft werden:
- Die Kennungen von Aufgaben und Antworten dürfen nicht verraten, welche Antwort die beste ist oder zu welcher Rolle die Aufgabe gehört.
- Die Regel zum Ausblenden kleiner Felder im Bericht muss eindeutig sein.
- Kontaktanfragen brauchen ab dem Anlegen ein Datum, damit sie nach zwölf Monaten sicher gelöscht werden.

Später lohnt es sich, auszuprobieren, ob im Browser vor dem Ende irgendwo eine Rolle oder eine „beste Antwort“ zu erkennen ist.
