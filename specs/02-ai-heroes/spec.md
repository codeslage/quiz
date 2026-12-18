# 02 – AI Heroes: Spec

> Status: **Entwurf**
> Stand: 2026-12-18 (Stufe 1)
> Bezug: `CONSTITUTION.md` (v1.1.0); `specs/01-quiz/spec.md` (Quiz-Plattform, KI-Kompetenz-Quest; offen, Stufe 6); `docs/ai-heroes.html` (Demo „Der Montagsloop“, nicht eingecheckt, nur Anschauung)
> SDD-Stufe: 1 Specify

<!-- Nur WAS und WARUM. Keine Technik – die gehört in plan.md. -->

## Ziel

**AI Heroes** ist ein spielerischer Einstieg in eine KI-Beratung. Alle Beschäftigten eines Kunden spielen freiwillig eine Geschichte mit Missionen aus ihrem Arbeitsalltag. Am Ende steht eine **Hero Card**: Sie zeigt, in welchen von acht KI-Rollen die Person schon stark ist, wo sie wächst und wofür sie sich interessiert. Daraus folgt eine freiwillige Einladung, im KI-Vorhaben des Kunden mitzuwirken, über Community und Mentoring.

Der erste Einsatz ist ein Beratungseinstieg bei einem bestehenden Kunden (Ansprechperson beim Inhaber bekannt, im öffentlichen Repo bewusst nicht genannt). Betreut wird AI Heroes intern vom Beratungsteam; es ist kein Produkt zum Selbstbedienen (kein SaaS).

Warum:

- **Menschen finden statt prüfen:** Der Kunde will wissen, wer im Haus KI voranbringen kann und möchte. Ein Rang wie in der Quest bewertet; eine Rolle lädt ein.
- **Fair und belastbar:** Eine Rolle soll nicht davon abhängen, was jemand zuerst angeklickt hat. Interesse, Erfahrung und Kompetenz werden getrennt erfasst, weil sie verschiedene Fragen beantworten.
- **Vertrauen der Beschäftigten:** Nur wer sich sicher fühlt, antwortet ehrlich. Deshalb sieht das Management nie einzelne Ergebnisse, und Kontakt entsteht nur auf Wunsch der Person.
- **Wiederverwendbar:** Inhalte werden je Kunde angepasst, die Regeln bleiben gleich (Artikel XIII).

## Nicht im Umfang

- Änderungen an der KI-Kompetenz-Quest oder an Spec 01; die Quest bleibt, wie sie ist
- XP, Punkte, Ränge, Bestenlisten, Zeitdruck oder Serien
- Selbstbedienung für Kunden: keine Kundenkonten, keine Abrechnung, kein Anlegen eigener Kunden (kein SaaS)
- Einzelergebnisse, Namen oder Rollen von Personen für Management oder Führungskräfte, außer mit gesonderter Zustimmung der Person (S9)
- Nutzung für Personalentscheidungen, Leistungsbeurteilung oder Zertifikate; die Hero Card ist eine Orientierung
- Vergleich zwischen Abteilungen oder Personen über den gemeinsamen Kern hinaus
- Freitext-Antworten im Spiel
- Live-Moderation, Mehrspieler, Mehrsprachigkeit
- Ausgefeilte Gruppenverwaltung (Hierarchien, Rechte je Kunde, Import von Beschäftigtenlisten)
- Festlegung des Produktivstandorts; abgenommen wird lokal (Frage 9)

## Begriffe

| Begriff                | Bedeutung                                                                                                                                                  |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Rolle**              | eine der acht KI-Rollen (Tabelle unten)                                                                                                                    |
| **Interesse**          | was die Person gern tun würde; aus Wahlfragen                                                                                                              |
| **Erfahrung**          | wie oft die Person so etwas schon tut; Selbstauskunft                                                                                                      |
| **Kompetenz**          | wie gut die Person in Praxisfällen entscheidet; aus Fällen mit fachlich besseren und schlechteren Antworten                                                |
| **Discovery**          | gemeinsamer Kern: dieselben Aufgaben für alle, jede Rolle gleich stark vertreten                                                                           |
| **Exploration**        | adaptiver Teil: vertieft Rollen mit Hinweisen und prüft mit Gegenproben auch andere Rollen                                                                 |
| **Gegenprobe**         | neuer Kompetenzfall in einem anderen Arbeitskontext für jede Rolle. Er kann einen frühen Eindruck bestätigen oder widerlegen, auch bei der führenden Rolle |
| **Validation**         | unabhängige Praxisfälle, die nur bestätigen und nicht zur Auswahl der Aufgaben beitragen                                                                   |
| **Reveal**             | Aufdecken der Rollen am Ende; vorher erfährt die Person keine Rolle                                                                                        |
| **Hero / Rising Hero** | Rolle mit bestätigter Kompetenz / Rolle mit erkennbarem Ansatz und Interesse, aber (noch) ohne bestätigte Kompetenz                                        |
| **Regelwerk**          | die vorläufigen Einstufungsregeln (R1–R6) mit ihren Schwellenwerten; versioniert, Werte änderbar ohne neue Spec, Struktur nur per Spec                     |
| **Inhaltsstand**       | veröffentlichte, unveränderliche Fassung aller Aufgaben eines Kunden samt Regelwerk                                                                        |

