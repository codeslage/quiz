# 02 – AI Heroes: Protokoll lokale Abnahme (T-39)

> Vorlage von Opus 5.5 (KI-Entwurf), ausgefüllt vom Inhaber. Bezug: AK-15, AK-36, AK-37; Runbook `docs/runbooks/ai-heroes-lokal.md`.
> Ohne Personenbezug: keine Namen, E-Mail-Adressen, Rechnernamen oder Screenshots mit Kontaktdaten. Nur festhalten, was abweicht, und je Zeile ✅, ❌ oder – (nicht geprüft).

## Kurzanleitung

1. Lokal nach Runbook starten (`HEROES_DEMO=true`), Commit von `main` unten eintragen.
2. Die Tabellen von oben nach unten durchgehen. Für jede Zeile genügt ✅. Bei ❌ in „Abweichung“ kurz beschreiben, was passiert ist, und ob es die Abnahme blockiert.
3. Bildschirmleser: VoiceOver mit ⌘ F5 ein- und ausschalten; nur die Tastatur benutzen (Tab, Leertaste, Enter, VO-Tasten ⌃ ⌥ + Pfeile).
4. Reduzierte Bewegung: Systemeinstellungen → Bedienungshilfen → Anzeige → „Bewegung reduzieren“. Dunkelmodus: Systemeinstellungen → Erscheinungsbild.
5. Am Ende die Entscheidung eintragen und die Datei im PR zu T-39 committen.

## Rahmen

| Feld                   | Wert |
| ---------------------- | ---- |
| Datum                  |      |
| Commit (`main`)        |      |
| macOS-Version          |      |
| Safari-Version         |      |
| Chrome-Version         |      |
| Dauer gesamt (Minuten) |      |

## AK-36 – Start mit einem Befehl

| Prüfung                                                                          | Ergebnis | Abweichung |
| -------------------------------------------------------------------------------- | -------- | ---------- |
| Start nach Runbook mit einem Befehl, Log zeigt `heroes demo ready`               |          |            |
| Demo-Link öffnet die Startseite mit Hinweis und Erstspiel-Frage                  |          |            |
| Spiel bis zur Hero Card durchspielbar                                            |          |            |
| Redaktion: Kunde anlegen, Entwurf bearbeiten, veröffentlichen                    |          |            |
| Gruppe anlegen, ≥ 10 Erstspiele, archivieren, Bericht, Freigabe, Management-Link |          |            |
| Gruppe löschen, Links danach 404                                                 |          |            |
| Log zeigt `heroes retention` nach dem Start                                      |          |            |

## AK-37 – Tastatur, Fokus, Darstellung

| Prüfung                                                               | Safari | Chrome | Abweichung |
| --------------------------------------------------------------------- | ------ | ------ | ---------- |
| Ganzes Spiel nur mit der Tastatur bedienbar                           |        |        |            |
| Fokus springt beim Aufgabenwechsel auf die neue Aufgabe               |        |        |            |
| Fokus immer sichtbar (auch im Dunkelmodus)                            |        |        |            |
| Hellmodus lesbar, Kontraste ausreichend                               |        |        |            |
| Dunkelmodus lesbar, Kontraste ausreichend                             |        |        |            |
| „Bewegung reduzieren“: keine Animationen beim Wechsel und beim Reveal |        |        |            |

## AK-37 – VoiceOver (Safari)

| Prüfung                                                                        | Ergebnis | Abweichung |
| ------------------------------------------------------------------------------ | -------- | ---------- |
| Startseite: Überschrift, Hinweis und Erstspiel-Frage werden vorgelesen         |          |            |
| Aufgabe: Text, Optionen und gewählte Option werden vorgelesen                  |          |            |
| „Antwort bestätigen“ und Rückmeldung werden vorgelesen                         |          |            |
| Nach „Weiter“ wird die neue Aufgabe vorgelesen (Fokus)                         |          |            |
| Hero Card: Rollen bzw. „noch nicht genug Hinweise“ verständlich vorgelesen     |          |            |
| Einladung und Kontaktformular: Felder und Einwilligungen eindeutig beschriftet |          |            |

## AK-15 – Hero Card speichern und drucken

| Prüfung                                                                                    | Safari | Chrome | Abweichung |
| ------------------------------------------------------------------------------------------ | ------ | ------ | ---------- |
| Drucken (⌘ P): Card vollständig, ohne Navigation und Knöpfe                                |        |        |            |
| Als PDF sichern: lesbar, eine Seite oder sinnvoll umbrochen                                |        |        |            |
| Card enthält keinen Namen                                                                  |        |        |            |
| Ohne eigenes Zutun keine Übermittlung (Netzwerk-Tab: keine Anfrage beim Speichern/Drucken) |        |        |            |

## Entscheidung

- [ ] Abnahme erteilt
- [ ] Abnahme mit Auflagen (Liste unten, je Auflage ein Change oder eine Task)
- [ ] nicht erteilt

Auflagen und Folgeaufgaben:

-
