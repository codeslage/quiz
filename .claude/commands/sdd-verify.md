---
description: 'SDD Stufe 4 – prüfen, ob die Umsetzung die Spec erfüllt'
argument-hint: '<NN-name>'
---

SDD-Stufe 4 **Verify** gemäß `docs/prozess/sdd-ablauf.md` (verbindlich über `CONSTITUTION.md`).

Vorhaben: $ARGUMENTS

1. Prüfe, dass alle Tasks in `specs/<NN-name>/tasks.md` erledigt und nach `main` gemergt sind. Bringe den Stand mit `/release` (Schritte 1–4) als Release-Kandidat auf int. **Gibt es noch kein int (bis Phase S):** kein `/release`; abgenommen wird auf dem aktuellen `main` (`sdd-ablauf.md`, „Verify ohne int“).
2. Weise mit dem benannten Test aus `tasks.md` (bei Altgruppen aus dem Testplan) jedes AK aus `spec.md` **auf int** nach (Testlauf oder Protokoll des manuellen Tests). Ohne int: auf `main` – Tests lokal und in der CI, geplante Läufe auf `main` neu starten, manuelle Tests aus den Protokollen.
3. Stelle sicher, dass für jeden PR ein Code-Review nach `docs/prozess/code-review.md` vorliegt und keine 🔴-Befunde offen sind. Fehlt es, starte das Review nach `code-review.md`. Nenne dem Prüfer **nur** Branch/PR und Vorhaben – keine eigene Einschätzung.
4. Verify meldet nur: keine Reparaturen und keine eigenen Hilfsskripte. Befunde gehen zurück nach Stufe 3 bzw. als Klasse K oder M.
5. Lege `specs/<NN-name>/retro.md` aus `specs/_vorlagen/retro.md` an und fülle den Abschnitt „Abnahme“.
6. Ende mit der Bitte um Abnahme auf int durch den Inhaber (Gate ⛔). Die Abnahme ist die Freigabe für prod; danach `/release` fortsetzen. Ohne int: Abnahme auf `main`, danach direkt Stufe 5.

Zeit: Trage die Arbeitszeit dieser Stufe mit Modell in `specs/<NN-name>/zeiten.md` ein (Systemuhr; Warten auf den Inhaber zählt nicht).
