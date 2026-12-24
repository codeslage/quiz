# 02 – AI Heroes: Plan

> Status: **Freigegeben** am 2026-12-18 durch den Inhaber
> Stand: 2026-12-24 (Fortsetzen ohne Erstspiel-Frage, Change `2026-12-24-heroes-fortsetzen-ohne-erstspiel`); 2026-12-18 (Stufe 3)
> Bezug: `spec.md` (Status: Geklärt, freigegeben am 2026-12-18), `CONSTITUTION.md` (v1.1.0), ADR 0005–0008 (neu) sowie ADR 0001–0004 in `docs/adr/`; `specs/01-quiz/plan.md` (Stand `main` nach PR-6)
> SDD-Stufe: 3 Plan

## Technischer Ansatz

AI Heroes wird ein **eigener Bereich in der bestehenden Astro-App** (ADR 0005). Er nutzt deren Plattform (Postgres mit Drizzle, Zod, Logging, Rate-Limit, Better Auth mit Google, Compose, CI) und teilt keinen fachlichen Code mit dem Quiz. Abgenommen wird nur lokal auf dem Mac mit Testdaten. Ein Produktivbetrieb ist nicht Teil dieses Plans.

Leitlinien:

- **Rechnen an einer Stelle, auf dem Server:** Ablauf (`engine.ts`), Hero Card (`card.ts`), Zählzellen (`tally.ts`) und Bericht (`report.ts`) sind reine Funktionen ohne I/O. Der Browser zeigt nur an. Bei jedem Schritt schickt er die bisherigen Antworten, und der Server rechnet den Ablauf nach (ADR 0006). Rolle, Phase und Dimension verlassen den Server nie vor dem Reveal; von der Bewertung nur die Stufe der gerade beantworteten Kompetenzaufgabe in der Lern-Rückmeldung (`feedback.verdict`, AK-8, Nachtrag ADR 0006).
- **Nichts Einzelnes speichern:** Es gibt keine Tabelle für Spiele. Ein gewertetes Erstspiel erhöht nur getrennte Zähler. Beim Teilnahmeschluss entsteht ein Bericht, die Zähler werden gelöscht (ADR 0007).
- **Kontakt ist getrennt:** Kontaktanfragen liegen in eigenen Tabellen mit Bezug nur zum Kunden (ADR 0008).
- **Regelwerk als Code:** Rollen und Regelwerk mit Version liegen in `ruleset.ts`. Jede Veröffentlichung kopiert das Regelwerk in den Inhaltsstand (ADR 0006).

## Wiederverwendung des vorhandenen Quiz-Stands

Grundlage ist `main` nach PR-6. Spielen, Speichern, Gruppen-Links, Vergleich und Admin-Login sind umgesetzt. Editor, Veröffentlichen, Gruppen-Admin, Kundenauswertung und Löschlauf (Spec 01, T-20 bis T-29) fehlen noch.

| Baustein                                                                                                              | Verwendung in AI Heroes                                                                                       |
| --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `db/client.ts`, `db/migrate.ts`, Drizzle-Migrationen                                                                  | unverändert, neue Tabellen in derselben Datenbank                                                             |
| `server/config.ts` (`parseEnv`)                                                                                       | neue Funktion `loadHeroesConfig` nach demselben Muster                                                        |
| `server/log.ts`                                                                                                       | unverändert genutzt; Schwärzen um `/heroes/<code>` und `/heroes/r/<token>` ergänzt                            |
| `server/rate-limit.ts`, `server/client-ip.ts`                                                                         | unverändert, eigene Instanz für Abschlüsse                                                                    |
| `server/auth.ts`, `server/admin.ts`, `admin-guard.ts`, `middleware.ts`                                                | Better Auth bleibt; zweite Liste `HEROES_TEAM_EMAILS`, zweiter geschützter Bereich (ADR 0005)                 |
| `server/test-database.ts`, `e2e/db.ts`, Playwright- und Vitest-Setup                                                  | unverändert; `e2e/heroes-db.ts` für Testdaten                                                                 |
| `client/dom.ts` (`el`, `srOnly`), Lint-Verbot von HTML aus Strings                                                    | unverändert; gilt automatisch auch für die neuen Ordner (AK-32)                                               |
| `layouts/Quiz.astro`, `styles/quiz.css` (Hell/Dunkel, reduzierte Bewegung)                                            | Farbwerte und Grundstil übernommen; eigenes `layouts/Heroes.astro` mit neutralem Titel (AK-7)                 |
| Compose, Dockerfile, CI-Jobs `integration` und `e2e`                                                                  | unverändert; Compose bekommt neue Variablen                                                                   |
| **Nicht** verwendet: `domain/content.ts`, `scoring.ts`, `aggregate.ts`, `submission.ts`, Tabellen `runs` und `groups` | anderes Modell: Punkte, Ränge und gespeicherte Antworten widersprechen AK-2 und AK-33; Gruppen hängen am Quiz |
| **Nicht** verwendet: Quiz-Editor                                                                                      | existiert noch nicht (T-20ff offen). Ein gemeinsames Formular-Gerüst erst beim dritten Vorkommen (Artikel XV) |

Übernommen werden **Muster**, kein Code: zwei Schema-Stufen (Entwurf und veröffentlichbar), unveränderliche Versionen als JSON-Schnappschuss (ADR 0003), Spiel-Code im Base32-Format, Token nur als Hash, gleiche 404 für unbekannt und gesperrt, Zähler im Speicher (ADR 0004).

## Bausteine & Struktur

```
src/
├─ domain/heroes/          # rein, ohne I/O
│  ├─ ruleset.ts           # 8 Rollen, Regelwerk R1–R6 mit Version und Startwerten (Brüche)
│  ├─ content.ts           # Zod: HeroDraft, HeroPublishable (Regeln aus AK-3, AK-27, AK-28)
│  ├─ evidence.ts          # Stufen je Rolle, Kandidat und R1–R3 an einer Stelle (von engine und card genutzt)
│  ├─ engine.ts            # nextStep(content, rotation, answers) → Aufgabe | Ende (R6, AK-3–AK-9)
│  ├─ card.ts              # heroCard(content, answers, contentVersion) → Hero Card (R1–R5, AK-10–AK-16)
│  ├─ tally.ts             # Discovery-Antworten → Zählzellen (AK-21, AK-33)
│  ├─ report.ts            # Zellen → Bericht: Mindestzahl, Zellgrenze, Gegenunterdrückung, Rundung (AK-22, AK-23)
│  └─ requests.ts          # Zod: Schritt- und Kontaktanfrage (AK-32)
├─ server/heroes/
│  ├─ customers.ts, content.ts   # Kunden, Entwurf, Veröffentlichen (AK-27–AK-29)
│  ├─ groups.ts            # Gruppen, Link neu erzeugen, Archivieren, Löschen (AK-30, AK-31)
│  ├─ play.ts              # Schritt nachrechnen, Abschluss zählen (AK-24, AK-33)
│  ├─ burst.ts             # Meldeschwelle im Speicher (AK-24)
│  ├─ groups.ts            # Gruppen, Linkwechsel, Archivieren mit Erzeugen des Berichts (AK-25, AK-29, AK-30)
│  ├─ reports.ts           # Bericht prüfen, freigeben, abrufen (AK-21–AK-25)
│  ├─ contacts.ts          # Kontaktanfragen, Weitergaben, Widerruf, Löschen (AK-18–AK-20, AK-34)
│  ├─ retention.ts         # Löschlauf (AK-34)
│  └─ demo.ts              # Beispiel-Kunde, -Inhaltsstand, -Gruppe beim lokalen Start (AK-36)
├─ pages/heroes/           # [code].astro (Start und Spiel), r/[token].astro (Bericht), admin/**
├─ pages/api/heroes/       # step.ts, contact.ts, admin/**
├─ layouts/Heroes.astro
└─ client/heroes/          # play.ts (Ablauf, Rückmeldung, Reveal), card.ts (Hero Card, Druck), contact.ts
seed/ai-heroes-demo/       # content.json (fiktiver Kunde), reference-profiles.json, README (Herkunft)
```

