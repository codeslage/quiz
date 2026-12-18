# AI Heroes – Demo-Inhalt (Seed)

Demo-Inhalt für AI Heroes (Spec `specs/02-ai-heroes`, Task T-04) mit einem frei erfundenen Kunden, der **Kieselbach Gartenmöbel GmbH**. Ähnlichkeiten mit echten Unternehmen sind zufällig. Der Inhalt enthält keine personenbezogenen Daten.

## Herkunft

- **KI-Entwurf:** Texte, Fälle, Optionen, Stufenvorschläge und Rückmeldungen hat Claude Opus 5.5 entworfen.
- **Freigegeben** vom Inhaber am 2026-12-18 (T-05, Artikel IX): Bewertung der Kompetenz-Optionen (Stufe 0–3), Hinweistext und erfundener Firmenname (geprüft: kein reales Unternehmen dieses Namens) unverändert übernommen.

## Aufbau

Format `HeroContent` (`src/domain/heroes/content.ts`), ohne `ruleset`; das Regelwerk wird beim Veröffentlichen kopiert.

| Teil       | Inhalt                                                                                                                                                        |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `story`    | Titel, Einleitung und Hinweis (Orientierung, keine Beurteilung; anonym; freiwillig)                                                                           |
| `missions` | `saisonstart` (Discovery), `hochbetrieb` (Exploration), `bewaehrungsprobe` (Validation)                                                                       |
| `contexts` | Kundenanfrage, Monatsabschluss, Saisonkatalog, Lieferverzug, Einarbeitung, Teamrunde                                                                          |
| `tasks`    | 48 Aufgaben, je Rolle sechs: `<rolle>-interest`, `<rolle>-experience`, `<rolle>-comp-1` (Discovery), `-comp-2` (Gegenprobe), `-comp-3` (Vertiefung), `-val-1` |
| `roles`    | `nextStep` und `offer` für alle acht Rollen                                                                                                                   |

- Interesse und Erfahrung fragen je Rolle nach derselben Tätigkeit (Interesse 3 „Sehr gern“ … 0 „Eher nicht“, Erfahrung 3 „Regelmäßig“ … 0 „Noch nie“).
- Kompetenzfälle haben vier Optionen mit den Stufen 3, 2, 1 und 0 in wechselnder Reihenfolge. Die Gegenprobe (`-comp-2`) liegt in einem anderen Kontext als `-comp-1`.
- Redaktionsregel: Fall höchstens 80 Wörter, Option höchstens 20, Rückmeldung (`better` und `reason` zusammen) höchstens 40. `src/domain/heroes/content.test.ts` prüft das und `HeroPublishable`.
