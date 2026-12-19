---
description: 'SDD Stufe 2 – Plan und Tasks erstellen und auf Konsistenz prüfen'
argument-hint: '<NN-name>'
---

SDD-Stufe 2 **Plan** gemäß `docs/prozess/sdd-ablauf.md` (verbindlich über `CONSTITUTION.md`).

Vorhaben: $ARGUMENTS

1. Prüfe, dass `specs/<NN-name>/spec.md` den Status `Freigegeben` oder `Geklärt` mit Freigabe hat. Wenn nicht: abbrechen und darauf hinweisen.
2. Lies vorhandene `plan.md` und `tasks.md` in `specs/<NN-name>/` und ergänze nur fehlende Angaben. Behalte Entscheidungen, Task-IDs, Zuordnungen, Status und Nachweise bei. Fehlt nur die Analyse, gehe direkt zu „Konsistenz prüfen“. Lege nur einen fehlenden Plan aus `specs/_vorlagen/plan.md` an.
3. Beschreibe das **Wie**: Ansatz, Bausteine, Abhängigkeitsrichtungen, Datenmodell, Schnittstellen, Schritte (je ein PR), Teststrategie je AK.
4. Wähle die einfachste Lösung, die alle AKs erfüllt (Artikel XI, XV). Begründe jede neue Abhängigkeit.
5. Fülle „Abnahmetests“ im Plan je PR-Gruppe aus. Lege für jede Architekturentscheidung ein ADR in `docs/adr/` an.
6. Berührt der Plan Artikel, die im Constitution-Check der Spec fehlen, ergänze sie dort (der Plan hat keinen eigenen Check).

## Tasks planen

1. Schreibe bestehende Tasks fort. Lege `specs/<NN-name>/tasks.md` nur dann aus `specs/_vorlagen/tasks.md` an, wenn die Datei fehlt.
2. Zerlege jeden Plan-Schritt in Tasks, die einzeln prüfbar sind, und fasse sie zu PR-Gruppen von 1–5 Tasks zusammen.
3. Jede Task bekommt: AK-Bezug, Test, Abhängigkeiten, PR-Gruppe, Plan-Abschnitt und Dateien. Eine Task ohne AK gibt es nicht.
4. Plane je PR-Gruppe die AK-Zuordnung unter „Abnahmetests“ und wähle für den Testentwurf ein anderes starkes Modell als für Umsetzung und Ausweichmodell. Jede Task bekommt ein Modell, ein Ausweichmodell und einen Satz Begründung nach `sdd-ablauf.md` („Modellwahl“) und der Modellzuordnung des Inhabers. Eine Task für ein lokales Modell braucht ein vollständiges Kontextpaket (Dateien, Schnittstellen, Test), das in dessen Kontext passt.

## Konsistenz prüfen

Lies `CONSTITUTION.md` sowie `spec.md`, `plan.md` und `tasks.md` in `specs/<NN-name>/` und prüfe:

- Jedes AK hat mindestens eine Task und einen geplanten Abnahmetest. Prüfe je Gruppe die Schnittstellen, Testpfade, Browser-Tests für Oberflächen und die Trennung von Testmodell, Umsetzung und deren Ausweichmodell.
- Jede Task verweist auf ein AK (kein Code ohne Auftrag, Artikel XV).
- Plan und Tasks widersprechen weder der Spec noch der Constitution.
- Abhängigkeiten und Reihenfolge sind schlüssig, nichts ist doppelt.
- Jede Task hat PR-Gruppe, Plan-Abschnitt, Dateien, Modell und Ausweichmodell; Tasks mit Secrets sind nur lokalen Modellen zugeordnet.

Trage das Ergebnis in den Abschnitt „Analyse“ von `tasks.md` ein. Behebe Lücken und wiederhole die Prüfung. Ändert sich die Spec, hole ihre Freigabe erneut ein. Bitte erst bei geschlossener Analyse um gemeinsame Freigabe von Plan, Tasks und Modellwahl. Bei laufenden Vorhaben gilt die Übergangsregel in `sdd-ablauf.md` („Laufende Vorhaben“). Frage nur nach fehlenden Freigaben. Dokumentiere Umfang und Datum der Zustimmung in `plan.md`.

Zeit: Trage die Arbeitszeit dieser Stufe mit Modell in `specs/<NN-name>/zeiten.md` ein (Systemuhr; Warten auf den Inhaber zählt nicht).
