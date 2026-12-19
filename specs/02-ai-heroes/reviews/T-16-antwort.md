## Review `feature/ai-heroes-antwort` · `d0ed2ac` gegen main

> Reviewer: GPT-6.2 Sol über Codex (Prüfanweisung `code-reviewer`), 2026-12-19. Befunde gekürzt; Nachtrag am Ende.

Ergebnis: ❌ blockiert (5 🔴)

| #   | Grad | Stelle                    | Befund                                                                                                                                        |
| --- | ---- | ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | 🔴   | `play.ts:187`             | Gehaltenes Enter: Die Tastenwiederholung trifft „Weiter“ und blendet die Rückmeldung aus, bevor sie gelesen wird.                             |
| 2   | 🔴   | `play.ts:190`             | Rückmeldung wird mit Text eingefügt, Fokus springt auf „Weiter“; Screenreader sagen sie nicht zuverlässig an.                                 |
| 3   | 🔴   | `heroes.css:31`           | Dunkelmodus: Fokuskontur ist Limette, die Farbe der Auswahl; der Test verglich nur die Hintergrundfarbe.                                      |
| 4   | 🔴   | `heroes.css:421`          | Änderung greift in die Einladung nach der Hero Card ein (Limette mit Häkchen statt Unterstreichung).                                         |
| 5   | 🔴   | `tasks.md:60`, `b62611f`  | Implementierung und Tests in einem Commit; kein unabhängiger Abnahmeteststand, keine Modelltrennung.                                          |

Verifiziert vom Reviewer: Umwählen sendet nichts, Bestätigen übernimmt die letzte Wahl, Doppelklick löst einmal aus; Tab, Leertaste, Pfeiltasten, reduzierte Bewegung; Antworttext mindestens 14,8:1 Kontrast in hell und dunkel; bestehende Assertionen zu AK-7, AK-8, AK-32 erhalten. Unit 294, Heroes-E2E 45, Lint, Typecheck grün.

## Nachtrag der Sitzung (Opus 5.5, 2026-12-19)

- **Befunde 1 und 2:** behoben. Der Fokus geht nach dem Bestätigen auf den Anfang der Rückmeldung (fokussierbar, sichtbare Kontur), „Weiter“ erreicht man mit Tab. Neue Tests: weiteres Enter nach dem Bestätigen überspringt die Rückmeldung nicht; Fokusfolge in `heroes-a11y` und `heroes-play` angepasst.
- **Befund 3:** behoben. Fokusfarbe im Dunkelmodus `#7fe3ff`; Test prüft die Kontur in hell und dunkel.
- **Befund 4:** nicht zurückgenommen, bewusste Entscheidung: In der Einladung war der Hover auffälliger als die Auswahl, also derselbe Fehler umgekehrt. Begründung in `tasks.md`.
- **Befund 5:** begründete Ausnahme in `tasks.md`: kleine Korrektur nach Hinweis des Inhabers; die unabhängige Verhaltensprüfung hat Sol im Review übernommen.