### Rollen

| Rolle                 | Kern                                                         |
| --------------------- | ------------------------------------------------------------ |
| **Automation Hero**   | wiederkehrende Abläufe mit KI und Werkzeugen automatisieren  |
| **Coding Hero**       | mit KI-Agenten Software bauen und prüfen (Agentic Coding)    |
| **Process Architect** | Abläufe verstehen, vereinfachen und für KI neu zuschneiden   |
| **Prompt Master**     | KI präzise anleiten und Ergebnisse verlässlich machen        |
| **Data Detective**    | Daten prüfen, Muster finden, Zahlen kritisch hinterfragen    |
| **Creative Hero**     | mit KI Inhalte, Bilder und Geschichten gestalten             |
| **AI Guardian**       | Datenschutz, Sicherheit, Recht und Risiken im Blick behalten |
| **AI Ambassador**     | andere mitnehmen, erklären, Wissen weitergeben               |

## Vorläufiges Regelwerk

Die Regeln sind **vorläufig**: Struktur und Reihenfolge gelten mit dieser Spec, die Schwellenwerte (in Klammern) werden im Plan als Startwerte festgelegt und nach den ersten Einsätzen überprüft (Frage 3). Jede Hero Card nennt die Version des Regelwerks.

- **R1 Evidenz je Rolle:** Für eine Rolle liegt ausreichende Evidenz vor, wenn mindestens _k_ Kompetenz-Aufgaben aus Discovery und Exploration sowie mindestens ein Validation-Fall dieser Rolle beantwortet sind.
- **R2 Hero:** ausreichende Evidenz (R1) **und** Kompetenz in Discovery/Exploration ≥ _H_ **und** Kompetenz in Validation ≥ _V_. Das ist eine fachliche Empfehlung. Interesse und Erfahrung werden separat ausgewiesen. Erst die Person selbst entscheidet, ob sie diese Rolle übernehmen möchte.
- **R3 Rising Hero:** ausreichende Evidenz (R1) **und** kein Hero für diese Rolle **und** Interesse ≥ _I_ **und** Kompetenz in Discovery/Exploration ≥ _R_ (mit _R_ < _H_), unabhängig davon, ob Validation bestätigt hat.
- **R4 Mehrere Rollen:** Erfüllen mehrere Rollen R2 oder R3, werden alle gezeigt, gleichrangig und ohne Gesamtsieger.
- **R5 Unzureichende Evidenz:** Erfüllt eine Rolle R1 nicht, wird für sie weder Hero noch Rising Hero vergeben. Erfüllt keine Rolle R2 oder R3, zeigt die Hero Card ein offenes Profil („noch nicht genug Hinweise“) mit den Interessen und einem Angebot zum Weiterentdecken, ohne Rolle zu raten.
- **R6 Ende:** Das Spiel endet, sobald für jede Rolle mit Interesse ≥ _I_ oder Kompetenz in Discovery/Exploration ≥ _R_ R1 erfüllt ist und jede Rolle mindestens eine Gegenprobe hatte, spätestens nach der Höchstzahl an Aufgaben (_max_). Es gibt keine feste Fragenzahl; Mindest- und Höchstdauer stehen im Plan.

## User Stories / Anforderungen

**Beschäftigte (Spielende)**

