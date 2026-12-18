## Nachprüfung: feature/ai-heroes-spec (Commit 12d68c2) · Vorhaben 02-ai-heroes · Stufe 3 Plan

Ergebnis: ✅ mergebar (alle 6 Befunde behoben, keine offenen 🔴 oder 🟡)

### Stand der Befunde aus `reviews/plan.md`
| # | Grad | Status | Beleg |
|---|---|---|---|
| 1 | 🟡 | ✅ behoben | `plan.md:192` und ADR 0006 Z. 29: Beim Veröffentlichen ersetzt der Server die IDs durch zufällige UUIDs und mischt die Optionen unabhängig von ihrer Bewertung. Die Zuordnung bleibt im Inhaltsstand stabil. Ein Test mit den IDs `best` und `coding-comp-1` prüft Antwort und DOM. |
| 2 | 🟡 | ✅ behoben | `plan.md:161`: Die Regel gilt jetzt nur, wenn mindestens ein Feld unterdrückt ist. In der Testzeile `plan.md:274` steht der neue Fall „5/5/5/5 vollständig sichtbar“. Die Beispiele 9/1 und 10/0/0/0 gehen mit der neuen Regel weiter auf. |
| 3 | 🟡 | ✅ behoben | `plan.md:177`: `last_contact_at` ist NOT NULL und beim Anlegen gleich `created_at`. Der Test zu AK-34 (`plan.md`, Testtabelle) legt den Kontakt über das echte Formular an und setzt kein Datum von Hand. Damit wäre ein Fehler beim Startwert sichtbar. |
| 4 | ⚪ | ✅ behoben | `plan.md:84`: Im Pilot ist genau eine Aufgabe je Rolle und Dimension zulässig. Dazu steht ein Hinweis, dass die 48 Plätze damit voll belegt sind. |
| 5 | ⚪ | ✅ behoben | `plan.md:158`: Der Client sperrt die Eingabe beim Absenden und wiederholt nicht automatisch. Ein E2E-Test prüft Doppelklick und verlorene Antwort. |
| 6 | ⚪ | ✅ behoben | `plan.md:274`: AK-23 ist jetzt „Unit + Integration“. |

### Neue Hinweise (⚪, blockieren nicht)
| # | Grad | Datei:Zeile | Befund | Fehlerfall | Artikel |
|---|---|---|---|---|---|
| 7 | ⚪ | specs/02-ai-heroes/plan.md:273 | Bei AK-22 steht `report.test.ts` (Unit) weiter unter „Integration + E2E“. Eine E2E-Datei ist dort nicht genannt. Das ist dieselbe Ungenauigkeit wie Befund 6, nur in der Zeile darüber. | Keine Lücke in der Abdeckung. Wer die Tasks in Stufe 4 aus der Testart ableitet, plant aber einen E2E-Test, den es nicht gibt. | II |
| 8 | ⚪ | specs/02-ai-heroes/plan.md:84, :158 | Zwei Sätze sind unklar. „Die Redaktion erklärt, …“ lässt offen, ob die Admin-Oberfläche diesen Hinweis anzeigt oder ob nur die Doku ihn enthält. Bei „verlorene Antwort“ fehlt, was die Person danach sieht: eine Fehlermeldung und ob sie von Hand erneut senden darf. | In Stufe 4 entsteht eine Task ohne klares Akzeptanzziel. Ein Senden von Hand nach der Fehlermeldung würde wieder doppelt zählen. Das ist nach ADR 0006 hingenommen, sollte im Plan aber ausdrücklich stehen. | IV |

### Geprüft
- Den Diff 0e76129..12d68c2 für `plan.md`, ADR 0006 und `reviews/plan.md` habe ich gelesen.
- Prettier ist auf allen drei Dateien grün. cspell hat 2 Dateien geprüft und nichts gefunden; die dritte Datei hat cspell vermutlich wegen einer Ausschlussregel übersprungen.
- markdownlint lief nicht, es ist lokal nicht installiert.
- Die übrigen Punkte der Checkliste habe ich nicht erneut geprüft. Der Diff berührt sie nicht.

### Zusammenfassung für den Inhaber
Alle sechs Punkte aus dem ersten Review sind sauber nachgezogen. Antwort-Kennungen verraten nichts mehr. Die Regel zum Ausblenden kleiner Felder ist eindeutig und hat einen eigenen Testfall. Kontaktanfragen haben ab dem Anlegen immer ein Datum für die Löschfrist. Offen sind nur zwei kleine Formulierungen, die man vor oder in Stufe 4 klären kann: was die Person nach einer verlorenen Antwort sieht und wo der Hinweis für die Redaktion erscheint. Der Plan kann aus meiner Sicht freigegeben werden.