Richtungen wie in Plan 01, geprüft per `eslint.project.js`. Neu kommt hinzu: Dateien unter `**/heroes/**` importieren keine Quiz-Module (`domain/content`, `scoring`, `aggregate`, `submission`, `server/quizzes`, `groups`, `runs`, `compare`). Quiz-Dateien importieren nichts aus `**/heroes/**`. `server/heroes/reports.ts` und `groups.ts` (dort entsteht der Bericht) importieren `contacts.ts` nicht, und umgekehrt (AK-20). Die Redaktion besteht aus Astro-Seiten mit HTML-Formularen, die der Server prüft. Anlegen, Bearbeiten, Speichern und Veröffentlichen funktionieren ohne Browser-Skript. Nur die laufenden Wort- und Platzhinweise nutzen `client/heroes/editor-hints.ts` mit `textContent`. Formulare gehen nur an dieselbe Herkunft (`security.checkOrigin` von Astro, Standard im Server-Modus).

## Datenmodell & Schnittstellen

### Inhalt (`HeroContent`, JSON-Schnappschuss je Inhaltsstand)

- `story`: `title`, `intro`, `notice` (kundenspezifischer Hinweistext, z. B. nach Frage 8 und 10)
- `missions[]`: `id`, `phase` (`discovery` | `exploration` | `validation`), `title`, `intro`; Reihenfolge = Erzählreihenfolge
- `contexts[]`: `id`, `name` (Arbeitskontexte, z. B. „Kundenanfrage“, „Monatsabschluss“)
- `tasks[]`: `id`, `missionId` (bestimmt die Phase), `role`, `dimension` (`interest` | `experience` | `competence`), `contextId` (nur Kompetenz), `text`, `options[]` (`id`, `text`, `level` 0–3), bei Kompetenz `feedback` (`better`: bessere Vorgehensweise, `reason`: Grund)
- `roles[]`: je Rolle `nextStep` (kundenspezifischer nächster Schritt) und `offer` (Text der Einladung)
- `ruleset`: Kopie aus `ruleset.ts`, beim Veröffentlichen gesetzt

Stufen der Optionen: Interesse 3 „sehr gern“ … 0 „eher nicht“, Erfahrung 3 „regelmäßig“ … 0 „noch nie“, Kompetenz 3 beste, 2 gute, 1 schwache, 0 ungünstige Vorgehensweise. Die Bewertung der Kompetenz-Optionen legt das Beratungsteam in der Redaktion fest (Vorschlag zu Frage 2). Im Demo-Inhalt kommt sie vom Inhaber.

`HeroPublishable` prüft zusätzlich zu Struktur und eindeutigen IDs (AK-27, AK-28):

1. Discovery enthält für jede Rolle gleich viele Aufgaben je Dimension, jeweils mindestens eine (AK-3). Im Pilot ist genau eine je Rolle und Dimension zulässig. Das Formular zeigt beim Hinzufügen einer weiteren Discovery-Aufgabe an, dass die 48 Plätze einschließlich Gegenproben, Vertiefung und Validation vollständig belegt sind.
2. Je Rolle gibt es Exploration-Kompetenzaufgaben: mindestens `max(1, k − Discovery-Kompetenz je Rolle)`, davon mindestens eine in einem anderen Kontext als alle Discovery-Kompetenzaufgaben dieser Rolle (Gegenprobe).
3. Je Rolle gibt es mindestens eine Validation-Kompetenzaufgabe.
4. Jede Kompetenzaufgabe hat Kontext, Rückmeldung und mindestens eine Option mit Stufe 3. Jede Aufgabe hat mindestens zwei Optionen.
5. Der schlimmste Fall (alle acht Rollen sind Kandidaten) passt in `max` (Budget, R6).
6. `nextStep` und `offer` sind für alle acht Rollen gesetzt, keine Texte sind leer.

Ungültiges wird mit Pfad und Grund abgelehnt.

### Regelwerk 1.0.0 (Startwerte, Frage 3)

| Wert  | Start | Bedeutung                                                       | Rechnerisch bei 1 Discovery-Aufgabe je Rolle und Dimension                                                                                                         |
| ----- | ----- | --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| _k_   | 3     | Kompetenzaufgaben aus Discovery und Exploration je Rolle für R1 | 1 Discovery + 1 Gegenprobe + 1 Vertiefung                                                                                                                          |
| _H_   | 3/4   | Hero: Mittel der Discovery- und Exploration-Kompetenz           | ≥ 7 von 9 Stufenpunkten (z. B. 3-3-1, 3-2-2); erreichbar                                                                                                           |
| _V_   | 2/3   | Hero: Validation-Kompetenz                                      | Stufe ≥ 2 im Validation-Fall (beste oder gute Antwort)                                                                                                             |
| _I_   | 2/3   | Interesse für Rising Hero und für Kandidaten nach R6            | Stufe ≥ 2 („gern“ oder „sehr gern“)                                                                                                                                |
| _R_   | 1/2   | Rising Hero und Kandidat nach R6; _R_ < _H_                     | nach 1 Aufgabe ≥ 2 von 3, nach 2 ≥ 3 von 6, nach 3 ≥ 5 von 9; bei Interesse ≥ 2 reichen 5–6 von 9 für Rising Hero, bei nicht bestandener Validation auch 7–9 von 9 |
| _max_ | 48    | Höchstzahl an Aufgaben                                          | = schlimmster Fall 8 × 6; kein Kandidat wird abgeschnitten                                                                                                         |
| _min_ | 32    | Mindestzahl (ergibt sich)                                       | 24 Discovery + 8 Gegenproben                                                                                                                                       |

Vergleiche laufen ganzzahlig (`Summe × Nenner ≥ Zähler × Höchstsumme`). Werte mit mehreren Aufgaben sind Mittelwerte der Stufen. Eine Rolle ist **Kandidat**, wenn Interesse ≥ _I_ oder Discovery- und Exploration-Kompetenz ≥ _R_.

### Ablauf (`engine.ts`)

Eingabe: Inhaltsstand, Rotation `r` (0–7), Liste `[{taskId, optionId}]`. Die Rollenreihenfolge ist die Grundreihenfolge, um `r` verschoben.

