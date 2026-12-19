# ADR 0006 – AI Heroes: zustandsloser Spielablauf auf dem Server, Regelwerk als versionierter Code

> Status: **Angenommen** am 2026-12-18 mit der Planfreigabe · Stand: 2026-12-18
> Bezug: `specs/02-ai-heroes/spec.md` (R1–R6, AK-3 bis AK-9, AK-16, AK-28, AK-33), `specs/02-ai-heroes/plan.md`; ADR 0003, ADR 0005; Constitution VII, VIII, XI

## Kontext

Das Spiel ist adaptiv: Welche Aufgabe als Nächstes kommt, hängt von den bisherigen Antworten ab (AK-4). Vor dem Reveal darf nichts eine erkannte Rolle verraten (AK-7). Einzelantworten werden nicht dauerhaft gespeichert, und es gibt keine verknüpfbaren Kennungen (AK-33). Spielseiten setzen wie im Quiz keine Cookies und nutzen keinen Browser-Speicher. Dieselben Antworten müssen immer dieselbe Hero Card ergeben (AK-16). Die Schwellenwerte sind vorläufig und sollen sich ohne neue Spec ändern lassen.

## Optionen

|                                    | Ablauf im Browser mit vollem Inhalt (wie Quiz) | Sitzung auf dem Server (Zwischenstand in DB oder Speicher) | Zustandsloser Schritt-Endpunkt mit Nachrechnen |
| ---------------------------------- | ---------------------------------------------- | ---------------------------------------------------------- | ---------------------------------------------- |
| Rolle und Bewertung vor dem Reveal | im Seitenquelltext lesbar                      | bleiben auf dem Server                                     | bleiben auf dem Server                         |
| Einzelantworten auf dem Server     | nur bei Abschluss                              | gespeichert, solange das Spiel läuft, mit Sitzungskennung  | nie gespeichert, nur in der Anfrage            |
| Manipulierte Abschlüsse            | Server muss den Ablauf ohnehin nachrechnen     | ausgeschlossen                                             | Server rechnet jeden Schritt nach              |
| Aufwand (XI)                       | gering                                         | Sitzungsverwaltung, Aufräumen, Kennung                     | gering: eine reine Funktion, ein Endpunkt      |

## Entscheidung

**Zustandsloser Schritt-Endpunkt.** Der Browser hält die Antworten nur im Arbeitsspeicher der Seite. Bei jedem Schritt sendet er `POST /api/heroes/step` mit Spiel-Code, Rotation, Erstspiel-Angabe und der vollständigen Liste bisheriger Antworten. Der Server prüft die Anfrage per Zod und rechnet den Ablauf mit der reinen Funktion `nextStep` aus `src/domain/heroes/engine.ts` von vorn nach. Jede Antwort muss zu der Aufgabe gehören, die der Ablauf an dieser Stelle gewählt hätte. Die Antwort an den Browser enthält nur Anzeigetexte (Mission, Aufgabe, Optionen, Lern-Rückmeldung), nie Rolle, Phase, Dimension oder Bewertung. Am Ende liefert der Server die Hero Card. Erst dann werden die Zähler erhöht (ADR 0007). Gespeichert wird nichts davon.

**Regelwerk als versionierter Code.** Die acht Rollen und das Regelwerk (R1–R6 mit den Startwerten) stehen als Konstante mit Versionskennung in `src/domain/heroes/ruleset.ts`. Schwellen sind Brüche (z. B. 3/4) und werden ganzzahlig verglichen, damit es keine Rundungsfehler gibt (AK-16). Beim Veröffentlichen wird das aktuelle Regelwerk in den Inhaltsstand kopiert. Ältere Inhaltsstände bleiben dadurch bei ihren Regeln. Ändern sich nur Werte, ist das eine Änderung der Klasse K mit neuer Version und erneut laufenden Referenzprofilen. Strukturänderungen brauchen eine Spec.

## Folgen

- Ein Schritt rechnet höchstens 48 Antworten nach. Das ist vernachlässigbar.
- Neu laden oder Schließen der Seite beendet das Spiel ohne Spuren. Das ist gewollt.
- Beim Veröffentlichen ersetzt der Server redaktionelle IDs für Aufgaben und Optionen durch zufällige UUIDs und mischt die Optionen von Kompetenzaufgaben unabhängig von ihrer Bewertung. Interesse und Erfahrung sind Skalen und behalten ihre Reihenfolge (Nachtrag 2026-12-18, Entscheidung des Inhabers). Diese Zuordnung bleibt im Inhaltsstand stabil.
- Die Rotation der Rollenreihenfolge (0–7) wählt der Server zufällig beim Laden der Startseite und schickt sie mit. Sie ist kein Merkmal einer Person, und eine manipulierte Rotation ändert nur die Reihenfolge.
- Die Erstspiel-Angabe bleibt eine Selbstauskunft (Spec, Frage 5). Ein wiederholt gesendeter Abschluss zählt erneut. Dagegen helfen das Rate-Limit je IP, die Meldeschwelle (ADR 0007) und der Hinweis im Bericht.
- Die Hero Card ist eine Funktion der Antworten je Aufgabe, nicht ihrer Reihenfolge. Rotation und Ablauf ändern sie nicht (AK-16).

## Nachtrag 2026-12-19 (Spec-Änderung AK-8, AK-39)

> Der Teil zum Weiterspiel-Link ist durch [ADR 0010](0010-heroes-spielstand-mit-code.md) ersetzt.

- Die Lern-Rückmeldung nennt nach der Antwort eine von drei Stufen (beste, gute, andere Antwort). Damit verrät jede Antwort an den Browser die Bewertung der gerade gewählten Option und nie Rolle, Phase oder Dimension. Weil der Server zustandslos ist, lässt sich durch wiederholte Anfragen mit demselben Antwort-Präfix die Bewertung aller Optionen einer Aufgabe erfahren; das betrifft nur Manipulation und die eigene Card. Entscheidung des Inhabers nach dem Anspielen.
- Der Weiterspiel-Link legt den Stand, den der Browser ohnehin hält (Rotation, Erstspiel-Angabe, Antworten), in den Fragment-Teil der Adresse. Der Fragment-Teil erreicht den Server nicht; der Server bleibt zustandslos und prüft beim Fortsetzen wie bei jedem Schritt alles nach. Der Stand ist kodiert, nicht verschlüsselt: Wer den Link hat, kann den Stand lesen. Darauf weist die Seite hin. Der Link bleibt gültig, auch nach dem Abschluss; deshalb enthält der Stand keine Erstspiel-Angabe, und die Seite fragt beim Fortsetzen erneut danach (Entscheidung des Inhabers 2026-12-19).
