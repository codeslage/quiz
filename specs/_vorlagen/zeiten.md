# NN – Titel: Zeitprotokoll

> Bezug: `retro.md` (Soll/Ist, Modelle), Constitution Artikel XIV, `docs/prozess/sdd-ablauf.md` („Zeiterfassung“, „Modellwahl“)

Methode:

- **Ab Stufe 1:** Jede Stufe und jede Task bekommt Zeilen. In der Spalte „Was“ steht die Task (`T-xx`) oder der Name der Stufe (z. B. `Spec`, `Plan`, `Verify`, `Retro`).
- **Nur Arbeitszeit:** Start und Ende nach der Systemuhr (`date`). Wartet die Sitzung auf den Inhaber, endet die Zeile; danach beginnt eine neue. Pausen und Wartezeit zählen nicht.
- **Modell:** das Modell, das in dieser Zeile tatsächlich gearbeitet hat. Bei einem Wechsel (Ausweichen nach zwei roten Versuchen, Kontingent) steht der Grund in der Bemerkung.
- **Parallele Tasks:** Die Zeit zählt nur einmal; die Zeilen überlappen sich nicht.
- **Auswertung:** Die Retro summiert je Stufe bzw. Task und je Modell. Für eine Abrechnung reicht die Summe.

| Was | Modell | Start            | Ende             | Dauer | Bemerkung |
| --- | ------ | ---------------- | ---------------- | ----- | --------- |
|     |        | JJJJ-MM-TT hh:mm | JJJJ-MM-TT hh:mm | h:mm  |           |