- **S1** Als beschäftigte Person möchte ich über eine Einladung ohne Anmeldung starten und vorher erfahren, was gespeichert wird und wer was sieht, damit ich ehrlich antworte.
- **S2** Als beschäftigte Person möchte ich eine Geschichte mit Missionen aus meinem Arbeitsalltag erleben statt einer Prüfung, ohne Punkte und Ränge.
- **S3** Als beschäftigte Person möchte ich nach Praxisfällen eine kurze Rückmeldung zum Lernen bekommen, ohne dass sie meine Rolle verrät.
- **S4** Als beschäftigte Person möchte ich, dass meine erste Wahl mich nicht festlegt, damit auch Stärken sichtbar werden, an die ich nicht gedacht habe.
- **S5** Als beschäftigte Person möchte ich am Ende eine Hero Card mit meinen Rollen sehen, getrennt nach Kompetenz, Erfahrung und Interesse, mit einem nächsten Schritt.
- **S6** Als beschäftigte Person möchte ich meine Hero Card für mich behalten können (ansehen, speichern), ohne dass sie jemand anderes erhält.
- **S7** Als beschäftigte Person möchte ich eine aktive, freiwillige Einladung zu Community und Mentoring bekommen und selbst entscheiden, ob ich mich beim Beratungsteam melde.
- **S8** Als beschäftigte Person möchte ich, dass meine Kontaktanfrage getrennt von meinen Antworten bleibt und ich selbst wähle, ob ich eine Rolle angebe.
- **S9** Als beschäftigte Person möchte ich, dass meine Führungskraft meinen Namen oder meine Rolle nur mit meiner gesonderten Zustimmung erfährt.
- **S10** Als beschäftigte Person möchte ich erneut spielen können, ohne dass das die Auswertung meiner Gruppe verfälscht.

**Management des Kunden**

- **M1** Als Management möchte ich ein zusammengefasstes Bild meiner Organisation aus dem gemeinsamen Kern sehen: Interesse, Erfahrung und Kompetenz je Rolle, getrennt, damit ich Schulung und Community planen kann.
- **M2** Als Management möchte ich sicher sein, dass sich aus der Auswertung keine einzelne Person ablesen lässt, damit Beschäftigte und Betriebsrat dem Vorhaben vertrauen.

**Beratungsteam (intern)**

- **B1** Als Beratungsteam möchte ich kundenspezifische Missionen und Aufgaben in einer Redaktionsoberfläche pflegen, als Entwurf prüfen und dann veröffentlichen, ohne Code-Änderung.
- **B2** Als Beratungsteam möchte ich, dass die Redaktion verhindert, dass ein unfairer Kern veröffentlicht wird (z. B. eine Rolle mit weniger Aufgaben).
- **B3** Als Beratungsteam möchte ich je Kunde Gruppen minimal verwalten: anlegen, Einladungslink erhalten, archivieren.
- **B4** Als Beratungsteam möchte ich Kontaktanfragen getrennt von den Spielergebnissen erhalten und bearbeiten.
- **B5** Als Beratungsteam möchte ich die Management-Auswertung erst nach meiner Prüfung weitergeben.
- **B6** Als Beratungsteam möchte ich mit Referenzprofilen prüfen, dass das Regelwerk wie beschrieben einstuft.

**Betrieb und Datenschutz**

- **D1** Spielergebnisse und Kontaktanfragen haben je eine definierte Löschfrist und werden danach gelöscht.
- **D2** AI Heroes läuft für die Abnahme lokal; der Produktivstandort wird später entschieden und liegt in der EU.

## Akzeptanzkriterien

**Spielablauf und Fairness**

