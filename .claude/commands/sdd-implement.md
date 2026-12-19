---
description: 'SDD Stufe 3 – nächste Task(s) testgetrieben umsetzen'
argument-hint: '<NN-name> [T-xx]'
---

SDD-Stufe 3 **Implement** gemäß `docs/prozess/sdd-ablauf.md` (verbindlich über `CONSTITUTION.md`).

Vorhaben/Task: $ARGUMENTS

1. Prüfe, dass der Plan samt Tasks und Modellwahl freigegeben ist und die Analyse in `tasks.md` keine offenen Lücken hat. Bei Lücken zurück zu `/sdd-plan`. Bei laufenden Vorhaben zählen auch getrennte Freigaben für unveränderte Teile. Hole nur fehlende Zustimmungen beim Inhaber ein, dokumentiere sie mit Umfang und Datum in `plan.md` und beginne erst dann mit der Umsetzung.
2. Nimm die genannte Task bzw. die nächste offene Task, deren Abhängigkeiten erledigt sind. Arbeite je Task in einer **frischen Sitzung** mit dem Kontextpaket (Task-Zeile, AKs, Plan-Abschnitt, Dateien) und mit dem Modell aus `tasks.md` (`sdd-ablauf.md`, „Schlanke Steuerung“, „Modellwahl“). Ein lokales Modell erst prüfen: läuft es? Wenn nicht und es nicht startet: Ausweichmodell nach den Regeln oder den Inhaber fragen.
3. Arbeite auf dem Branch der PR-Gruppe. Vor der ersten Task führe „Abnahmetests zuerst“ aus `sdd-ablauf.md` mit `test-autor` aus. Prüfe vor jeder Umsetzung die Zuordnung und den Testcommit. Ändere die Abnahmetests nie. Bei Testfehlern zurück zum Testautor. Schreibe zuerst einen ergänzenden Test zur Task, der fehlschlägt, dann den minimalen Code, bis er grün ist. Sind die Tests nach zwei Versuchen rot, übernimmt das Ausweichmodell.
4. Halte Artikel XV ein: kein toter Code, klare Modulgrenzen, Überflüssiges im selben PR entfernen.
5. Lint, Typecheck und alle fälligen Tests laufen lokal grün. Nur Abnahmetests für spätere Tasks derselben Gruppe dürfen bis dahin noch rot sein. Vor dem Review müssen alle Tests grün und manuelle Prüfungen protokolliert sein. Commit je Task. Trage die Arbeitszeit mit Modell in `zeiten.md` ein (Warten auf den Inhaber zählt nicht). Keine zerstörerischen Aktionen ohne Freigabe (Artikel V).
6. Nach der letzten Task der PR-Gruppe: Starte das Review nach `code-review.md`. Nenne dem Prüfer **nur** Branch und Vorhaben. Lege das Kurzreview unter `specs/<NN-name>/reviews/PR-xx.md` ab. Behebe 🔴-Befunde und lass das Review danach erneut laufen. Bei Risiko-PRs ist eine zweite Meinung durch ein anderes Modell möglich (`sdd-ablauf.md`).
7. Aktualisiere den Status in `tasks.md` und erstelle den PR mit ausgefüllter Constitution-Checkliste.
8. Gemergt wird nur der geprüfte Stand: grüner Pflicht-Check auf genau diesem Head (`gh pr checks`), dann `gh pr merge --match-head-commit <sha>`. Automatischer Merge nach `docs/prozess/release.md`, außer bei den dort genannten Ausnahmen (u. a. PRs, die veröffentlichen): Die mergt nur der Inhaber.
