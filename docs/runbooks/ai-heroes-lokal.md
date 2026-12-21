# AI Heroes auf dem Mac lokal abnehmen

> Schritte 10 bis 12 · T-38, T-42, T-43, T-45 · [Spec 02](../../specs/02-ai-heroes/spec.md) · AK-8, AK-17 und AK-33 bis AK-40

Ergebnisse festhalten in den Vorlagen [`abnahme-lokal.md`](../../specs/02-ai-heroes/reviews/abnahme-lokal.md) (T-39) und [`testspiele.md`](../../specs/02-ai-heroes/reviews/testspiele.md) (T-40).

Nur mit fiktiven Daten arbeiten. Die **Demo-Gruppe** bleibt offen. Für den Bericht eine **eigene Testgruppe** anlegen. Nur Erstspiele über deren Spiel-Link zählen für diesen Bericht.

## 1. Start und Löschlauf prüfen

1. Die [Voraussetzungen und Einstellungen](lokal-starten.md) aus Abschnitt 1 und 4 vorbereiten. Für die Redaktion den [Admin-Login](admin-login.md) einrichten. Die Adresse des Beratungsteams muss in `HEROES_TEAM_EMAILS` stehen. Ohne OAuth-Client in der lokalen `.env` für `LOCAL_LOGIN_PASSWORD` mindestens zwölf Zeichen setzen. Die Google-Platzhalter können dann stehen bleiben.

   **Erwartung** – Docker Desktop läuft. `BETTER_AUTH_URL` ist `http://127.0.0.1:3100`.

2. Im Projektordner starten. `HEROES_DEMO=true` nur lokal und in E2E verwenden.

   ```bash
   HEROES_DEMO=true HEROES_BURST_LIMIT=1 RATE_LIMIT_GROUP=60 pnpm dev:up
   ```

   **Erwartung** – <http://127.0.0.1:3100/health> liefert `{"status":"ok"}`. Mit `HEROES_BURST_LIMIT=1` sperrt schon der erste Abschluss die Freigabe bis zur Prüfung. Normalerweise gilt das erst ab 50 Abschlüssen je Gruppe in 60 Sekunden.