1. **Discovery:** Missionen der Phase in Inhaltsreihenfolge. In der Mission _m_ werden die Aufgaben nach Rollenreihenfolge, zusätzlich um _m_ verschoben, sortiert. Alle Spielenden erhalten dieselben Aufgaben. Keine Rolle kommt stets zuerst (AK-3).
2. **Gegenproben:** je Rolle in Rollenreihenfolge die erste Exploration-Kompetenzaufgabe, deren Kontext von der Discovery dieser Rolle abweicht. Das gilt für alle acht Rollen, unabhängig von den Antworten (AK-4).
3. **Vertiefung:** Für jede Rolle, die jetzt Kandidat ist und weniger als _k_ Kompetenzaufgaben hat, kommen weitere Exploration-Aufgaben, bis _k_ erreicht ist. Nach jeder Antwort wird neu geprüft (AK-4).
4. **Validation:** Jede Rolle, die nach Schritt 3 Kandidat ist, bekommt ihre erste Validation-Aufgabe. Welche Aufgabe und ob sie kommt, hängt nur von Interesse sowie Discovery- und Exploration-Kompetenz ab, nie von Validation-Antworten (AK-6).
5. **Ende**, wenn nichts mehr offen ist oder _max_ erreicht wurde (R6).

`nextStep` bekommt Validation-Antworten nur als „beantwortet“ (Typ ohne Stufe). Damit ist AK-6 schon im Typ abgesichert.

### Beispielpfade (Referenzprofile, `seed/ai-heroes-demo/reference-profiles.json`)

Ein Profil ist eine Antwortregel je Rolle (Stufe für Interesse, Erfahrung, Kompetenz je Phase). Der Test spielt es mit `engine.ts` durch und prüft Aufgabenzahl und Hero Card, und zwar für alle acht Rotationen.

| Profil                     | Antworten (sonst Interesse 0–1, Erfahrung 0, Kompetenz 0)                      | Aufgaben | Erwartete Hero Card                        | AK, Regel           |
| -------------------------- | ------------------------------------------------------------------------------ | -------- | ------------------------------------------ | ------------------- |
| P1 Ein Hero                | Coding: Interesse 3, Kompetenz 3 überall                                       | 34       | Coding Hero                                | AK-9, AK-11, R2     |
| P2 Mehrere Heroes          | Coding und Data wie P1                                                         | 36       | Coding Hero, Data Detective (gleichrangig) | AK-11, R4           |
| P3 Hero + Rising           | Coding wie P1; Prompt: Interesse 3, Kompetenz 2-2-1                            | 36       | Coding Hero, Prompt Master Rising          | AK-11, R3, R4       |
| P4 Nur Rising              | Prompt: Interesse 2, Kompetenz 2-2-2                                           | 34       | Prompt Master Rising                       | AK-11, R3           |
| P5 Offenes Profil          | alle Rollen: Interesse 1, Erfahrung 1, Kompetenz 1                             | 32       | „noch nicht genug Hinweise“ mit Interessen | AK-11, AK-13, R5    |
| P6 Erste Wahl              | erste Interessenfrage (Rolle A): 3; Kompetenz für A 0, für B 3 überall         | 36       | B Hero, A nichts                           | AK-5                |
| P7 Viel Erfahrung          | alle Rollen: Erfahrung 3, Interesse 3, Kompetenz 0                             | 48       | offenes Profil, kein Hero                  | AK-12, AK-9 (_max_) |
| P8 Allrounder              | alle Rollen: Interesse 2, Kompetenz 3 überall                                  | 48       | acht Heroes, gleichrangig                  | AK-9, AK-28, R4     |
| P9 Validation widerspricht | Coding: Interesse 3, Kompetenz 3-3-3, Validation 0                             | 34       | Coding Rising, kein Hero                   | AK-6, R2, R3        |
| P10 Spätstarter            | Automation: Interesse 0, Discovery 1, Gegenprobe 3, Vertiefung 3, Validation 3 | 34       | Automation Hero, ohne frühen Hinweis       | AK-4                |

P1 im Einzelnen (Rotation 0): 24 Discovery-Aufgaben → 8 Gegenproben (Coding 3, sonst 0) → 1 Vertiefung Coding → 1 Validation Coding → Reveal. Klare Evidenz endet nach 34 Aufgaben, unklare nach bis zu 48 (AK-9).

### Spielbare Dauer

Annahmen: Interesse 15 s, Erfahrung 10 s, Kompetenz mit Rückmeldung 35–45 s; dazu etwa 2 Minuten für Einleitung, Hinweis, Missionen und Reveal.

| Fall                     | Aufgaben | Dauer inkl. Rahmen |
| ------------------------ | -------- | ------------------ |
| Mindestdauer (P5)        | 32       | ca. 15–17 min      |
| Typisch (1–3 Kandidaten) | 34–38    | ca. 16–21 min      |
| Höchstdauer (P7, P8)     | 48       | ca. 24–29 min      |

Für den Pilot werden Interesse und Erfahrung je Tätigkeit direkt hintereinander als zwei kurze Einzelentscheidungen ohne zusätzliche Zwischenseite präsentiert. Beide bleiben getrennt bewertet. Die Testspiele erfassen zusätzlich die Dauer je Phase, um gezielt lange Texte zu kürzen, bevor die Zahl der Kompetenzfälle sinkt.

Damit das reicht, gilt als Redaktionsregel: Kompetenzfall höchstens 80 Wörter, Optionen höchstens 20 Wörter, Rückmeldung höchstens 40 Wörter. Die Länge zeigt die Redaktion als Hinweis an, sie blockiert nicht. Gemessen wird in den Testspielen nach AK-11 von außen mit der Stoppuhr, nie in der App. Im Pilot bleiben alle 32–48 Aufgaben möglich. Die geschätzten 15–29 Minuten sind akzeptiert. Auch bei längeren Spielen bewerten wir zuerst Spielfluss und Rückmeldungen, bevor wir den Umfang ändern.

### Hero Card (`card.ts`)

Eingabe sind die Antworten je Aufgabe, die Reihenfolge spielt keine Rolle (AK-16). Die Card enthält je Hero- und Rising-Rolle getrennt Kompetenz („bestätigt“ ≥ _H_ und _V_, „im Aufbau“ ≥ _R_), Erfahrung (Stufe als Wort) und Interesse (Stufe als Wort), dazu `nextStep` (AK-10, AK-14). Ein Gesamtwert, Zahlen und Punkte fehlen. Beim offenen Profil stehen dort die Interessen aller acht Rollen mit ihrer jeweiligen Stufe (auch bei P5 ohne hohe Werte) und das Angebot zum Weiterentdecken (AK-13). Außerdem stehen auf jeder Card Inhaltsstand, Regelwerk-Version und der Hinweis „Orientierung, keine Beurteilung“. Gespeichert wird die Card über Drucken bzw. „Als PDF sichern“ im Browser, mit eigenem Druck-Stil und ohne Namen (Vorschlag zu Frage 11, AK-15).

### Zählung und Bericht