| ID    | Kriterium                                                                                                                                                                                                                                                                     | Nachweis (Testart)         |
| ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------- |
| AK-1  | Über einen gültigen Einladungslink startet das Spiel ohne Anmeldung; vor dem Start steht ein Hinweis, was gespeichert wird, wer was sieht und wie lange, mit Verweis auf die Datenschutzerklärung. Ein ungültiger Link wird abgelehnt.                                        | automatisiert (E2E)        |
| AK-2  | Das Spiel ist als Geschichte mit Missionen aufgebaut; es zeigt keine Punkte, XP, Ränge, Bestenlisten, Fortschritt je Rolle oder Zeitlimits.                                                                                                                                   | automatisiert (E2E)        |
| AK-3  | Discovery ist für alle Spielenden desselben Inhaltsstands gleich (dieselben Aufgaben) und enthält je Rolle gleich viele Aufgaben je Dimension (Interesse, Erfahrung, Kompetenz); die Reihenfolge der Rollen wechselt, damit keine Rolle stets zuerst kommt.                   | automatisiert (Unit + E2E) |
| AK-4  | Exploration wählt Aufgaben nach den bisherigen Antworten und stellt jeder Rolle mindestens eine Gegenprobe, auch Rollen ohne bisherige Hinweise.                                                                                                                              | automatisiert (Unit)       |
| AK-5  | Erste Wahl legt nicht fest: Ein Referenzprofil, das in der ersten Interessenfrage Rolle A wählt, in allen Kompetenzaufgaben aber für Rolle B stark und für A schwach antwortet, erhält B als Hero und A nicht als Hero.                                                       | automatisiert (Unit + E2E) |
| AK-6  | Validation-Fälle sind andere Aufgaben als in Discovery und Exploration, werden nicht anhand der Validation-Antworten ausgewählt und gehen nur in R1 und R2 ein.                                                                                                               | automatisiert (Unit)       |
| AK-7  | Vor dem Reveal nennt keine Seite, keine Rückmeldung und kein Seitentitel eine erkannte Rolle oder eine Rangfolge der Rollen.                                                                                                                                                  | automatisiert (E2E)        |
| AK-8  | Nach Praxisfällen erscheint eine kurze Lern-Rückmeldung (bessere Vorgehensweise und Grund), ohne Rollenbezug.                                                                                                                                                                 | automatisiert (E2E)        |
| AK-9  | Die Zahl der Aufgaben ist nicht fest: Referenzprofile mit klarer bzw. unklarer Evidenz enden nach unterschiedlich vielen Aufgaben; kein Durchgang überschreitet die Höchstzahl (R6). Ein Profil mit durchgehend führender Rolle erreicht regulär das Ende vor der Höchstzahl. | automatisiert (Unit)       |
| AK-10 | Interesse, Erfahrung und Kompetenz werden je Rolle getrennt erfasst und getrennt angezeigt; es gibt keinen zusammengefassten Gesamtwert.                                                                                                                                      | automatisiert (Unit + E2E) |

**Regelwerk und Hero Card**

| ID    | Kriterium                                                                                                                                                                                                              | Nachweis (Testart)            |
| ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| AK-11 | Die Einstufung folgt R1–R6. Für jede Regel gibt es mindestens ein Referenzprofil mit erwartetem Ergebnis, darunter: genau ein Hero; mehrere Heroes; Hero und Rising Hero; nur Rising Hero; keine ausreichende Evidenz. | automatisiert (Unit)          |
| AK-12 | Hohe Selbstauskunft zu Erfahrung oder Interesse allein ergibt nie Hero (R2); ein Referenzprofil mit maximaler Erfahrung und schwacher Kompetenz wird nicht Hero.                                                       | automatisiert (Unit)          |
| AK-13 | Bei unzureichender Evidenz zeigt die Hero Card „noch nicht genug Hinweise“ mit den Interessen und einem Angebot zum Weiterentdecken; sie vergibt keine Rolle (R5).                                                     | automatisiert (Unit + E2E)    |
| AK-14 | Die Hero Card zeigt alle Hero- und Rising-Hero-Rollen gleichrangig, je Rolle Kompetenz, Erfahrung und Interesse getrennt, einen nächsten Schritt sowie Inhaltsstand und Regelwerk-Version.                             | automatisiert (E2E)           |
| AK-15 | Die spielende Person kann ihre Hero Card speichern oder ausdrucken; die Hero Card enthält keinen Namen und wird ohne Zutun der Person an niemanden übermittelt.                                                        | automatisiert (E2E) + manuell |
| AK-16 | Dieselben Antworten ergeben mit demselben Inhaltsstand und Regelwerk immer dieselbe Hero Card.                                                                                                                         | automatisiert (Unit)          |

**Einladung, Kontakt, Community**

| ID    | Kriterium                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Nachweis (Testart)                |
| ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- |
| AK-17 | Nach dem Reveal fragt die Seite für jede empfohlene Rolle ausdrücklich nach dem Wunsch mitzumachen („Du hast die Aufgaben für Coding Hero gemeistert. Möchtest du diese Rolle übernehmen?“, bei Rising Heroes „Möchtest du Coding mit Unterstützung ausprobieren?“). Heroes können Begleitung anbieten und Rising Heroes Begleitung suchen. Das Beratungsteam bringt beide nur auf beiderseitigen Wunsch zusammen. Für alle Profile lädt die Seite aktiv zu Community und Mentoring über das Beratungsteam ein, mit gleichwertiger Möglichkeit abzulehnen („Heute nicht“); Ablehnen hat keine Folgen und wird nicht gespeichert. | automatisiert (E2E)               |
| AK-18 | Eine Kontaktanfrage ist ein eigener, freiwilliger Schritt mit eigener Einwilligung. Sie wird getrennt von den Spielergebnissen gespeichert und enthält keinen Verweis auf den Durchgang; die Angabe einer Rolle ist freiwillig und wird nur übernommen, wenn die Person sie selbst wählt.                                                                                                                                                                                                                                                                                                                                        | automatisiert (Integration + E2E) |
| AK-19 | Die Weitergabe von Name oder Rolle an Führungskraft oder Management erfordert eine gesonderte, eigens abgefragte Zustimmung in der Kontaktanfrage; ohne sie bleibt die Anfrage beim Beratungsteam. Ein Widerruf sperrt jede weitere Weitergabe. Bei bereits erfolgter Weitergabe informiert das Beratungsteam die Empfänger über den Widerruf und dokumentiert dies. Die Person erfährt vorab, dass bereits Gelesenes nicht zurückgeholt werden kann.                                                                                                                                                                            | automatisiert (Integration + E2E) |
| AK-20 | Nur das Beratungsteam sieht Kontaktanfragen; Management und Spiel-Auswertung haben keinen Zugriff darauf.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | automatisiert (Integration)       |

