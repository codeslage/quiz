# ADR 0009 – Lokaler Passwort-Login

> Status: **Angenommen** am 2026-12-19 mit der Freigabe der Änderung · Stand: 2026-12-19
> Bezug: [Change](../../changes/2026-12-19-lokaler-passwort-login.md), ergänzt ADR 0002 und ADR 0005, Constitution VI, VII, XI, XVI

## Kontext

Für die lokale Abnahme brauchen der Quiz-Admin und das Beratungsteam Zugang ohne eigenen Google-OAuth-Client. Im PoC und auf Servern bleibt Google mit 2FA der einzige Weg.

## Optionen

|                           | Nur Google  | Lokales Passwort über Better Auth  | Eigene Anmeldung für die Demo |
| ------------------------- | ----------- | ---------------------------------- | ----------------------------- |
| Ohne OAuth-Client nutzbar | nein        | ja                                 | ja                            |
| Sitzungen und Prüfung     | wie bisher  | wie bisher                         | zusätzlicher Code             |
| 2FA                       | über Google | beim lokalen Passwort entfällt sie | entfällt                      |

## Entscheidung

Better Auth erhält für die lokale Abnahme einen optionalen Passwort-Zugang. Fehlt `LOCAL_LOGIN_PASSWORD` oder ist es leer, bleiben Formular und Anmeldung per Passwort ausgeschaltet. Ein gesetztes Passwort braucht mindestens zwölf Zeichen. Der Start bricht ab, wenn der Host von `BETTER_AUTH_URL` weder `localhost` noch `127.0.0.1` ist. Compose bindet den Port nur an die lokale Adresse.

Beim Start nach den Migrationen richtet die App für jede Adresse aus `ADMIN_EMAILS` und `HEROES_TEAM_EMAILS` ein bestätigtes Konto ein. Bestehende Konten behalten ihre Google-Verknüpfung. Better Auth erzeugt für jedes Konto einen eigenen Hash des gemeinsamen Passworts. Die Registrierung per Passwort ist gesperrt. Vor dem Anlegen einer Passwort-Sitzung prüft die App die Adresse erneut gegen beide Listen. Über den Zugang zum jeweiligen Bereich entscheidet weiterhin dessen eigene Liste bei jeder Anfrage.

## Folgen

- Wer das lokale Passwort und eine erlaubte Adresse kennt, kann sich ohne zweiten Faktor anmelden. Die Ausnahme zu Artikel VII gilt nur für die lokale Abnahme. Das Passwort mit `openssl rand -base64 18` erzeugen und ausschließlich in der lokalen `.env` hinterlegen. Keine Weiterleitung des lokalen Ports ins Netz einrichten.
- Ohne IP-Erfassung greift die Begrenzung von Better Auth nicht. Daher zählt die App alle Passwort-Anmeldungen beider Bereiche gemeinsam im Speicher. Pro Prozess sind zehn Versuche in einem festen Fenster von 15 Minuten ab dem ersten Versuch erlaubt. Danach liefert die App bis zum Ende des Fensters HTTP 429, auch bei richtigen Angaben. Die Google-Anmeldung bleibt verfügbar.
- Falsches Passwort und unbekannte Adresse ergeben dieselbe Meldung. Das Protokoll enthält bei Ablehnung weder Adresse noch Passwort.
- Zum Abschalten die Einstellung leeren und neu starten. Die Hashes in `auth_account` bleiben erhalten und ermöglichen dann keine neue Anmeldung. Bestehende Sitzungen laufen weiter, deshalb vor dem Abschalten abmelden.
- Die regulären E2E-Tests behalten den bisherigen Weg mit direkt angelegten Sitzungen. Ein eigener Compose-Lauf prüft beide Formulare mit Testpasswort, damit vorbereitete Konten keine Testdaten anderer Läufe verändern.