- **Abschluss:** Der Client sperrt die Eingabe sofort beim Absenden und wiederholt den letzten Schritt auch bei Zeitüberschreitung nicht automatisch. Fehlt die Antwort auf den Abschluss, zeigt die Seite „Wir konnten den Abschluss nicht bestätigen. Du kannst dein Ergebnis ohne erneute Wertung abrufen.“ Der einzige erneute Abruf sendet die Antworten als Wiederholung und erhöht keine Berichtszähler. Ein E2E-Test prüft Doppelklick, Antwortverlust und erneuten Abruf. Endet der Ablauf, rechnet der Server die Card. Hat die Person beim Start „Ich spiele zum ersten Mal“ gewählt und ist die Gruppe offen (Sperre `FOR UPDATE`), erhöht er in einer Transaktion 24 Zellen (8 Rollen × 3 Dimensionen, Discovery-Stufe) und die Gesamtzahl. Jeder Abschluss, auch eine Wiederholung, zählt in `burst.ts`. Abschlüsse sind je IP über `RATE_LIMIT_GROUP` begrenzt.
- **Bericht** (`report.ts`, beim Archivieren):
  - Unter 10 gewerteten Erstspielen steht nur „noch zu wenige Teilnahmen“, ohne Anzahl (AK-22).
  - Sonst je Rolle und Dimension die Anteile der Stufen 0–3 an der Zeilensumme. Fehlende Zellen zählen als 0. Felder mit 1–4 Personen werden unterdrückt. Umfassen die unterdrückten Felder zusammen eine bis vier Personen, wird zusätzlich das kleinste sichtbare Feld mit Personen unterdrückt, bei Gleichstand die niedrigere Stufe. Bleibt genau eine sichtbare Stufe mit Personen, wird die ganze Zeile unterdrückt. Ansonsten bleiben leere Felder als 0 sichtbar. Beispiele: 9 und 1 → beide unterdrückt, 10, 0, 0, 0 → Zeile unterdrückt.
  - Prozentwerte werden auf 5 gerundet, bei Gleichstand aufwärts (AK-23).
  - Der Bericht enthält die Anzahl der gewerteten Erstspiele. Die Bestätigungsseite und in Schritt 8b die Berichtsanzeige weisen darauf hin, dass Selbstauskünfte Mehrfachzählungen nicht ausschließen (AK-24).
  - Filter, Teilgruppen und Zeitfenster gibt es nicht. Summen über Gruppen hinweg auch nicht.
- **Freigabe:** Ist `release_blocked` gesetzt, muss das Beratungsteam erst „geprüft“ bestätigen. Bei der Freigabe entsteht der Token, nur sein Hash wird gespeichert. `/heroes/r/<token>` antwortet bei unbekanntem Token und vor der Freigabe gleich mit 404 und sendet `Referrer-Policy: no-referrer` (AK-25).

### Tabellen (Präfix `hero_`)

| Tabelle                 | Felder (Auszug)                                                                                                                                                                             | Hinweis                                                                                                       |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `hero_customers`        | `id`, `label` (intern), `engagement_ends_on` (Beratungsende), `draft` (JSONB), `created_at`, `updated_at`                                                                                   | Kundenname nur in der DB, nie im Repo                                                                         |
| `hero_content_versions` | `id`, `customer_id`, `number`, `content` (JSONB, `HeroPublishable` inkl. Regelwerk), `published_at`; eindeutig (`customer_id`, `number`)                                                    | unveränderlich, keine Update-Funktion (AK-29)                                                                 |
| `hero_groups`           | `id`, `customer_id`, `content_version_id` (beim Anlegen fest), `label`, `play_code` (10 Zeichen Base32, eindeutig), `closed_at`, `release_blocked`, `created_at`                            | Linkwechsel ändert nur `play_code` (AK-29, AK-30)                                                             |
| `hero_tallies`          | `group_id`, `role`, `dimension`, `level` (0–3), `count`; Schlüssel aus den ersten vier                                                                                                      | keine Zeitstempel; beim Archivieren gelöscht                                                                  |
| `hero_totals`           | `group_id`, `first_plays`                                                                                                                                                                   | wie oben                                                                                                      |
| `hero_reports`          | `group_id` (eindeutig), `content` (JSONB), `created_at`, `reviewed_at`, `released_at`, `token_hash`                                                                                         | unveränderlicher Inhalt (AK-25)                                                                               |
| `hero_contacts`         | `id`, `customer_id`, `name`, `email`, `wishes`, `roles` (selbst gewählt), `consent_share`, `share_revoked_at`, `created_at`, `last_contact_at` (NOT NULL, beim Anlegen gleich `created_at`) | kein Bezug zu Gruppe oder Inhaltsstand (ADR 0008)                                                             |
| `hero_contact_shares`   | `id`, `contact_id`, `recipient` (Funktion), `shared_at`, `revocation_notified_at`                                                                                                           | Nachweis nach AK-19                                                                                           |
| `hero_saved_games`      | `code_hash` (SHA-256 des Spielcodes, Primärschlüssel), `rotation` (0–7), `answers` (JSONB), `expires_at`                                                                                    | nur auf Wunsch, ohne Gruppe oder Person; gelöscht beim Abschluss, sonst nach 7 Tagen (AK-33, AK-39, ADR 0010) |

Für `hero_groups`, `hero_tallies`, `hero_totals` und `hero_reports` gilt eine Löschkaskade von der Gruppe aus. Ein Schema-Test prüft, dass keine `hero_`-Tabelle Spalten für Antworten, Spiele, Hero Cards, IP-Adressen, Geräte oder Spielzeiten hat (AK-33); einzige Ausnahme ist `hero_saved_games.answers` (AK-39, ADR 0010), deren vier Spalten der Test genau prüft.

### Endpunkte und Seiten

| Weg                                        | Wer           | Zweck                                                                                                                                                                                                      | AK                 |
| ------------------------------------------ | ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------ |
| `GET /heroes/<code>`                       | Link          | Start: Story, Hinweis (Gespeichertes, Empfänger, Fristen, `PRIVACY_URL`), Erstspiel-Frage; unbekannt/geschlossen → 404                                                                                     | AK-1, AK-24        |
| `POST /api/heroes/step`                    | Link          | `{code, rotation, firstPlay, answers}` → nächste Aufgabe mit Rückmeldung oder Hero Card; 400, 404, 413 (keine Grenze je Schritt, begrenzt werden Abschlüsse in T-23; Entscheidung des Inhabers 2026-12-18) | AK-2–AK-10, AK-32  |
| `POST /api/heroes/contact`                 | Link          | Kontaktanfrage (strikt), 201, 400, 413 (über 4 KiB) oder 429 (IP-Grenze wie beim Spielabschluss, Bereich „heroes“); der Code ermittelt nur den Kunden, auch nach dem Teilnahmeschluss                      | AK-18, AK-19       |
| `GET /heroes/r/<token>`                    | Management    | freigegebener Bericht                                                                                                                                                                                      | AK-21–AK-25        |
| `/heroes/admin/**`, `/api/heroes/admin/**` | Beratungsteam | Kunden, Redaktion, Veröffentlichen, Gruppen, Berichte, Kontakte                                                                                                                                            | AK-26–AK-31, AK-20 |