**Management-Auswertung**

| ID    | Kriterium                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Nachweis (Testart)                |
| ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- |
| AK-21 | Die Management-Auswertung enthält nur Aggregate aus Discovery: je Rolle Verteilungen von Interesse, Erfahrung und Kompetenz, getrennt, und die Zahl der gewerteten Durchgänge nach AK-24. Exploration, Validation, Hero-Einstufungen und einzelne Durchgänge erscheinen nie.                                                                                                                                                                                                                                                                                                                                                                 | automatisiert (Integration + E2E) |
| AK-22 | Hat eine Gruppe in einem Inhaltsstand weniger gewertete Durchgänge nach AK-24 als die Mindestzahl (Frage 4), zeigt die Auswertung nur „noch zu wenige Teilnahmen“, ohne Werte und ohne genaue Anzahl.                                                                                                                                                                                                                                                                                                                                                                                                                                        | automatisiert (Integration + E2E) |
| AK-23 | Kleine Gruppen lassen sich nicht umgehen: Prozentwerte werden auf die nächsten fünf Prozentpunkte gerundet (bei Gleichstand aufwärts), Verteilungsfelder unter der Zellgrenze und nötigenfalls weitere Felder werden unterdrückt (bei 9 und 1 von 10 keine der beiden Zahlen anzeigen), und Teilgruppen oder Zeitfenster, die zusammen eine Einzelperson eingrenzen, sind nicht wählbar.                                                                                                                                                                                                                                                     | automatisiert (Integration)       |
| AK-24 | Wiederholte Durchgänge werden in der Auswertung nach der Regel aus Frage 5 behandelt; ein Referenzfall mit wiederholtem Spielen verschiebt die Aggregate nicht mehr als diese Regel zulässt. Bei Erreichen der Meldeschwelle aus Frage 5 wird die Berichtsfreigabe bis zur Prüfung gesperrt. Nur ein kurzlebiger Gruppenzähler ohne Bezug zu einzelnen Spielen zählt Abschlüsse im Prüfzeitraum und verfällt danach. Kein Gerät wird wiedererkannt. Bei Mindestzahl zehn ergeben vier Erstspiele und sechs gemeldete Wiederholungen keine Freigabe. Der Bericht weist darauf hin, dass Selbstauskünfte Mehrfachzählungen nicht ausschließen. | automatisiert (Integration)       |
| AK-25 | Erst nach endgültigem Teilnahmeschluss entsteht pro Gruppe genau ein unveränderlicher Abschlussbericht. Vorher sieht auch das Beratungsteam keine Zwischenstände. Weitere Abschlüsse und Neuberechnungen sind ausgeschlossen. Das Management erhält die Auswertung erst, nachdem das Beratungsteam sie freigegeben hat (Frage 6); vorher ist sie für das Management nicht abrufbar.                                                                                                                                                                                                                                                          | automatisiert (Integration + E2E) |

**Redaktion und Gruppen (Beratungsteam)**

