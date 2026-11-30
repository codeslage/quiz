# KI-Kompetenz-Quest (Seed)

Das erste Quiz der Plattform (AK-23). Die Inhalte sind aus der **KI-Kompetenz-Quest** abgeleitet, die der Inhaber am 2026-11-26 als einzelne HTML-Datei geliefert hat.

- **Lizenz der Vorlage:** MIT („frei nutzbar, veränderbar und weitergebbar“, Hinweis im Kopf der Datei). Die Datei selbst liegt nicht im Repo (Spec, Frage 10), nur diese abgeleiteten Daten.
- **Prüfsumme der Vorlage (SHA-256):** `39524e310bac2916c7dc19bf925c1369ddda72e073089937ce28dcd7ad8f7e06`

## Dateien

| Datei                  | Inhalt                                                                                                                                                                                 |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `content.json`         | Bereiche, 15 Fragen, Ränge und Regeln im Format `QuizContent` (`src/domain/content.ts`). IDs: Bereiche wie im Original (`grund`, `prompt`, …), Fragen `q01`–`q15`, Antworten `q01-1` … |
| `reference-cases.json` | Vier Referenzfälle mit den Werten, die die Original-Datei selbst ausgibt (Rang, Prozent, XP, längste Serie, Bereiche, verdiente Abzeichen, Tipps). Grundlage für AK-4.                 |

## So sind die Daten entstanden

1. Die Vorlage lag lokal unter `.local/ki-kompetenz-quest.html` (gitignored), Prüfsumme wie oben.
2. Ein einmaliges Hilfsskript (nicht im Repo) hat das Original-Script in Node mit einer kleinen DOM-Attrappe ausgeführt. Es hat die Konfiguration (`AREAS`, `Q`, `RANKS`) ausgelesen und jeden Referenzfall durchgespielt. Rang, Prozent, XP, Serie, Bereiche, Abzeichen und Tipps stammen aus dem HTML, das die Original-Funktion `result()` erzeugt. Sie sind also nicht nachgerechnet.
3. Referenzfälle: `alles-beste` (je Frage die Antwort mit den meisten Punkten), `alles-schlechteste` (die mit den wenigsten), `gemischt` (Antwort Nummer _Fragenindex modulo Antwortzahl_), `serie-mit-bruch` (beste Antworten, nur Frage 8 die schlechteste).

## Abweichungen vom Original

- **Einleitung:** Der Satz „Deine Antworten bleiben in deinem Browser.“ fehlt, weil die Plattform Durchgänge anonym speichert. Den Hinweis dazu zeigt die Startseite (AK-7).
- **Regeln als Daten:** Die Konstanten `XP_PER_POINT`, `STREAK_BONUS`, `STREAK_MAX`, `BADGE_AT` und `STREAK_BADGE`, die Tipp-Schwelle 0,8 und höchstens zwei Tipps stehen in `rules`. Ein „Volltreffer“ ist die höchste Punktzahl der Frage. In der Quest ist das bei jeder Frage 3, deshalb ändert sich am Ergebnis nichts.
- **Gestaltung:** Die Farben und Formen der Quest stehen in `src/styles/quiz.css`. Zwei Stellen sind wegen der Kontrastprüfung (AK-24) geändert: Die goldene Punktezeile ist im hellen Modus dunkler, und offene Abzeichen sind gestrichelt statt halbtransparent.