Antworten von `step` enthalten nur `{kind: 'task', mission: {number, title, intro}, task: {id, text, options[{id, text}]}, feedback?}` oder `{kind: 'card', card, feedback?}`; `feedback` ist `{verdict: 'best' | 'good' | 'other', better, reason}` (AK-8). `mission.number` (1–3) speist die Fortschrittsanzeige (AK-38). Spielstand mit Code (AK-39, ADR 0010, ersetzt den Weiterspiel-Link aus Schritt 11): `POST /api/heroes/save` speichert auf Wunsch Rotation und Antworten unter dem Hash eines 10-stelligen Codes in `hero_saved_games` (ohne Gruppe, 7 Tage), `POST /api/heroes/resume` liefert sie für eine offene Gruppe zurück, wenn sie zu deren Inhalt passen; `step` mit `saveCode` löscht den Stand beim Abschluss. Beim Fortsetzen startet die nächste offene Frage direkt mit `firstPlay: false`. Beim Veröffentlichen ersetzt der Server redaktionelle IDs für Aufgaben und Optionen durch zufällige UUIDs und mischt die Optionen von Kompetenzaufgaben unabhängig von ihrer Bewertung; Interesse und Erfahrung sind Skalen und behalten ihre Reihenfolge (Entscheidung des Inhabers, 2026-12-18). Diese Zuordnung bleibt im Inhaltsstand stabil. Ein Test mit den redaktionellen IDs `best` und `coding-comp-1` prüft Antwort und DOM auf beide Werte. Ein striktes Ausgabeschema im Test stellt sicher, dass `role`, `phase`, `dimension` und `level` fehlen (AK-7). Erfolgreiche Schritte, Abschlüsse und Kontaktanfragen werden nicht protokolliert, Ablehnungen nur mit Grund und Art des Wegs (ADR 0008).

### Einstellungen (neu, `.env.example`)

`HEROES_TEAM_EMAILS` (Beratungsteam, Frage 1), `HEROES_BURST_LIMIT` (Pilotwert 50 je Minute und Gruppe), `HEROES_DEMO` (`true` nur lokal und in E2E: legt beim Start Beispielkunde, Inhaltsstand und Gruppe mit festem Demo-Code an, idempotent). Alle werden beim Start per Zod geprüft.

### Neue Abhängigkeiten

Keine. Gebraucht werden nur Pakete, die das Repo schon hat.

## Schritte (je ein PR)

Jeder PR erhält ein unabhängiges Review durch Claude Opus 5.5 in frischem Kontext. Claude Sonnet 5.5 übernimmt abgegrenzte Routineaufgaben (bis 2026-12-18 war dafür Qwen4 vorgesehen; ersetzt nach dem Vergleich bei T-02). Hat Astra 6.3 kein Kontingent, übernimmt Claude.

### Schritt 1 – Regelwerk, Inhalt und Ablauf (rein)

**Modellwahl** – Astra 6.3 für Regelwerk und Ablauf, Sonnet 5.5 für vorgegebene Testfälle, Opus 5.5 für Missionstexte.

`ruleset.ts`, `content.ts` (beide Stufen mit allen Prüfungen), `engine.ts`, `card.ts`; Demo-Inhalt mit fiktivem Kunden (8 Rollen × mindestens 6 Aufgaben); Referenzprofile P1–P10. Wird der PR zu groß: 1a Regelwerk und Inhalt, 1b Ablauf, Card und Profile. → AK-3, AK-4, AK-5, AK-6, AK-9, AK-10, AK-11, AK-12, AK-13, AK-16, AK-27, AK-28 (jeweils Unit)

### Schritt 2 – Bereich, Tabellen, Zugang

**Modellwahl** – Astra 6.3 für Zugänge und Migration, Sonnet 5.5 für einfache Konfigurationstests.

Migration der `hero_`-Tabellen, Importgrenzen in `eslint.project.js`, `HEROES_TEAM_EMAILS` in Konfiguration, Auth-Hook, Guard und Middleware, leere Startseite der Redaktion. Schwärzen im Log, `HEROES_DEMO` in `start.ts` und Compose, Runbook-Abschnitt. → AK-26, AK-33 (Schema), AK-35, AK-36 (Start)

### Schritt 3 – Spielen

**Modellwahl** – Astra 6.3 für Spielablauf und Oberfläche.

Startseite mit Hinweis und Erstspiel-Frage, `POST /api/heroes/step` mit Nachrechnen, Spielablauf im Browser (Mission, Aufgabe, Rückmeldung, Fokus, Tastatur, reduzierte Bewegung, neutraler Seitentitel). Noch ohne Zählen. → AK-1, AK-2, AK-3, AK-5, AK-7, AK-8, AK-10 (E2E), AK-32 (Spiel), AK-37

### Schritt 4 – Hero Card und Einladung

**Modellwahl** – Astra 6.3 für Oberfläche, Opus 5.5 für Einladungstexte.

Reveal, Hero Card mit Druck-Stil, Fragen zur Rolle je Rolle, Einladung zu Community und Mentoring mit gleichwertigem „Heute nicht“. Ablehnen wird nicht gesendet. → AK-13, AK-14, AK-15, AK-17

### Schritt 5 – Zählen

**Modellwahl** – Astra 6.3 für Zählung und Transaktionen, Sonnet 5.5 für Grenzwerttests.

Abschluss zählt Discovery-Zellen nur bei Erstspiel und offener Gruppe, Meldeschwelle, Rate-Limit für Abschlüsse, keine Logs bei Erfolg. → AK-24 (Zählung, Meldeschwelle), AK-33

### Schritt 6 – Kontaktanfragen

**Modellwahl** – Astra 6.3 für Datenschutz und Kontaktablauf.

Formular nach der Einladung (Rollen nicht vorausgewählt, zwei getrennte Einwilligungen), `POST /api/heroes/contact`, Liste und Detail für das Beratungsteam, Weitergabe erfassen, Widerruf, „Empfänger informiert“, Löschen auf Wunsch. → AK-18, AK-19, AK-20, AK-34 (Löschen auf Wunsch) Löschen auf Wunsch erst, wenn alle Empfänger früherer Weitergaben über den Widerruf informiert sind (sonst 409); Reihenfolge: widerrufen, informieren, löschen (Review PR-06, AK-19).

### Schritt 7 – Redaktion und Veröffentlichen

**Modellwahl** – Astra 6.3 für Redaktion und Feldprüfungen (T-27 ebenfalls mit Astra umgesetzt).

Kunden anlegen (mit Beratungsende), Formulare für Story, Missionen, Kontexte, Aufgaben und Rollen-Texte, Entwurf speichern, Veröffentlichen mit Gründen je Feld, Versionsliste. Wird der PR zu groß: 7a Formulare, 7b Veröffentlichen. → AK-27, AK-28 (Integration), AK-29, AK-32 (Redaktion)

Das Formular unter `/heroes/admin/customers/<id>` überträgt den ganzen Entwurf. Hinzufügen und Entfernen ändern nur die Formularansicht. Speichern prüft `HeroDraft`. Veröffentlichen prüft zusätzlich über `publishContent` und speichert Entwurf und Version gemeinsam in einer Transaktion. Eine Zeilensperre auf dem Kunden ordnet gleichzeitige Veröffentlichungen. Bei Ablehnung bleibt der gespeicherte Stand unverändert.

### Schritt 8 – Gruppen und Abschlussbericht