| ID    | Kriterium                                                                                                                                                                                                                                                                                                                                              | Nachweis (Testart)                 |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------- |
| AK-26 | Die Redaktionsoberfläche und alle Kontaktanfragen sind nur für angemeldete Mitglieder des Beratungsteams erreichbar; jeder andere Zugriff wird abgelehnt.                                                                                                                                                                                              | automatisiert (Integration + E2E)  |
| AK-27 | Das Beratungsteam kann je Kunde Story, Missionen und Aufgaben anlegen und bearbeiten; jede Aufgabe ist genau einer Phase, einer Rolle und einer Dimension (Interesse, Erfahrung, Kompetenz) zugeordnet. Entwürfe sind nicht spielbar.                                                                                                                  | automatisiert (E2E)                |
| AK-28 | Veröffentlichen geht nur, wenn der Inhaltsstand gültig ist: Discovery nach AK-3 ausgewogen; je Rolle genug Aufgaben für Exploration, Gegenproben und Validation (R1, R6), ausreichendes Aufgabenbudget für alle acht Rollen auch bei acht gleich starken Interessen; Kompetenz-Aufgaben mit bewerteten Antworten. Ungültiges wird mit Grund abgelehnt. | automatisiert (Unit + Integration) |
| AK-29 | Jede Veröffentlichung erzeugt einen neuen, unveränderlichen Inhaltsstand; jede Gruppe bleibt an genau einen Inhaltsstand gebunden, auch bei Linkwechsel.                                                                                                                                                                                               | automatisiert (Integration)        |
| AK-30 | Das Beratungsteam kann je Kunde Gruppen anlegen, je Gruppe einen Einladungslink erhalten, ihn neu erzeugen (alter Link danach ungültig) und Gruppen archivieren (nicht mehr spielbar).                                                                                                                                                                 | automatisiert (E2E)                |
| AK-31 | Endgültiges Löschen einer Gruppe samt Aggregaten und Bericht geht nur nach ausdrücklicher Bestätigung, die vorher anzeigt, was betroffen ist.                                                                                                                                                                                                          | automatisiert (Integration + E2E)  |
| AK-32 | Inhalte aus der Redaktion werden so angezeigt, dass eingegebenes HTML oder Script nicht ausgeführt wird; alle Eingaben von außen werden gegen ein Schema geprüft und Ungültiges abgelehnt.                                                                                                                                                             | automatisiert (Integration + E2E)  |

**Datenschutz, Betrieb, Abgrenzung**

| ID    | Kriterium                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Nachweis (Testart)                |
| ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- |
| AK-33 | Nur abgeschlossene, gewertete Spiele erhöhen die getrennten Häufigkeiten je Gruppe, Inhaltsstand, Rolle und Discovery-Dimension sowie die Gesamtzahl. Keine dauerhafte Speicherung von Einzelantworten, Profilen, Rollenkombinationen oder Hero Cards. Auch das Beratungsteam kann keine Einzelspiele abrufen oder exportieren. Keine Namen, E-Mail-Adressen, IP-Adressen, Gerätekennungen, Freitexte, Spielzeiten oder verknüpfbaren Kennungen in Spielauswertung und Protokollen. Testfall: Auch bei freiwilliger Nennung einer seltenen Rollenkombination ist kein passender Durchgang auffindbar. | automatisiert (Integration + E2E) |
| AK-34 | Gruppenaggregate samt Bericht und Kontaktanfragen werden nach ihrer jeweiligen Frist (Frage 7) automatisch gelöscht; das Löschen wird ohne Inhalte protokolliert. Eine Person kann ihre Kontaktanfrage beim Beratungsteam löschen lassen.                                                                                                                                                                                                                                                                                                                                                             | automatisiert (Integration)       |
| AK-35 | Die KI-Kompetenz-Quest und alle bereits umgesetzten Funktionen aus Spec 01 bestehen weiterhin ihre bisherigen Tests. Noch offene Aufgaben aus Spec 01 bleiben dort verortet.                                                                                                                                                                                                                                                                                                                                                                                                                          | automatisiert (CI)                |
| AK-36 | AI Heroes startet lokal mit einem Befehl samt Beispiel-Inhaltsstand, Beispielgruppe und Referenzprofilen; die Abnahme erfolgt lokal.                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | automatisiert (CI) + manuell      |
| AK-37 | Spiel und Hero Card sind mit der Tastatur bedienbar, der Fokus springt beim Aufgabenwechsel auf die neue Aufgabe, Hell- und Dunkelmodus und reduzierte Bewegung werden beachtet.                                                                                                                                                                                                                                                                                                                                                                                                                      | automatisiert (E2E) + manuell     |

## Abgrenzung zu Spec 01

Spec 01 (Quiz-Plattform) ist offen (Stufe 6) und bleibt unverändert. AI Heroes unterscheidet sich in Punkten, die Spec 01 ausdrücklich ausschließt oder anders regelt: adaptiver Ablauf statt fester Fragenliste, Rollen statt Rang, keine XP und Serien, kundenspezifische Inhalte, getrennte Kontaktanfragen mit personenbezogenen Daten, Zugang für ein Beratungsteam statt nur für den Inhaber. Ob und welche Teile der Quiz-Plattform AI Heroes nutzt, entscheidet der Plan; AK-35 sichert, dass die Quest dabei nicht leidet. Spec 01 wird durch diese Spec nicht geändert.

