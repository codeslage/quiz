// Welche Wege nur mit Admin-Anmeldung erreichbar sind (AK-13). Die Anmeldeseite selbst ist offen.
export type GuardDecision = 'open' | 'admin';

export function guardFor(pathname: string): GuardDecision {
  if (pathname === '/admin/login' || pathname === '/admin/login/') return 'open';
  if (pathname === '/admin' || pathname.startsWith('/admin/')) return 'admin';
  if (pathname === '/api/admin' || pathname.startsWith('/api/admin/')) return 'admin';
  return 'open';
}
