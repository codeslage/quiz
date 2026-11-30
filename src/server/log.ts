// Strukturierte Logs auf die Standardausgabe (Constitution XVI). Spiel- und Auswertungslinks sind Geheimnisse:
// Gruppen-Codes und Auswertungs-Tokens werden in jeder Zeile geschwärzt (Plan 01, Endpunkte).
type Level = 'info' | 'warn' | 'error';
type Fields = Record<string, string | number | boolean | undefined>;

const GROUP_CODE = /(\/q\/[^/\s?#"]+\/g\/)[^/\s?#"]+/g;
const REPORT_TOKEN = /(\/r\/)[^/\s?#"]+/g;

export function formatLogLine(level: Level, msg: string, fields: Fields = {}): string {
  return JSON.stringify({ level, msg, ...fields })
    .replace(GROUP_CODE, '$1[code]')
    .replace(REPORT_TOKEN, '$1[token]');
}

export const log = {
  info: (msg: string, fields?: Fields) => console.log(formatLogLine('info', msg, fields)),
  warn: (msg: string, fields?: Fields) => console.log(formatLogLine('warn', msg, fields)),
  error: (msg: string, fields?: Fields) => console.error(formatLogLine('error', msg, fields)),
};
