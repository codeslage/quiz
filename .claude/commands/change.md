---
description: 'Kleine Änderung (Klasse K) mit Change-Seite durchführen'
argument-hint: '<kurzname> <Beschreibung>'
---

Kleine Änderung gemäß `docs/prozess/aenderungsklassen.md` (Klasse K).

Änderung: $ARGUMENTS

1. Prüfe die Einstufung: Ist es wirklich K? Bei neuen AKs oder neuem Nutzerverhalten → stattdessen `/sdd-specify`. Bei reinem Text/Update ohne Risiko → M (nur PR mit Was/Warum).
2. Lege `changes/JJJJ-MM-TT-<kurzname>.md` aus `specs/_vorlagen/change.md` an und fülle Ziel, Änderung, Risiko & Rückweg, Nachweis sowie Modell und Ausweichmodell (`sdd-ablauf.md`, „Modellwahl“). Trage die Arbeitszeit ein (Systemuhr, Warten auf den Inhaber zählt nicht). Bei Infra: `tofu plan` ausführen und den relevanten Auszug einfügen.
3. Bitte den Inhaber um Freigabe der Change-Seite und warte darauf.
4. Branch `feature/<kurzname>`, zuerst den Test (bei Bugfix: Test, der den Fehler zeigt), dann die Änderung.
5. PR erstellen, Review nach `code-review.md` starten (nur Branch und Change-Datei nennen), Kurzreview mit Modell je Befund in die Change-Seite übernehmen, 🔴-Befunde beheben.
6. Merge erfolgt automatisch nach `release.md`, wenn CI grün und kein 🔴 offen ist, außer bei den dort genannten Ausnahmen (u. a. PRs, die veröffentlichen): Die mergt nur der Inhaber.
