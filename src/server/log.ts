// Strukturierte Logs auf die Standardausgabe (Constitution XVI). Spiel- und Auswertungslinks sind Geheimnisse:
// Gruppen-Codes und Auswertungs-Tokens werden in jeder Zeile geschwärzt (Plan 01, Endpunkte). Geschwärzt wird
// vor dem Serialisieren, damit die Zeile gültiges JSON bleibt.
type Level = 'info' | 'warn' | 'error';
type Fields = Record<string, string | number | boolean | undefined>;

const GROUP_CODE = /(\/q\/[^/\s?#"]+\/g\/)[^/\s?#"]+/g;
const REPORT_TOKEN = /(\/r\/)[^/\s?#"]+/g;

const redact = (text: string) => text.replace(GROUP_CODE, '$1[code]').replace(REPORT_TOKEN, '$1[token]');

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
