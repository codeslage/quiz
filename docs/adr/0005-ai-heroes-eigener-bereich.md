# ADR 0005 – AI Heroes als eigener Bereich in der Quiz-App

> Status: **Angenommen** am 2026-12-18 mit der Planfreigabe · Stand: 2026-12-18
> Bezug: `specs/02-ai-heroes/spec.md` (AK-26, AK-35, AK-36, Frage 1, Abgrenzung zu Spec 01), `specs/02-ai-heroes/plan.md`; ADR 0001–0004; Constitution XI, XIII, XV

## Kontext

AI Heroes braucht Spielseiten, eine Redaktion, Gruppen, Berichte und Kontaktanfragen. Das Repo enthält bereits eine Astro-App mit Postgres, Drizzle, Zod, strukturiertem Logging, Rate-Limit, Better Auth mit Google und Compose (Spec 01, PR-1 bis PR-6 auf `main`). Spec 01 und die KI-Kompetenz-Quest dürfen nicht leiden (AK-35). Das fachliche Modell unterscheidet sich jedoch grundlegend: Quiz speichert Einzeldurchgänge mit Antworten (`runs`) und rechnet Punkte und Ränge. AI Heroes darf beides nicht (AK-2, AK-33). Das Beratungsteam besteht aus zwei Google-Konten. Nur eines davon ist Quiz-Admin.

## Optionen

|                              | Eigener Bereich in derselben App                      | Quiz-Modell verallgemeinern                                   | Eigene App bzw. eigenes Repo             |
| ---------------------------- | ----------------------------------------------------- | ------------------------------------------------------------- | ---------------------------------------- |
| Risiko für die Quest (AK-35) | gering: nur geteilte Infrastruktur, eigene Tabellen   | hoch: Schema, Scoring und `runs` ändern sich                  | keines                                   |
| Datenschutz (AK-33)          | eigene Tabellen ohne Einzelspiele                     | `runs` mit Antworten müsste für einen Teil entfallen          | eigene Tabellen                          |
| Wiederverwendung             | Login, Logging, Config, Rate-Limit, DOM-Baukasten, CI | auch Content und Editor, die es aber noch nicht gibt (T-20ff) | nur durch Kopieren oder ein Paket        |
| Aufwand (XI)                 | gering                                                | hoch, mit Rückwirkung auf Spec 01                             | doppelter Betrieb, Compose, CI und Login |

## Entscheidung

AI Heroes wird **ein eigener Bereich in der bestehenden App**:

- Module unter `src/domain/heroes/`, `src/server/heroes/`, `src/client/heroes/`, Seiten unter `src/pages/heroes/` und `src/pages/api/heroes/`, Tabellen mit Präfix `hero_`.
- Quiz und AI Heroes importieren sich gegenseitig nicht. Eine Regel in `eslint.project.js` prüft das. Gemeinsam genutzt wird nur die Plattform (`db/client`, `db/migrate`, `server/log`, `server/config`, `server/runtime`, `server/auth`, `server/rate-limit`, `server/client-ip`, `client/dom`, Layout, Stile).
- Das Beratungsteam meldet sich über dasselbe Better Auth an. Seine Konten stehen in einer **eigenen Liste `HEROES_TEAM_EMAILS`**. `/heroes/admin/**` und `/api/heroes/admin/**` prüfen nur diese Liste, `/admin/**` weiter nur `ADMIN_EMAILS`. Ein Konto wird angelegt, wenn es in einer der beiden Listen steht.

## Folgen

- Geänderte geteilte Dateien: `admin-guard.ts` (zweiter Bereich), `middleware.ts`, `auth.ts` (Anlegen bei Treffer in einer der beiden Listen), `config.ts` (neue Variablen), `log.ts` (Schwärzen von Spiel-Codes und Berichts-Tokens unter `/heroes/`), `start.ts` (Demo-Daten), `compose.yaml`, `.env.example`, `eslint.project.js`. Für jede Datei gibt es Tests aus Spec 01. Sie bleiben unverändert und grün (AK-35).
- Ein Quiz-Admin ohne Eintrag in `HEROES_TEAM_EMAILS` hat keinen Zugang zu AI Heroes. Umgekehrt hat das Beratungsteam keinen Zugang zum Quiz-Admin.
- Muster aus ADR 0003 (Inhalt als geprüfter JSON-Schnappschuss, unveränderliche Versionen) und ADR 0004 (Zähler im Speicher, Löschlauf im Prozess) gelten für AI Heroes entsprechend, ohne Code zu teilen.
- Wird AI Heroes später eigenständig betrieben, lässt sich der Bereich herauslösen, weil die Importgrenze maschinell geprüft ist.
