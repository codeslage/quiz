# Change: AI Heroes – Fortsetzen ohne Erstspiel-Frage

> Klasse: **K** · Status: **Freigegeben** · Stand: 2026-12-24
> Bezug: `CONSTITUTION.md` (v1.2.1), `docs/prozess/aenderungsklassen.md`, `specs/02-ai-heroes/spec.md` (AK-39), ADR 0010 (Spielstand mit Code)
> Notfall: nein

## Ziel

Wer einen Spielcode eingibt, hat offensichtlich schon gespielt. Die Frage „Spielst du zum ersten Mal?“ ist beim Fortsetzen überflüssig; die Person soll direkt an ihrer offenen Frage weiterspielen. Wunsch des Inhabers nach dem Anspielen am 2026-12-19 („man sollte da direkt zum Spielstand durchgeleitet werden“). Damit ist die Änderung von AK-39 freigegeben; die Entscheidung vom selben Tag, beim Fortsetzen erneut nach dem Erstspiel zu fragen (Review PR-11), ist ersetzt.

## Änderung

- **Fortsetzen:** Nach gültigem Code startet die Seite die nächste offene Frage sofort. Der Hinweis „Du setzt ein gespeichertes Spiel fort.“ und die Erstspiel-Knöpfe entfallen. Die Schritt-Anfragen einer Fortsetzung senden `firstPlay: false`.
- **Wertung:** Ein fortgesetztes Spiel zählt als Wiederholung, auch wenn es ein unterbrochenes Erstspiel war. Der Spielstand enthält keine Erstspiel-Angabe (ADR 0010), deshalb ist das die datensparsame Wahl. Folge: Unterbrochene Erstspiele fehlen im Gruppenbericht.
- **Fehler:** Lehnt der Server den Stand ab (400/409), erscheint wie bisher „Der gespeicherte Stand ist nicht mehr gültig. Du beginnst neu.“ mit der Startseite; der Fokus springt zurück ins Feld „Spielcode“.
- **Doku:** AK-39 in `spec.md`, `plan.md`, ADR 0010, Runbook `ai-heroes-lokal.md` und der Vertrag Schritt 12 in `tasks.md`.
- **Tests:** Die bestehenden E2E-Tests zum Fortsetzen erwarten jetzt die direkte Frage und `firstPlay: false` statt der Erstspiel-Frage; der Ablehnungstest prüft zusätzlich den Fokus.

## Risiko & Rückweg

- **Risiko:** gering, nur Client-Ablauf; der Server rechnet Antworten wie bisher gegen den Inhalt der Gruppe nach. Leicht niedrigere Erstspiel-Zahlen im Bericht (siehe oben).
- **Rückweg:** PR zurücknehmen.

## Abweichung vom Ablauf

Die Anpassung der Abnahmetests aus Schritt 11 und 12 stammt nicht von der Testautorin, sondern aus der Umsetzung (GPT-6.3 Astra) und dem Review (Claude Opus 5.5). Es wurden nur Erwartungen an die alte Erstspiel-Frage durch Erwartungen an das neue Verhalten ersetzt, keine Prüfung abgeschwächt (bestätigt im Review). Der Inhaber hat für AI Heroes alle Entscheidungen im Ablauf freigegeben („Du darfst alles entscheiden“).

## Nachweis

| Prüfung                                                            | Testart             | Ergebnis                                                                          |
| ------------------------------------------------------------------ | ------------------- | --------------------------------------------------------------------------------- |
| Fortsetzen führt direkt zur Frage, sendet `firstPlay: false`       | automatisiert (E2E) | `heroes-resume`, `heroes-spielcode-acceptance`, `heroes-anspielen-stand`: 23 grün |
| Ablehnung 400/409 zeigt Meldung und Startseite, Fokus im Feld      | automatisiert (E2E) | `heroes-resume.spec.ts` grün                                                      |
| Übrige Prüfungen (Lint, TypeScript, Astro, Knip, Unit, Formatting) | automatisiert (CI)  | grün                                                                              |

## Review

Claude Opus 5.5 (`code-reviewer`), Head `5c3635d`: 2 🔴 (fehlende Change-Seite, ungenutzter Export `ResumedGame`), 2 🟡 (Fokus nach Ablehnung, Testanpassung ohne Freigabe), 1 🔵 (Stand-Zeilen). Alle eingearbeitet: diese Seite, Export entfernt, Fokus ins Feld mit Testprüfung, Abweichung oben, Stand-Zeilen ergänzt.

## Modell und Arbeitszeit

| Was                              | Modell        | Start | Ende  | Dauer |
| -------------------------------- | ------------- | ----- | ----- | ----- |
| Umsetzung und Tests (2026-12-19) | GPT-6.3 Astra | 15:56 | 15:58 | 0:02  |
| Prüfen, Commit, Review-Befunde   | Opus 5.5      | 08:05 | 08:16 | 0:11  |
| Review                           | Opus 5.5      | 08:08 | 08:12 | 0:04  |