3. `docker compose logs app` auf die Meldungen seit dem Start prüfen.

   **Erwartung** – Auf `heroes demo ready` folgt `heroes retention` mit `groups`, `contacts` und `savedGames`. Auf einer frischen Datenbank sind alle drei null. Bei `heroes retention failed` die Fehlermeldung prüfen. Fristen und Wiederholung stehen im [Abschnitt zum Löschlauf](lokal-starten.md#löschlauf-für-ai-heroes-prüfen).

## 2. Demo spielen, unterbrechen und abschließen

1. Mit aktiviertem JavaScript <http://127.0.0.1:3100/heroes/DEMOHEROES> ohne Anmeldung öffnen.

   **Erwartung** – „AI Heroes bei Kieselbach“, die Datenschutzhinweise und „Spielst du zum ersten Mal?“ erscheinen. Bei „Spiel-Link nicht gefunden“ den Zustand der Demo-Gruppe unter „Gruppen“ prüfen. Ein Neustart öffnet keine archivierte Gruppe und macht keinen Linkwechsel rückgängig.

2. „Ich spiele zum ersten Mal“ wählen. Eine Antwort auswählen und „Antwort bestätigen“ drücken. Bei einer Rückmeldung „Weiter“ wählen. Bis zum Ende wiederholen.

   **Erwartung** – In „Saisonstart“ steht über der ersten Aufgabe „Frage 1 · Mission 1 von 3“. Die Fragen werden auch beim Wechsel der Mission fortlaufend gezählt. Die Gesamtzahl der Fragen bleibt offen. Auf dem Touchscreen ist nach „Weiter“ keine Option hervorgehoben.

   Nach einem Praxisfall beginnt die Rückmeldung je nach Antwort mit „Richtig!“, „Fast“ oder „Bessere Vorgehensweise“. Der Tipp beginnt bei „Richtig!“ mit „So geht’s:“, sonst mit „Bessere Vorgehensweise:“. Der Grund folgt immer unter „Warum:“. Am Ende zeigt „Deine Hero Card“ Rollen oder „Noch nicht genug Hinweise“ sowie Inhaltsstand und Regelwerk.

3. In einem weiteren Durchgang in der zweiten Mission „Stand speichern“ wählen. Eine weitere Frage beantworten, gegebenenfalls „Weiter“ wählen und erneut speichern. Die offene Frage und ihre Nummer merken. „Code kopieren“ wählen.

   **Erwartung** – „Dein Spielcode“ zeigt beide Male denselben Code mit fünf Zeichen auf jeder Seite des Bindestrichs. Der Hinweis nennt die Frist von sieben Tagen. Nach „Code kopiert“ enthält die Zwischenablage den Code. Die Adresse bleibt unverändert. Wer den Code kennt, kann das Spiel fortsetzen. Den Code weder teilen noch ins Abnahmeprotokoll übernehmen.

   Den Spiel-Link der Gruppe in einem privaten Fenster öffnen. „Spielstand fortsetzen“ wählen, den Spielcode eingeben und „Fortsetzen“ drücken. Auch Kleinbuchstaben und die Schreibweise ohne Bindestrich ausprobieren.

   **Erwartung** – Anstelle der Story und der Datenschutzhinweise erscheint „Du setzt ein gespeichertes Spiel fort.“ Der Fokus liegt auf diesem Text. Die Seite fragt erneut „Spielst du zum ersten Mal?“. Erst nach der Wahl erscheint dieselbe offene Frage mit derselben Nummer und Mission. Wer während einer Rückmeldung speichert, hat die Wahl bereits bestätigt und macht mit der nächsten Frage weiter. Für die Wertung gilt die neue Erstspiel-Angabe.

4. Nur im privaten Fenster zu Ende spielen. Anschließend über den Spiel-Link denselben Code erneut eingeben.

   **Erwartung** – „Spielcode nicht gefunden oder abgelaufen.“ erscheint und das Feld bleibt sichtbar. Das gilt auch bei falschem Format, nach sieben Tagen ohne erneutes Speichern oder bei unpassendem Inhalt. Der tägliche Löschlauf zählt abgelaufene Stände unter `savedGames`. Speichern und Fortsetzen haben je einen eigenen Zähler pro IP und Stunde mit der Grenze `RATE_LIMIT_GROUP`.

   <http://127.0.0.1:3100/heroes/DEMOHEROES#s=kaputt> zeigt die normale Startseite ohne Fehlermeldung. Ein unbekannter oder geschlossener Gruppen-Link liefert weiterhin 404.

5. Für T-39 den Demo-Link mit VoiceOver und Tastatur erneut spielen. Diesmal „Ich habe schon einmal gespielt“ wählen. Mit Tab zur Auswahl wechseln, mit Pfeiltasten die Antwort ändern und mit Tab und Eingabetaste bestätigen.

   **Erwartung** – Der Fokus folgt der neuen Aufgabe, der Rückmeldung und schließlich der Überschrift „Deine Hero Card“.

6. Im Hell- und Dunkelmodus spielen. Die Bewegung in den Systemeinstellungen reduzieren und zur nächsten Aufgabe wechseln.

   **Erwartung** – Die Farben folgen dem gewählten Modus. Bei reduzierter Bewegung erscheint die nächste Aufgabe ohne Animation.

7. Unter der Card die Einladung prüfen. Für Community und Mentoring „Ja, ich möchte mehr erfahren“ und danach „Heute nicht“ wählen.

   **Erwartung** – Je empfohlener Rolle gibt es „Ja, gern“ und „Heute nicht“. „Begleitung anbieten“ und „Begleitung suchen“ stehen nur im Kontaktformular. „Heute nicht“ schließt das Formular ohne Versand.

8. Unter der Einladung „Fertig“ wählen.

   **Erwartung** – Die Einladung weicht der fokussierten Überschrift „Danke fürs Mitspielen!“ und dem Hinweis „Du kannst diese Seite jetzt schließen.“ Die Card und „Hero Card drucken“ bleiben sichtbar. „Fertig“ sendet nichts und ändert eine bereits abgeschickte Kontaktanfrage nicht.

9. In Safari und Chrome jeweils auf der Card „Hero Card drucken“ wählen. Druckvorschau und gespeicherte PDF prüfen.

   **Erwartung** – Die Card ist ohne Namen lesbar. Die Einladung „Wie geht es für dich weiter?“ und der Druckknopf fehlen im Ausdruck.

## 3. Entwurf speichern und veröffentlichen

1. <http://127.0.0.1:3100/heroes/admin/login> öffnen. Bei aktivem lokalem Login die Team-Adresse und das lokale Passwort eingeben und „Anmelden“ wählen. Mit eingerichtetem Google-Zugang geht auch „Mit Google anmelden“.

   **Erwartung** – Die „Redaktion“ zeigt „Kunden“ und „Kontaktanfragen“.

2. „Kunden“ öffnen. Bei „Name des Kunden“ einen fiktiven Namen und bei „Beratungsende“ ein künftiges Datum eintragen. „Kunde anlegen“ wählen. In der „Kundenliste“ auf den neuen Namen klicken.

   **Erwartung** – Die Liste zeigt Name und Datum. Der Name öffnet einen leeren Entwurf.

3. Unter „Story“ einen „Titel“ eintragen. „Entwurf speichern“ wählen und die Seite neu laden.

   **Erwartung** – „Entwurf gespeichert“ erscheint. Der Titel bleibt erhalten. Unter „Gruppen“ steht „Erst veröffentlichen, dann eine Gruppe anlegen.“

4. Für die Veröffentlichung über „Zur Kundenliste“ zu „Demo: Kieselbach Gartenmöbel GmbH (fiktiv)“ wechseln. Dort ist der Entwurf bereits vollständig. Unter „Versionen“ auf „Veröffentlichen“ klicken.

   **Erwartung** – Auf einer frischen Demo erscheint „Version 2 veröffentlicht“. Die neueste Version steht oben. Die Demo-Gruppe bleibt bei Version 1.

## 4. Zehn Erstspiele für eine eigene Gruppe sammeln

1. Beim Demo-Kunden „Gruppen“ öffnen. Unter „Name der Gruppe“ einen eindeutigen Namen eingeben und „Gruppe anlegen“ wählen.

   **Erwartung** – Die Testgruppe zeigt die neueste Version, „offen“ und einen eigenen „Spiel-Link“.

2. Diesen **neuen Spiel-Link** in einem zweiten Tab öffnen. Für jeden von zehn fiktiven Fällen „Ich spiele zum ersten Mal“ wählen. Wie in Abschnitt 2, Schritt 2 bis zur Card spielen. Für den nächsten Fall denselben Link erneut öffnen.

   **Erwartung** – Für jeden Fall erscheint die Card mit dem Inhaltsstand der Testgruppe. Jeden bestätigten Abschluss einmal abhaken. Die Redaktion zeigt vor dem Archivieren keinen Zwischenstand.

   Für die Wertung zählt die Selbstauskunft beim erfolgreichen Abschluss. Dasselbe Browserfenster genügt. „Ich habe schon einmal gespielt“ liefert ebenfalls eine Card, erhöht aber die Zahl der Erstspiele nicht. Bei „Wir konnten den Abschluss nicht bestätigen“ und in der Rückmeldung zur letzten Frage fehlt „Stand speichern“, weil der Abschluss bereits gezählt haben kann. Den Fall für die Mindestzahl sicherheitshalber auslassen und einen weiteren spielen.

   `RATE_LIMIT_GROUP=60` erlaubt pro IP und Stunde 60 Abschlüsse über alle Gruppen von AI Heroes hinweg. Auch Wiederholungen zählen für dieses Limit. Bei „Zu viele Abschlüsse. Bitte später erneut versuchen.“ das Stundenfenster abwarten und „Erneut versuchen“ wählen.

## 5. Archivieren, prüfen und freigeben

1. Nach mindestens zehn bestätigten Erstspielen **nur bei der Testgruppe** „Archivieren“ wählen.

   **Erwartung** – „Gruppe archivieren“ nennt die richtige Gruppe. Der Teilnahmeschluss ist endgültig und beendet auch laufende Spiele.

2. Unter „Bestätigung“ genau `Teilnahmeschluss` eingeben und „Endgültig archivieren“ wählen.

   **Erwartung** – Die Gruppe zeigt „archiviert“ und „Bericht“. Beim erneuten Öffnen liefert der Spiel-Link „Spiel-Link nicht gefunden“ (404).

3. „Bericht“ öffnen. Die Zahl der gewerteten Erstspiele mit der eigenen Liste vergleichen.

   **Erwartung** – Bei genau zehn erfolgreichen Erstspielen steht dort „10 gewertete Erstspiele“. Die Tabellen zeigen Interesse, Erfahrung und Kompetenz. Ein Strich schützt kleine Fallzahlen. Mit der Meldeschwelle aus Abschnitt 1 steht dort „Auffällig viele Abschlüsse in kurzer Zeit – bitte prüfen“. Bei „noch zu wenige Teilnahmen“ ist keine Freigabe möglich. Dann Abschnitt 4 mit einer neuen Gruppe wiederholen.

4. Nach der Prüfung „Als geprüft bestätigen“ wählen.

   **Erwartung** – Der Hinweis verschwindet und „Freigeben“ erscheint. Ohne Sperre ist „Freigeben“ direkt sichtbar.

5. „Freigeben“ wählen. Den Management-Link sofort kopieren. Die Seite nicht neu laden.

   **Erwartung** – „Bericht freigegeben“ und einmalig ein Link mit dem Pfad `/heroes/r/<token>` erscheinen. Erneutes Freigeben ersetzt den Link.

6. Den kopierten Link in einem privaten Fenster ohne Anmeldung öffnen.

   **Erwartung** – Der Abschlussbericht zeigt dieselbe Anzahl und dieselben Tabellen. Die Knöpfe zum Prüfen und Freigeben fehlen.

## 6. Freiwillige Testspiele für T-40

1. Vor dem Spielen für jeden fiktiven Fall die erwarteten Rollen oder ein offenes Ergebnis festlegen. Die [Referenzprofile](../../seed/ai-heroes-demo/reference-profiles.json) dienen als Beispiele.

   **Erwartung** – Für jeden Fall steht die Erwartung vor der ersten Antwort fest.

2. Getrennt von der Testgruppe den Demo-Link aus Abschnitt 2 spielen. Bei „Saisonstart“ die Stoppuhr starten. Bei jeder neuen Mission und bei der Card die Zeit für die vorige Phase ablesen.

   **Erwartung** – „Saisonstart“ entspricht Discovery und „Hochbetrieb“ Exploration. „Bewährungsprobe“ entspricht Validation und kann je nach Antworten entfallen.

3. Die Card mit der Erwartung vergleichen. Nur Abweichungen je Fall und die Entscheidung zur Regelanpassung festhalten.

   **Erwartung** – Das Protokoll enthält weder Personenbezug noch Einzelantworten oder Kontaktanfragen.

## 7. Testgruppe löschen und lokale Daten zurücksetzen

1. In der Redaktion vom Bericht über „Zurück zu den Gruppen“ bei der Testgruppe „Löschen“ wählen.

   **Erwartung** – „Gruppe löschen“ nennt die Testgruppe und den vorhandenen Bericht. Bei einem falschen Namen „Abbrechen“ wählen.

2. Nur nach ausdrücklicher Freigabe des Inhabers für diese Gruppe unter „Bestätigung“ genau `Löschen` eingeben. „Endgültig löschen“ wählen.

   **Erwartung** – „Gruppe gelöscht“ erscheint. Die Testgruppe fehlt in der Liste. Der Management-Link liefert beim erneuten Öffnen „Bericht nicht gefunden“ (404).

3. Zum Stoppen mit Datenerhalt `pnpm dev:down` ausführen.

   **Erwartung** – Die Dienste stoppen. Kunden, Entwürfe und Versionen bleiben im Volume `quiz_db-data`.

4. Optional vollständig zurücksetzen. Das entfernt **alle lokalen Daten von Quiz und AI Heroes** im Volume `quiz_db-data`. Nur mit ausdrücklicher Freigabe des Inhabers für dieses Volume `docker compose down -v` ausführen. Danach mit dem Befehl aus Abschnitt 1 neu starten.

   **Erwartung** – Die Demo-Gruppe ist wieder offen und hat Version 1. Der selbst angelegte Kunde fehlt in der Kundenliste.
