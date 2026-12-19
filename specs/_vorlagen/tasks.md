# NN – Titel: Tasks

> Stand: JJJJ-MM-TT
> Bezug: `spec.md`, `plan.md` (gemeinsame Freigabe mit den Tasks)
> SDD-Stufen: 2 Plan · 3 Implement

## Tasks

| ID   | Task | AK   | Test | Abhängig von | PR    | Plan-Abschnitt | Dateien | Modell | Ausweichen | Warum | Status |
| ---- | ---- | ---- | ---- | ------------ | ----- | -------------- | ------- | ------ | ---------- | ----- | ------ |
| T-01 |      | AK-1 |      | –            | PR-01 |                |         |        |            |       | ⬜     |

Status: ⬜ offen · 🔄 in Arbeit · ✅ erledigt (gesetzt beim Abschluss der PR-Gruppe)

Spalten (`sdd-ablauf.md`, „Modellwahl“ und „Schlanke Steuerung“):

- **PR:** Tasks mit derselben Kennung bilden zusammen einen überprüfbaren PR (1–5 Tasks, Artikel III). Abhängigkeiten zeigen nur auf Tasks im selben oder in einem früheren PR.
- **Plan-Abschnitt** und **Dateien:** Überschrift aus `plan.md` und die Dateien, die die Task anlegt oder ändert. Daraus entsteht das Kontextpaket der Sitzung.
- **Modell**, **Ausweichen**, **Warum:** ausführendes Modell, Ausweichmodell und ein Satz Begründung, nach der Modellzuordnung des Inhabers. Bei gleichwertigen Modellen steht beides mit „nach Kontingent“. Der Inhaber bestätigt die Zuordnung mit der Aufgabenliste.

Arbeitszeit steht in `zeiten.md`, nicht hier.

## Abnahmetests je PR-Gruppe

In Stufe 2 AK, geplanten Test, Pfad und Testmodell eintragen. In Stufe 3 vor der Umsetzung Testnamen, Ergebnis und Commit ergänzen. Korrekturen mit AK-Bezug zusätzlich festhalten.

| PR    | AK   | Testname | Datei | Testmodell | Testcommit | Erstlauf |
| ----- | ---- | -------- | ----- | ---------- | ---------- | -------- |
| PR-01 | AK-1 |          |       |            |            |          |

## Regeln für die Umsetzung (Stufe 3)

Vor der ersten Task die Abnahmetests nach `sdd-ablauf.md` separat committen. Andere Modelle setzen um und lassen diese Tests unverändert.

1. Ergänzenden Test zur Task schreiben, der zunächst fehlschlägt
2. Minimalen Code schreiben, bis der Test grün ist (Artikel XV)
3. Aufräumen, Lint, Typecheck, alle fälligen Tests grün, zum Gruppenabschluss alle, Commit auf dem Branch der PR-Gruppe
4. Nach der letzten Task der PR-Gruppe: Review, Status aktualisieren, PR mit Constitution-Checkliste

## Analyse (Stufe 2)

| Prüfung                                                | Ergebnis |
| ------------------------------------------------------ | -------- |
| Jedes AK hat mindestens eine Task                      |          |
| Jedes AK hat einen Test                                |          |
| Jede Task verweist auf ein AK (kein Code ohne Auftrag) |          |
| Kein Widerspruch zu Spec, Plan oder Constitution       |          |
| Reihenfolge und Abhängigkeiten schlüssig               |          |
| PR-Gruppe, Plan-Abschnitt, Dateien und Modell je Task  |          |

Gefundene Lücken und ihre Behebung:

-