## Constitution-Check

| Artikel                          | Bewertung | Anmerkung                                                                                                                                                                                                                |
| -------------------------------- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| I Spec zuerst                    | ✅        | diese Spec vor jedem Code; Klasse V, voller SDD-Ablauf                                                                                                                                                                   |
| II Tests beweisen die Spec       | ✅        | jedes AK mit Testart; Regelwerk über Referenzprofile prüfbar (AK-5, AK-9, AK-11–AK-13)                                                                                                                                   |
| III Kleine Schritte              | ✅        | Spiel, Regelwerk, Hero Card, Kontakt, Auswertung, Redaktion lassen sich getrennt liefern; Zuschnitt in `tasks.md`                                                                                                        |
| IV Fragen statt raten            | ✅        | Schwellenwerte, Mindestzahl, Wiederholungen, Fristen, Zugang und Mitbestimmung als offene Fragen; blockierende vor dem Plan                                                                                              |
| V Keine zerstörerischen Aktionen | ✅        | Löschen nur nach Frist oder ausdrücklicher Bestätigung (AK-31, AK-34)                                                                                                                                                    |
| VI Secrets nie ins Repo          | ✅        | Einladungslinks und Zugänge entstehen zur Laufzeit; Kundenname nicht im öffentlichen Repo                                                                                                                                |
| VII Sicher als Standard          | ✅        | Redaktion und Kontakte nur für das Beratungsteam (AK-26, AK-20), Schema-Prüfung und kein Script (AK-32)                                                                                                                  |
| VIII Datenschutz & EU            | ⚠️        | Kontaktanfragen sind personenbezogen und betreffen Beschäftigte; getrennt gespeichert, freiwillig, mit Frist (AK-18, AK-34). Rechtsgrundlage, Mitbestimmung und `docs/dsgvo.md` → Fragen 7, 8; Produktivstandort EU (D2) |
| IX Mensch im Loop                | ✅        | Inhalte erst nach Veröffentlichung durch das Beratungsteam (AK-27, AK-28), Management-Auswertung erst nach Freigabe (AK-25); KI-erstellte Aufgaben prüft ein Mensch                                                      |
| X Reproduzierbar                 | ✅        | lokaler Start mit einem Befehl (AK-36); Produktivbetrieb später als Code bzw. Runbook                                                                                                                                    |
| XI Einfach vor vollständig       | ✅        | kein SaaS, minimale Gruppenverwaltung, keine Freitexte, Quest bleibt (Nicht im Umfang)                                                                                                                                   |
| XII Offen dokumentieren          | ✅        | Spec öffentlich ohne Kundenbezug; Content-Notiz „Rollen statt Ränge: fair einstufen ohne Gamification-Druck“                                                                                                             |
| XIII Wiederverwendbar            | ✅        | Inhalte je Kunde, Regelwerk und Rollen gleich; keine kundenspezifischen Annahmen im Kern                                                                                                                                 |
| XIV Messen statt schätzen        | ✅        | Zeiten führt der Inhaber in `zeiten.md`; Regelwerk wird nach den ersten Einsätzen datenbasiert überprüft (Frage 3)                                                                                                       |
| XV Kein unnötiger Code           | –         | gilt ab der Umsetzung                                                                                                                                                                                                    |
| XVI Fehler sind sichtbar         | ✅        | abgelehnte Links und Eingaben sichtbar (AK-1, AK-32), Löschläufe protokolliert (AK-34)                                                                                                                                   |

Bewertung: ✅ erfüllt · ⚠️ Abweichung (mit Begründung) · – nicht relevant

## Risiken