**Modellwahl** – Astra 6.3 für Berichte und Freigabe, Sonnet 5.5 für vorgegebene Berichtstests.

**8a – Gruppen und Berichtserstellung.** In der Kundenredaktion legt das Team Gruppen an, sieht den Spiel-Link und kann ihn ersetzen. Der Spiel-Link nutzt die Basisadresse aus `BETTER_AUTH_URL`. Die Kundensperre beim Anlegen ordnet die Versionswahl gegenüber gleichzeitigen Veröffentlichungen. Der Inhaltsstand bleibt beim Linkwechsel fest. Auch die lokale Demo behält einen geänderten Link beim Neustart.

Unter `/heroes/admin/groups/<id>/archive` bestätigt das Team den endgültigen Teilnahmeschluss mit „Teilnahmeschluss“. Ein bedingtes `UPDATE` sperrt die offene Gruppe und setzt `closed_at`. Dieselbe Transaktion erzeugt den Bericht und löscht Zähler und Gesamtzahl. Wartende Abschlüsse, Linkwechsel und erneutes Archivieren finden danach keine offene Gruppe mehr. → AK-21 bis AK-25, AK-29, AK-30

**8b – Anzeige und Freigabe.** Bericht ansehen, Prüfung bei Sperre, Freigabe mit Token, Management-Seite, endgültiges Löschen mit Bestätigungsseite. → AK-20 bis AK-25, AK-31

### Schritt 9 – Löschfristen

**Modellwahl** – Astra 6.3 für Löschlogik, Sonnet 5.5 für Fristtests.

Löschlauf beim Start und täglich: Gruppen samt Zählern und Berichten nach `engagement_ends_on`, Kontaktanfragen zwölf Monate nach `last_contact_at`, seit Schritt 12 auch abgelaufene Spielstände (`expires_at`); das Protokoll enthält nur Anzahlen, Fehler werden protokolliert. → AK-34

### Schritt 10 – Lokale Abnahme

**Modellwahl** – Astra 6.3 für Integration und lokale Abnahme.

Runbook `docs/runbooks/ai-heroes-lokal.md` mit Demo-Link, Redaktion, Bericht und Testspielen. Manuelle Protokolle: lokaler Start auf dem Mac, Bildschirmleser, Druck und PDF, Testspiele nach AK-11 mit vorher festgelegten Erwartungen, nur Abweichungen und Entscheidungen, ohne Personenbezug. → AK-11 (manuell), AK-15 (manuell), AK-36, AK-37 (manuell)

Reihenfolge: 1 → 2 → 3 → 4 → 5 → 6. Schritt 7 kann nach 2 parallel laufen. 8 folgt auf 5 und 7, 9 auf 6 und 8, 10 kommt zuletzt.

## Teststrategie

Drei Ebenen wie in Plan 01: **Unit** (`*.test.ts`), **Integration** gegen Postgres (`*.int.test.ts`), **E2E** mit Playwright gegen Compose (`HEROES_DEMO=true`; Sitzung des Beratungsteams direkt in der DB). Das E2E liest `seed/ai-heroes-demo/content.json`, um Antworten nach Rolle zu wählen.

