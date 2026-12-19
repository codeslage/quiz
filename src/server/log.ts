// Strukturierte Logs auf die Standardausgabe (Constitution XVI). Spiel- und Auswertungslinks sind Geheimnisse:
// Gruppen-Codes und Auswertungs-Tokens werden in jeder Zeile geschwärzt (Plan 01 und 02, Endpunkte), bei AI Heroes
// `/heroes/<code>` und `/heroes/r/<token>` (das Token fängt REPORT_TOKEN). Redaktion (`/heroes/admin`) und API
// (`/api/heroes/…`) tragen keine Geheimnisse im Weg und bleiben lesbar. Geschwärzt wird vor dem Serialisieren, damit
// die Zeile gültiges JSON bleibt.
type Level = 'info' | 'warn' | 'error';
type Fields = Record<string, string | number | boolean | undefined>;

// Drizzle verpackt Datenbankfehler. Nur Postgres-Code oder Fehlerklasse übernehmen, nie Abfrage oder Parameter.
export function errorKind(error: unknown): string {
  const cause = error instanceof Error && error.cause instanceof Error ? error.cause : error;
  if (!(cause instanceof Error)) return 'unknown';
  if ('code' in cause && typeof cause.code === 'string' && /^[A-Z0-9]{5}$/.test(cause.code)) return cause.code;
  return /^[A-Za-z]+$/.test(cause.name) ? cause.name : 'unknown';
}

const GROUP_CODE = /(\/q\/[^/\s?#"]+\/g\/)[^/\s?#"]+/g;
const REPORT_TOKEN = /(\/r\/)[^/\s?#"]+/g;
const HERO_CODE = /(?<!\/api)(\/heroes\/)(?!(?:r|admin)(?:[/\s?#"]|$))[^/\s?#"]+/g;

const redact = (text: string) =>
  text.replace(GROUP_CODE, '$1[code]').replace(HERO_CODE, '$1[code]').replace(REPORT_TOKEN, '$1[token]');

export function formatLogLine(level: Level, msg: string, fields: Fields = {}): string {
  const safeFields = Object.fromEntries(
    Object.entries(fields).map(([key, value]) => [key, typeof value === 'string' ? redact(value) : value]),
  );
  return JSON.stringify({ level, msg: redact(msg), ...safeFields });
}

export const log = {
  info: (msg: string, fields?: Fields) => console.log(formatLogLine('info', msg, fields)),
  error: (msg: string, fields?: Fields) => console.error(formatLogLine('error', msg, fields)),
};