- **Unfaire Einstufung:** Ein adaptives Verfahren kann sich früh festlegen. Gegenmittel: gemeinsamer Kern, Gegenproben, unabhängige Validation, Referenzprofile (AK-3 bis AK-6, AK-11). Das Regelwerk ist vorläufig und ungeprüft an echten Daten.
- **Druck trotz Freiwilligkeit:** Im Arbeitsverhältnis kann „freiwillig“ anders wirken. Gegenmittel: keine Einzelergebnisse fürs Management, gleichwertiges Ablehnen (AK-17), Zustimmung je Weitergabe (AK-19); Abstimmung mit Betriebsrat → Frage 8.
- **Rückschluss auf Einzelne:** Kleine Abteilungen, Wiederholungen und Differenzbildung über Zeiträume. Gegenmittel: Mindestzahl, Zellgrenze, Rundung, keine freien Filter (AK-22 bis AK-24).
- **Missverständnis als Prüfung:** Hero Cards könnten für Personalentscheidungen genutzt werden. Gegenmittel: Hinweis „Orientierung, keine Beurteilung“, keine Weitergabe ohne Zustimmung; vertragliche Zusage mit dem Kunden → Frage 10.
- **Pflegeaufwand je Kunde:** Kundenspezifische Aufgaben für acht Rollen und drei Phasen sind viel Inhalt. Die Validierung beim Veröffentlichen (AK-28) verhindert Lücken, nicht Aufwand.
- **Verwechslung mit Spec 01:** Beide Vorhaben laufen parallel. Gegenmittel: Abgrenzung oben, AK-35.

## Offene Fragen

| #   | Frage                                                                                                                                                                                                                                                                                                                 | Blockiert? | Antwort |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- | ------- |
| 1   | Wer ist „Beratungsteam“ konkret, und wie melden sich seine Mitglieder an? Vorschlag: wie Spec 01 per Google, erlaubte Konten als Einstellung.                                                                                                                                                                         | ja         |         |
| 2   | Woraus kommen die Kompetenz-Bewertungen der Praxisfälle (beste, gute, schlechte Antwort), und wer gibt sie fachlich frei? Vorschlag: Beratungsteam, je Inhaltsstand.                                                                                                                                                  | nein       |         |
| 3   | Startwerte für _k_, _H_, _V_, _I_, _R_, Mindest- und Höchstzahl der Aufgaben (R1–R6)? Vorschlag: im Plan als Startwerte, Überprüfung nach den ersten 30 Durchgängen eines Kunden.                                                                                                                                     | nein       |         |
| 4   | Mindestzahl gewerteter Durchgänge und Zellgrenze für die Management-Auswertung (AK-22, AK-23)? Vorschlag: Gruppe ≥ 10, Zellen < 5 unterdrückt; strenger als Spec 01 wegen Beschäftigtenkontext.                                                                                                                       | ja         |         |
| 5   | Wie werden Wiederholungen berücksichtigt (AK-24), ohne Personen wiederzuerkennen? Vorschlag: Frage „Spielst du zum ersten Mal?“ vor dem Start; nur Erstdurchgänge zählen in die Auswertung, Wiederholungen nur für die eigene Hero Card. Meldeschwelle als Pilotwert ab 50 Abschlüssen je Gruppe binnen einer Minute. | ja         |         |
| 6   | Wie erhält das Management die freigegebene Auswertung (AK-25)? Vorschlag: Bericht bzw. Link, den das Beratungsteam nach Prüfung weitergibt; kein Management-Konto.                                                                                                                                                    | nein       |         |
| 7   | Löschfristen für Gruppenaggregate samt Bericht und Kontaktanfragen, Rechtsgrundlage der Kontaktanfrage, Eintrag in `docs/dsgvo.md`? Vorschlag: Gruppenaggregate samt Bericht bis zum Ende des Beratungsauftrags; Kontaktanfragen 12 Monate nach letztem Kontakt.                                                      | ja         |         |
| 8   | Ist der Betriebsrat des Kunden beteiligt bzw. braucht es eine Vereinbarung, bevor Beschäftigte eingeladen werden? Klärt der Kunde; betrifft Hinweistexte und Start beim Kunden, nicht die lokale Abnahme.                                                                                                             | nein       |         |
| 9   | Produktivstandort und -betrieb (eigener Server, beim Kunden, Phase S)? Bis dahin nur lokale Abnahme.                                                                                                                                                                                                                  | nein       |         |
| 10  | Sagt der Kunde vertraglich zu, Ergebnisse nicht für Personalentscheidungen zu nutzen? Betrifft den Hinweistext vor dem Start.                                                                                                                                                                                         | nein       |         |
| 11  | Wie wird die Hero Card gespeichert (Bild, PDF, Druck) und sieht sie mehr als die Ergebnisseite? Vorschlag: Druck bzw. PDF der Ergebnisseite.                                                                                                                                                                          | nein       |         |
| 12  | Wird die Demo `docs/ai-heroes.html` ins Repo aufgenommen oder bleibt sie außerhalb? Sie liegt derzeit unversioniert im Arbeitsverzeichnis.                                                                                                                                                                            | nein       |         |
