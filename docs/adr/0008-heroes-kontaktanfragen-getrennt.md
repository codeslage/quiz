# ADR 0008 – AI Heroes: Kontaktanfragen getrennt von Spieldaten

> Status: **Angenommen** am 2026-12-18 mit der Planfreigabe · Stand: 2026-12-18
> Bezug: `specs/02-ai-heroes/spec.md` (AK-17 bis AK-20, AK-26, AK-34, Frage 7), `specs/02-ai-heroes/plan.md`; ADR 0005, ADR 0007; Constitution VII, VIII, IX

## Kontext

Nach dem Reveal lädt die Seite zu Community und Mentoring ein. Wer will, schickt eine Kontaktanfrage mit Namen und E-Mail an das Beratungsteam. Das sind personenbezogene Daten von Beschäftigten. Die Anfrage darf keinen Bezug zum Spiel haben. Eine Rolle wird nur übernommen, wenn die Person sie selbst wählt. Eine Weitergabe an Führungskräfte braucht eine eigene Zustimmung, die widerrufen werden kann. Das wird dokumentiert. Nur das Beratungsteam sieht Anfragen. Sie werden höchstens zwölf Monate nach dem letzten Kontakt gelöscht.

## Optionen

|                                 | Anfrage am Spiel bzw. an der Gruppe | Eigene Tabelle je Kunde, ohne Bezug zu Spiel und Gruppe | Externer Formular- oder Mail-Dienst  |
| ------------------------------- | ----------------------------------- | ------------------------------------------------------- | ------------------------------------ |
| AK-18 (kein Verweis aufs Spiel) | verletzt                            | erfüllt                                                 | erfüllt                              |
| Rückschluss auf Abteilung       | über die Gruppe möglich             | nicht gespeichert                                       | je nach Formular                     |
| Zugriff nur Beratungsteam       | Rechte in der App                   | Rechte in der App (ADR 0005)                            | weiterer Auftragsverarbeiter, Konten |
| Weitergabe und Widerruf         | in der App                          | in der App, mit Protokoll                               | außerhalb, schwer nachweisbar        |

## Entscheidung

**Eigene Tabellen `hero_contacts` und `hero_contact_shares`** mit Bezug nur zum Kunden, nicht zu Gruppe, Inhaltsstand oder Spiel.

- `POST /api/heroes/contact` nimmt nur Spiel-Code, Name, E-Mail, Wünsche (Community, Mentoring, Begleitung anbieten, Begleitung suchen), selbst gewählte Rollen und die Einwilligungen an. Das Zod-Schema ist strikt: Jedes weitere Feld führt zu 400. Aus dem Spiel-Code wird nur der Kunde ermittelt.
- Die Einwilligung zum Kontakt ist Pflicht. Die Zustimmung zur Weitergabe ist ein eigenes, nicht vorausgewähltes Feld mit dem Hinweis, dass bereits Gelesenes nicht zurückgeholt werden kann.
- Das Beratungsteam erfasst jede Weitergabe (Empfänger als Funktion, Datum). Ohne Zustimmung oder nach einem Widerruf lehnt der Server das Erfassen ab. Nach einem Widerruf verlangt jede frühere Weitergabe den Vermerk „Empfänger informiert“.
- Erfolgreiche Abschlüsse und Kontaktanfragen werden nicht protokolliert. So lassen sich beide auch über Zeitstempel im Log nicht verknüpfen. Protokolliert werden nur Ablehnungen und Löschläufe, ohne Inhalte.

## Folgen

- Zugriff haben nur Konten aus `HEROES_TEAM_EMAILS`. Berichts-Tokens und Spielseiten erreichen keinen Weg zu Kontakten.
- Widerruf und Löschung nimmt das Beratungsteam auf Wunsch der Person vor. Ein Selbstbedienungslink für Personen ist nicht vorgesehen (XI).
- Vor dem ersten Einsatz mit echten Beschäftigtendaten müssen Rechtsgrundlage und Eintrag in `docs/dsgvo.md` geklärt sein (Frage 7). Bis dahin gibt es nur Testdaten.
