# Manueller Test T-11 (AK-24): Spielseiten mit Bildschirmleser

> Stand: 2026-11-30 · Bezug: `specs/01-quiz/spec.md` (AK-24), `tasks.md` (T-11)
> Automatisch geprüft (`e2e/a11y.spec.ts`): Tastatur, Fokus beim Fragenwechsel, Hell/Dunkel, reduzierte Bewegung, axe ohne Verstöße auf Start, Frage und Ergebnis (zwei Ergebnisvarianten, hell und dunkel)

## 1. Barrierefreiheitsbaum (Claude, 2026-11-30, Chromium im Browser-Bereich der App)

Geprüft nach der ersten Antwort auf `/q/ki-kompetenz-quest`:

| Element | Wie es ein Bildschirmleser bekommt | Ergebnis |
| ------- | ---------------------------------- | -------- |
| Fortschritt | `progressbar „Fortschritt“` mit Wert, dazu „1/15“ | ✅ |
| Frage | Überschrift (h2) mit dem Fragetext, bekommt beim Fragenwechsel den Fokus | ✅ |
| Antworten | Buttons mit dem Antworttext; nach der Antwort zusätzlich „(deine Antwort)“ bzw. „(beste Antwort)“, nicht nur farbig | ✅ |
| Rückmeldung | Bereich mit `aria-live="polite"`: „Daneben: +0 XP“ und die Erklärung | ✅ |
| Weiter | Button „Nächste Frage“, bekommt nach der Antwort den Fokus | ✅ |
| Startseite | Überschrift, Hinweis „Was gespeichert wird“, Link „Datenschutzerklärung“, Button „Quiz starten“ | ✅ |

## 2. VoiceOver auf dem Mac (👤 Inhaber, offen)

So geht der Test (etwa 5 Minuten):

1. `pnpm dev:up`, dann <http://127.0.0.1:3100/q/ki-kompetenz-quest> in Safari öffnen.
2. VoiceOver einschalten: `Cmd + F5`.
3. Mit `Tab` zu „Quiz starten“, `Enter`.
4. Prüfen: VoiceOver liest die Frage vor.
5. Mit `Tab` eine Antwort wählen, `Enter`.
6. Prüfen: Die Rückmeldung wird vorgelesen („Volltreffer“, „Teilweise richtig“ oder „Daneben“, dazu die Erklärung). Die beste Antwort ist als „beste Antwort“ hörbar.
7. `Enter` auf „Nächste Frage“, prüfen: Die neue Frage wird vorgelesen.
8. Bis zur Auswertung spielen, prüfen: Rang und Werte werden vorgelesen.

| Schritt | Ergebnis | Bemerkung |
| ------- | -------- | --------- |
| 4       |          |           |
| 6       |          |           |
| 7       |          |           |
| 8       |          |           |