| AK    | Testart                  | Wo                                                                                                                                                                                                                                                                                                                                                                                            |
| ----- | ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AK-1  | E2E                      | `e2e/heroes-play.spec.ts`: Demo-Link startet ohne Anmeldung, Hinweis und Link vorhanden; falscher, geschlossener Code → 404                                                                                                                                                                                                                                                                   |
| AK-2  | E2E                      | `e2e/heroes-play.spec.ts`: über alle Schritte kein Text aus einer Sperrliste (Punkte, XP, Rang, Level, Bestenliste, Sekunden), kein `progressbar`, kein Timer                                                                                                                                                                                                                                 |
| AK-3  | Unit + E2E               | `content.test.ts` (Ungleichgewicht abgelehnt), `engine.test.ts` (gleiche Menge für alle Rotationen, erste Rolle wechselt); E2E: Discovery-Menge = Inhalt                                                                                                                                                                                                                                      |
| AK-4  | Unit                     | `engine.test.ts`: jede Rolle bekommt eine Gegenprobe in anderem Kontext; Vertiefung hängt von Antworten ab; P10                                                                                                                                                                                                                                                                               |
| AK-5  | Unit + E2E               | `profiles.test.ts` P6 für alle Rotationen; `e2e/heroes-play.spec.ts` spielt P6 bis zur Card                                                                                                                                                                                                                                                                                                   |
| AK-6  | Unit                     | `engine.test.ts`: Validation-IDs ∉ Discovery/Exploration; andere Validation-Stufen ergeben dieselbe Aufgabenfolge; `card.test.ts`: Validation nur in R1/R2; P9                                                                                                                                                                                                                                |
| AK-7  | Integration + E2E        | `play.int.test.ts`: striktes Ausgabeschema ohne Rolle, Phase, Dimension, Stufe; E2E: vor dem Reveal kein Rollenname in Text und `<title>`                                                                                                                                                                                                                                                     |
| AK-8  | E2E                      | `e2e/heroes-play.spec.ts`: nach jedem Kompetenzfall bessere Vorgehensweise und Grund, ohne Rollenname                                                                                                                                                                                                                                                                                         |
| AK-9  | Unit                     | `profiles.test.ts`: P1 = 34, P3 = 36, P7/P8 = 48; keine Folge > _max_ (Eigenschaftstest über zufällige Antworten, fester Seed)                                                                                                                                                                                                                                                                |
| AK-10 | Unit + E2E               | `card.test.ts`: drei getrennte Felder je Rolle, kein Gesamtwert im Typ; E2E: drei Angaben je Rolle sichtbar                                                                                                                                                                                                                                                                                   |
| AK-11 | Unit + manuell           | `profiles.test.ts` P1–P10 (je Regel mindestens ein Fall); Protokoll `specs/02-ai-heroes/reviews/testspiele.md` (nur Abweichungen, ohne Personenbezug)                                                                                                                                                                                                                                         |
| AK-12 | Unit                     | `profiles.test.ts` P7; `card.test.ts`: Erfahrung und Interesse 3 bei Kompetenz 0 → kein Hero                                                                                                                                                                                                                                                                                                  |
| AK-13 | Unit + E2E               | `card.test.ts` P5; E2E: offenes Profil mit Interessen und Angebot, keine Rolle                                                                                                                                                                                                                                                                                                                |
| AK-14 | E2E                      | `e2e/heroes-play.spec.ts` (P3): Hero und Rising gleichrangig, drei Angaben, nächster Schritt, Inhaltsstand und Regelwerk-Version                                                                                                                                                                                                                                                              |
| AK-15 | E2E + manuell            | E2E: Druck-Stil (`emulateMedia print`) zeigt die Card ohne Namen; keine Anfrage an den Server nach dem Reveal ohne Zutun; manuell Druck und PDF in Safari und Chrome                                                                                                                                                                                                                          |
| AK-16 | Unit                     | `card.test.ts`: gleiche Antworten in anderer Reihenfolge bzw. Rotation → gleiche Card; Regelwerk aus dem Inhaltsstand, nicht aus dem Code                                                                                                                                                                                                                                                     |
| AK-17 | E2E                      | `e2e/heroes-contact.spec.ts`: Fragen je Rolle (Hero bzw. Rising), Einladung für alle Profile, „Heute nicht“ ohne Netzwerkanfrage                                                                                                                                                                                                                                                              |
| AK-18 | Integration + E2E        | `contacts.int.test.ts`: Zusatzfeld (z. B. `answers`, `card`) → 400; Datensatz ohne Gruppe und Inhaltsstand; Rolle nur bei eigener Auswahl; E2E-Formular                                                                                                                                                                                                                                       |
| AK-19 | Integration + E2E        | `contacts.int.test.ts`: Weitergabe ohne Zustimmung bzw. nach Widerruf abgelehnt; nach Widerruf „informiert“ Pflicht; E2E: Hinweis vor dem Absenden                                                                                                                                                                                                                                            |
| AK-20 | Integration              | `access.int.test.ts`: Kontakte ohne Sitzung, mit Quiz-Admin-Sitzung und mit Berichts-Token nicht erreichbar; Bericht enthält keine Kontaktdaten                                                                                                                                                                                                                                               |
| AK-21 | Unit + Integration + E2E | `report.test.ts`, `reports.int.test.ts`: nur Discovery-Zellen und Anzahl, keine Hero-Einstufungen; `e2e/heroes-report.spec.ts`                                                                                                                                                                                                                                                                |
| AK-22 | Unit + Integration + E2E | `e2e/heroes-report.spec.ts`, `report.test.ts`, `reports.int.test.ts`: 9 Erstspiele → nur Hinweis, keine Zahl; 10 → Bericht mit Anzahl und Zellschutz                                                                                                                                                                                                                                          |
| AK-23 | Unit + Integration       | `report.test.ts` (5/5/5/5 vollständig sichtbar, 9/1, 10/0/0/0, Rundung 12,5 → 15) und `reports.int.test.ts`; Bericht-Endpunkt nimmt keine Filterparameter an                                                                                                                                                                                                                                  |
| AK-24 | Unit + Integration       | `play.int.test.ts`: 4 Erstspiele + 6 Wiederholungen → keine Freigabe; `burst.test.ts` mit Uhr: 50 in einer Minute → Sperre, Zähler verfällt; Hinweistext                                                                                                                                                                                                                                      |
| AK-25 | Integration + E2E        | `groups.int.test.ts`: kein Bericht vor dem Archivieren, genau einer danach, Abschluss nach dem Archivieren abgelehnt (auch gleichzeitig); 404 vor der Freigabe                                                                                                                                                                                                                                |
| AK-26 | Integration + E2E        | `access.int.test.ts`: ohne, fremde, Quiz-Admin- und Team-Sitzung je Weg; `e2e/heroes-admin.spec.ts`                                                                                                                                                                                                                                                                                           |
| AK-27 | E2E                      | `e2e/heroes-redaktion*.spec.ts`: Aufgabe mit Phase, Rolle und Dimension anlegen; Entwurf nicht spielbar                                                                                                                                                                                                                                                                                       |
| AK-28 | Unit + Integration       | `content.test.ts` je Regel 1–6; `content.int.test.ts`: Veröffentlichen lehnt mit Pfad und Grund ab                                                                                                                                                                                                                                                                                            |
| AK-29 | Integration              | `content.int.test.ts`: Version 2 neu, Version 1 unverändert; `groups.int.test.ts`: Gruppe bleibt nach Linkwechsel und neuer Version bei Version 1                                                                                                                                                                                                                                             |
| AK-30 | Integration + E2E        | `groups.int.test.ts`, `e2e/heroes-gruppen-acceptance.spec.ts`: anlegen, Link neu (alter → 404), Archivieren nur mit Bestätigung, danach kein Spiel, kein Linkwechsel, keine Reaktivierung                                                                                                                                                                                                     |
| AK-31 | Integration + E2E        | `groups.int.test.ts`: Löschen ohne bzw. mit falscher Bestätigung abgelehnt, Kaskade; E2E-Bestätigungsseite zeigt Betroffenes                                                                                                                                                                                                                                                                  |
| AK-32 | Integration + E2E        | je Grenze (step, contact, admin-Formulare) ungültig → 400, nichts gespeichert; `e2e/heroes-xss.spec.ts` und `e2e/heroes-redaktion-fields.spec.ts` mit Schadcode in allen Inhaltsfeldern                                                                                                                                                                                                       |
| AK-33 | Integration + E2E        | `schema.test.ts` (verbotene Spalten); `play.int.test.ts`: nach P-Spiel mit seltener Kombination nur Zellen und Anzahl in der DB, kein Treffer über alle Tabellen, kein Log; E2E: keine Cookies, kein Storage                                                                                                                                                                                  |
| AK-34 | Integration              | `retention.int.test.ts`: Beratungsende − 1 Tag bleibt, + 1 Tag weg; Kontakt über das echte Formular ohne weiteren Kontakt und ohne manuell gesetztes Datum nach 12 Monaten ± 1 Tag; Log nur mit Anzahl; Löschen auf Wunsch                                                                                                                                                                    |
| AK-35 | CI                       | alle bisherigen Unit-, Integrations- und E2E-Tests unverändert grün; Lint-Regel gegen Importe Quiz ↔ Heroes                                                                                                                                                                                                                                                                                   |
| AK-36 | CI + manuell             | CI: Compose mit `HEROES_DEMO=true`, Demo-Link spielbar; manuell auf dem Mac nach Runbook, Protokoll `reviews/abnahme-lokal.md`                                                                                                                                                                                                                                                                |
| AK-37 | E2E + manuell            | `e2e/heroes-a11y.spec.ts`: Tastatur-Durchlauf, Fokus auf neuer Aufgabe, `colorScheme`, `reducedMotion`, axe; manuell Bildschirmleser                                                                                                                                                                                                                                                          |
| AK-38 | E2E                      | `e2e/heroes-anspielen-spiel-acceptance.spec.ts`: „Frage N · Mission M von 3“ über jeder Aufgabe, keine Gesamtzahl                                                                                                                                                                                                                                                                             |
| AK-39 | Integration + E2E        | `src/server/heroes/saved-games.int.test.ts`: Speichern, Überschreiben, Fortsetzen, einheitliche 404, Ablauf, Löschen beim Abschluss und im Löschlauf, nur vier Spalten; `e2e/heroes-spielcode-acceptance.spec.ts`, `e2e/heroes-anspielen-stand-acceptance.spec.ts`, `e2e/heroes-resume.spec.ts`: Spielcode, direktes Fortsetzen ohne Erstspiel-Frage, kein Speichern nach gebuchtem Abschluss |
| AK-40 | E2E                      | `e2e/heroes-anspielen-stand-acceptance.spec.ts`: „Fertig“ zeigt Dank mit Fokus, sendet nichts                                                                                                                                                                                                                                                                                                 |

## Constitution-Check

