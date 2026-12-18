// Welche Wege nur mit Anmeldung erreichbar sind: die Quiz-Admin-Oberfläche (AK-13) und die Redaktion von AI Heroes
// für das Beratungsteam (AK-26, ADR 0005). Die Anmeldeseiten selbst sind offen.
export type GuardDecision = 'open' | 'admin' | 'heroes';

const within = (pathname: string, prefix: string) => pathname === prefix || pathname.startsWith(`${prefix}/`);

export function guardFor(pathname: string): GuardDecision {
  if (pathname === '/admin/login' || pathname === '/admin/login/') return 'open';
  if (pathname === '/heroes/admin/login' || pathname === '/heroes/admin/login/') return 'open';
  if (within(pathname, '/admin') || within(pathname, '/api/admin')) return 'admin';
  if (within(pathname, '/heroes/admin') || within(pathname, '/api/heroes/admin')) return 'heroes';
  return 'open';
}
