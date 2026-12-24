# ADR 0010 – AI Heroes: Spielstand mit Code auf dem Server

> Status: **Angenommen** am 2026-12-19 (Entscheidung des Inhabers) · Stand: 2026-12-24 (Fortsetzen ohne Erstspiel-Frage, Change `2026-12-24-heroes-fortsetzen-ohne-erstspiel`)
> Bezug: Spec 02 AK-33, AK-39; ersetzt den Weiterspiel-Link aus dem Nachtrag zu ADR 0006; ergänzt ADR 0006 und ADR 0007; Constitution VII, VIII, XV

## Kontext

Ein AI-Heroes-Spiel hat viele Fragen. Wer unterbricht, soll später weiterspielen können, auch auf einem anderen Gerät. Der Weiterspiel-Link aus Schritt 11 legt den Stand in den Fragment-Teil der Adresse. Das ist lang, schwer zu übertragen, und jeder, der den Link hat, kann die Antworten lesen. Der Inhaber möchte stattdessen einen kurzen Spielcode, zu dem der Server den Stand speichert.

## Optionen

|                         | Link mit Stand im Fragment | Spielcode, Stand auf dem Server               |
| ----------------------- | -------------------------- | --------------------------------------------- |
| Server speichert        | nichts                     | Antworten bis zum Abschluss, höchstens 7 Tage |
| Übertragen              | langer Link                | Code mit 10 Zeichen                           |
| Antworten lesbar für    | jeden mit dem Link         | niemanden ohne Datenbankzugriff               |
| Bezug zu Gruppe, Person | Code der Gruppe im Link    | keiner                                        |

## Entscheidung

Spielcode mit Stand auf dem Server, nur auf ausdrücklichen Wunsch der spielenden Person („Stand speichern“).

- Gespeichert werden der SHA-256-Hash des Codes, die Rotation, die bisherigen Antworten (Aufgaben- und Options-IDs) und das Ablaufdatum. Nicht gespeichert werden Gruppe, Kunde, Inhaltsstand, Erstspiel-Angabe, Name, IP-Adresse, Gerätekennung oder ein Zeitpunkt außer dem Ablaufdatum.
- Der Code hat 10 Zeichen aus `A–Z` und `2–7` (50 Bit Zufall) und wird nur einmal angezeigt. Erneutes Speichern im selben Spiel überschreibt den Stand unter demselben Code.
- Beim Fortsetzen nennt die Person den Code auf der Seite ihrer Gruppe. Der Server rechnet die Antworten gegen den Inhalt dieser Gruppe nach; passt der Stand nicht, ergibt sich dieselbe Ablehnung wie für einen unbekannten Code. Die nächste offene Frage erscheint direkt. Fortsetzungen zählen als Wiederholung, auch wenn das ursprüngliche Spiel ein Erstspiel war.
- Gelöscht wird der Stand, sobald das Spiel mit diesem Code abgeschlossen ist, sonst durch den täglichen Löschlauf nach 7 Tagen. Das Beratungsteam hat keine Ansicht dafür.
- Der Weiterspiel-Link aus Schritt 11 entfällt.

## Folgen

- AK-33 bekommt eine eng begrenzte Ausnahme. Die Speicherung ist für die gewünschte Funktion notwendig und kurz befristet. Weil weder Gruppe noch Person zugeordnet sind, lässt sich ein Stand ohne den Code keiner Person und keinem Kunden zuordnen (Einschätzung des Inhabers vom 2026-12-19; vor dem ersten Kundeneinsatz zusammen mit den offenen Fragen 7 und 8 prüfen). Der Hinweistext vor dem Spiel nennt die Ausnahme.
- Wer den Code kennt, kann den Stand fortsetzen. Er wird deshalb nur einmal angezeigt und kann nicht abgefragt werden; Speichern und Fortsetzen sind je IP-Adresse im Speicher begrenzt (ADR 0004), ohne die Adresse zu speichern.
- Der Löschlauf (Schritt 9) löscht abgelaufene Spielstände mit und nennt ihre Anzahl im Protokoll.
- Mit `save` und einem fremden Spielcode lässt sich prüfen, ob es den Code gibt, und der fremde Stand überschreiben. Bei 50 Bit Zufall und der Begrenzung je IP ist das praktisch nicht auszunutzen; die Zähler für `save` und `resume` sind getrennt (Annahme nach Review PR-12).
- Wer während einer Rückmeldung speichert, setzt an der nächsten offenen Frage fort, weil der Stand die bestätigte Antwort enthält und keine Markierung für die Rückmeldung hat; so lässt sich eine bewertete Antwort nicht nachträglich ändern.