| Artikel                          | Bewertung | Anmerkung                                                                                                                                                                                                                                                                                              |
| -------------------------------- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| I Spec zuerst                    | ✅        | Spec geklärt und freigegeben; Plan vor jedem Code                                                                                                                                                                                                                                                      |
| II Tests beweisen die Spec       | ✅        | jedes AK mit Testart und Ort; Regelwerk über zehn Referenzprofile in allen Rotationen; manuell nur Testspiele, Druck, Bildschirmleser, lokaler Start                                                                                                                                                   |
| III Kleine Schritte              | ✅        | 10 Schritte, je ein PR; Schritte 1 und 7 bei Bedarf geteilt                                                                                                                                                                                                                                            |
| IV Fragen statt raten            | ✅        | Startwerte (Frage 3) und Vorschläge zu Fragen 2, 6 und 11 sind als solche markiert; Fragen 7–10 betreffen den Einsatz mit echten Daten, nicht die lokale Abnahme                                                                                                                                       |
| V Keine zerstörerischen Aktionen | ✅        | Löschen nur mit Bestätigungsseite (AK-31) oder nach Frist (AK-34); Archivieren nur nach ausdrücklicher Bestätigung; Migration ändert keine Quiz-Tabellen                                                                                                                                               |
| VI Secrets nie ins Repo          | ✅        | Team-Konten und Werte nur in `.env`; Berichts-Token nur als Hash; Kundenname nur in der DB; Demo-Code ist fiktiv und gilt nur für Testdaten                                                                                                                                                            |
| VII Sicher als Standard          | ✅        | Zod strikt an jeder Grenze, Server rechnet nach, Rolle bleibt auf dem Server, eigene Team-Liste, HTML aus Strings verboten, Rate-Limit, `checkOrigin`                                                                                                                                                  |
| VIII Datenschutz & EU            | ⚠️        | keine Einzelspiele, keine Spielzeiten, Kontakte getrennt mit Frist; einzige Ausnahme: Spielstand auf Wunsch ohne Gruppe oder Person, höchstens 7 Tage (AK-39, ADR 0010). Rechtsgrundlage, Betriebsrat und `docs/dsgvo.md` sind vor echten Daten zu klären (Fragen 7, 8); bis dahin nur Testdaten lokal |
| IX Mensch im Loop                | ✅        | Inhalte erst nach Veröffentlichung durch das Beratungsteam, Bericht erst nach Freigabe; KI-erstellter Demo-Inhalt wird vom Inhaber geprüft; keine KI-Aufrufe in der App                                                                                                                                |
| X Reproduzierbar                 | ✅        | `pnpm dev:up` mit Demo-Daten, Migrationen im Repo, Runbook für die lokale Abnahme                                                                                                                                                                                                                      |
| XI Einfach vor vollständig       | ✅        | keine neue Abhängigkeit, Browser-Skript im Inhaltsformular nur für Hinweise, kein Selbstbedienungslink, keine Sitzungen                                                                                                                                                                                |
| XII Offen dokumentieren          | ✅        | ADR 0005–0008, Runbook; Content-Notiz „Rollen statt Ränge“ und „Zustandsloses Spiel ohne Einzeldaten“                                                                                                                                                                                                  |
| XIII Wiederverwendbar            | ✅        | Rollen und Regelwerk im Code, alles Kundenspezifische im Inhaltsstand; `domain/heroes` ohne Kundenbezug                                                                                                                                                                                                |
| XIV Messen statt schätzen        | ✅        | Zeiten führt der Inhaber in `zeiten.md`; Spieldauer wird in Testspielen gemessen                                                                                                                                                                                                                       |
| XV Kein unnötiger Code           | ✅        | Importgrenzen per Lint, Knip; kein gemeinsamer Code mit dem Quiz auf Vorrat                                                                                                                                                                                                                            |
| XVI Fehler sind sichtbar         | ✅        | Ablehnungen und Löschläufe protokolliert (ohne Inhalte); Start bricht bei fehlender Einstellung ab; Fehler im Löschlauf protokolliert                                                                                                                                                                  |

## Risiken

- **Spielstand und Erstspiele (AK-39, AK-24):** Ein Spielcode bleibt bis zum Abschluss oder 7 Tage gültig. Fortsetzungen zählen als Wiederholung. Dadurch fehlen unterbrochene Erstspiele nach dem Fortsetzen im Gruppenbericht. Im Fehlerzustand nach einem möglicherweise gebuchten Abschluss und in der Rückmeldung zur letzten Frage gibt es kein „Stand speichern“; der Server lehnt Speichern im Endzustand mit 409 ab. Wer während einer Rückmeldung speichert, setzt an der nächsten offenen Frage fort, damit eine bewertete Antwort nicht nachträglich geändert werden kann (Entscheidung Opus 2026-12-19 nach Review PR-12, vom Inhaber freigegebener Entscheidungsrahmen).
- **Gespeicherte Spielstände (AK-33, ADR 0010):** Wer einen Spielcode kennt, kann den Stand fortsetzen oder mit `save` überschreiben; 50 Bit Zufall und die Begrenzung je IP machen Raten praktisch aussichtslos. Ein Spielcode, dessen Stand gelöscht oder abgelaufen ist, wird vom Client verworfen; beim nächsten Speichern entsteht ein neuer.
- **Spieldauer:** Mindestens 32 Aufgaben sind durch die Spec vorgegeben (alle Dimensionen je Rolle, Gegenprobe je Rolle). Die Höchstdauer liegt bei etwa 24–29 Minuten. Die Testspiele prüfen Dauer und Spielfluss ohne feste Zeitgrenze.
- **Schwellen ohne Daten:** Die Startwerte sind nur rechnerisch begründet. Ohne Validation-Bestätigung ist das Band für Rising Hero schmal (5–6 von 9 Stufenpunkten). Die Testspiele (AK-11) sind die erste Prüfung.
- **Kleine Gruppen:** Mit vier Stufen je Zeile sind bei 10–25 Erstspielen viele Felder unterdrückt, und der Bericht ist dünn. Falls nötig, lässt sich die Darstellung auf zwei Bänder zusammenfassen. Das wäre eine Wertänderung im Bericht, keine Spec-Änderung.
- **Selbstauskunft und Wiederholung:** Wiederholt gesendete Abschlüsse mit „erstes Spiel“ zählen. Gegenmittel sind Rate-Limit, Meldeschwelle und Hinweis im Bericht. Ganz ausschließen lässt sich das ohne Wiedererkennung nicht (Spec).
- **Demo-Schalter:** `HEROES_DEMO=true` außerhalb der lokalen Umgebung würde einen bekannten Spiel-Code anlegen. Der Schalter steht nur in Compose und E2E, das Runbook für einen späteren Betrieb muss ihn ausschließen.
- **Inhaltsaufwand:** Der Demo-Inhalt braucht mindestens 48 Aufgaben mit Bewertung und Rückmeldung. Er wird mit KI entworfen und vom Inhaber geprüft (IX). Das ist der größte Aufwand in Schritt 1.
- **Geteilte Plattform-Dateien:** Änderungen an Auth, Guard, Middleware, Log und Start berühren das Quiz. Gegenmittel sind die bestehenden Tests und eine eigene Lint-Grenze (AK-35).
- **Lokaler Login:** Die Redaktion lässt sich manuell nur mit eingerichtetem Google-Client prüfen (Spec 01, T-18). E2E nutzt direkt angelegte Sitzungen.

---

Bitte um Freigabe des Plans und der ADRs 0005–0008 (Gate ⛔ Plan freigegeben).
