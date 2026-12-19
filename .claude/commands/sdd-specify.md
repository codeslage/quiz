---
description: 'SDD Stufe 1 – Spec erstellen und offene Fragen klären'
argument-hint: '<NN-name> <Kurzbeschreibung>'
---

SDD-Stufe 1 **Specify** gemäß `docs/prozess/sdd-ablauf.md` (verbindlich über `CONSTITUTION.md`).

Vorhaben: $ARGUMENTS

1. Lies `CONSTITUTION.md`, `specs/01-vision.md`, `specs/02-architektur.md`, `specs/03-roadmap.md`.
2. Lies vorhandene `spec.md` und `zeiten.md` in `specs/<NN-name>/` und schreibe sie fort. Lege nur fehlende Dateien aus der jeweiligen Vorlage in `specs/_vorlagen/` an. Behalte bisherige Entscheidungen und Zeitnachweise bei. Hänge neue Arbeitszeit als weitere Zeile an.
3. Beschreibe nur **Was** und **Warum** – keine Technik, keine Tools, keine Code-Struktur.
4. Formuliere Akzeptanzkriterien so, dass jedes testbar ist.
5. Fülle den Constitution-Check nur für die Artikel aus, die das Vorhaben berührt (✅ oder ⚠️ mit Begründung).
6. Sammle alles Unklare als offene Fragen und markiere, welche blockieren.
7. Liste die noch nicht umgesetzten Vorschläge aus früheren Retros (`specs/*/retro.md`, Abschnitt „Was ändern wir?“). Lege überfällige dem Inhaber vor (`sdd-ablauf.md`, „Retro-Vorschläge werden umgesetzt“).
8. Prüfe Begriffe, Randfälle und Widersprüche zur Constitution. Stelle Fragen gesammelt mit Vorschlag, höchstens fünf auf einmal, blockierende zuerst. Dokumentiere Antworten und bewusst vertagte Fragen. Aktualisiere AKs und Constitution-Check.
9. Solange Blocker offen sind, bleibe in Specify. Setze danach den Status auf `Geklärt` und bitte um Freigabe. Erst nach Zustimmung auf `Freigegeben` setzen. Schreibe keinen Code.

Zeit: Erfasse die Arbeitszeit mit Modell in `zeiten.md` nach der Systemuhr. Wartezeit zählt nicht.
