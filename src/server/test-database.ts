// Integrationstests laufen nie gegen die Arbeitsdatenbank: Aus DATABASE_URL wird dieselbe Adresse mit der
// Datenbank „<name>_test“ (Review PR-2). Die Test-Datenbank legt src/server/test-setup.ts bei Bedarf an.
export function testDatabaseUrl(databaseUrl: string): string {
  const url = new URL(databaseUrl);
  const name = url.pathname.slice(1);
  if (!/^[a-z0-9_]+$/.test(name)) throw new Error('DATABASE_URL: Datenbankname nur aus a-z, 0-9 und _');
  url.pathname = `/${name}_test`;
  return url.toString();
}
