# ADR 0007 – AI Heroes: Auswertung nur aus Zählern und einem Abschlussbericht

> Status: **Angenommen** am 2026-12-18 mit der Planfreigabe · Stand: 2026-12-18
> Bezug: `specs/02-ai-heroes/spec.md` (AK-21 bis AK-25, AK-30, AK-31, AK-33, AK-34, Fragen 4–7), `specs/02-ai-heroes/plan.md`; ADR 0004, ADR 0006; Constitution V, VIII, XI

## Kontext

Das Management erhält ein Bild aus dem gemeinsamen Kern (Discovery), ohne dass sich eine Person ablesen lässt. Es gibt mindestens zehn gewertete Erstspiele, Zellen unter fünf werden unterdrückt, Werte auf 5 Prozentpunkte gerundet. Je Gruppe entsteht genau ein unveränderlicher Bericht nach dem Teilnahmeschluss. Vorher sieht auch das Beratungsteam keine Zwischenstände. Einzelantworten, Profile, Rollenkombinationen, Hero Cards und Spielzeiten werden nicht gespeichert (AK-33). Viele Abschlüsse in kurzer Zeit sperren die Freigabe bis zur Prüfung (AK-24).

## Optionen

|                                    | Durchgänge speichern (wie Quiz `runs`) | Zähler je Zelle, Bericht beim Teilnahmeschluss | Zähler mit laufender Auswertung |
| ---------------------------------- | -------------------------------------- | ---------------------------------------------- | ------------------------------- |
| AK-33 (keine Einzelspiele)         | verletzt                               | erfüllt                                        | erfüllt                         |
| Differenzbildung über Zeit (AK-23) | möglich                                | ausgeschlossen: nur ein Stand                  | möglich                         |
| Rollenkombinationen ablesbar       | ja                                     | nein: nur getrennte Randhäufigkeiten           | nein                            |
| Aufwand                            | gering                                 | gering                                         | mittel                          |

## Entscheidung

**Zähler je Zelle, ein Abschlussbericht.**

- Ein gewertetes Erstspiel erhöht in einer Transaktion je Rolle und Discovery-Dimension (Interesse, Erfahrung, Kompetenz) den Zähler der erreichten Stufe 0–3 (`hero_tallies`) sowie die Gesamtzahl (`hero_totals`). Die Zählertabellen haben keine Zeitstempel. Wiederholungen erhöhen nichts.
- Archiviert das Beratungsteam eine Gruppe, wird in **einer** Transaktion mit Sperre der Gruppenzeile der Bericht berechnet (Mindestzahl, Zellgrenze mit Gegenunterdrückung, Rundung) und als unveränderliches Dokument in `hero_reports` gespeichert. Die Zähler werden gelöscht. Danach gibt es keine Rohdaten mehr, aus denen sich etwas neu rechnen ließe. Abschlüsse, die nach der Sperre ankommen, lehnt der Server ab.
- Die Meldeschwelle zählt Abschlüsse je Gruppe in festen Minutenfenstern **im Arbeitsspeicher**, ohne Bezug zu einzelnen Spielen (Muster aus ADR 0004). Erreicht sie den Wert `HEROES_BURST_LIMIT` (Pilotwert 50), setzt sie an der Gruppe nur die Markierung `release_blocked`. Den Zeitpunkt speichert sie nicht.
- Das Management bekommt den Bericht über einen Link mit zufälligem Token, den das Beratungsteam bei der Freigabe einmalig sieht. Gespeichert wird nur der SHA-256-Hash (Vorschlag zu Frage 6). Vor der Freigabe gibt es keinen Token, der Bericht ist dann nicht abrufbar.

## Folgen

- Die Güte einzelner Einstufungen lässt sich aus den Daten nicht prüfen. Das nimmt die Spec in Kauf (Risiko „Unfaire Einstufung“).
- Bei Gruppen knapp über zehn sind viele Zellen unterdrückt. Das ist der Preis des Schutzes und wird im Bericht erklärt.
- Wer Zugriff auf die Datenbank hat, sieht während der Laufzeit die Zähler einer Gruppe. Bei einem Erstspiel entsprechen sie einer Person. Zugriff auf die Datenbank hat nur der Betrieb. Lokal gibt es nur Testdaten.
- Ein Neustart setzt die Meldeschwelle zurück. Bei einem Pilotwert ist das hinnehmbar. Laufen später mehrere Instanzen, wird dieser Teil wie ADR 0004 ersetzt.
- Endgültiges Löschen einer Gruppe (AK-31) und der Löschlauf nach Beratungsende (AK-34) entfernen Gruppe, Zähler und Bericht per Kaskade.
