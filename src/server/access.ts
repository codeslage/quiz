import { guardFor } from './admin-guard.ts';
import { getAdmin, type Auth } from './auth.ts';

// Zugang zu den geschützten Bereichen (AK-13, AK-26, ADR 0005): Jeder Bereich prüft nur seine eigene Liste, die
// Quiz-Admin-Oberfläche ADMIN_EMAILS, die Redaktion von AI Heroes HEROES_TEAM_EMAILS. Ohne erlaubte Sitzung leiten
// Seiten zur Anmeldung des Bereichs um, API-Wege antworten mit 401. Auth und Listen werden erst für einen geschützten
// Weg geladen, damit offene Seiten ohne Login-Einstellungen auskommen.
type Area = 'admin' | 'heroes';

interface AccessContext {
  auth: Auth;
  emails: Record<Area, string[]>;
}

export type Access =
  | { kind: 'open' }
  | { kind: 'allowed'; area: Area; account: { email: string; name: string } }
  | { kind: 'denied'; area: Area; status: 401 }
  | { kind: 'denied'; area: Area; status: 302; location: string };

const LOGIN: Record<Area, string> = { admin: '/admin/login', heroes: '/heroes/admin/login' };

export async function checkAccess(pathname: string, headers: Headers, load: () => AccessContext): Promise<Access> {
  const area = guardFor(pathname);
  if (area === 'open') return { kind: 'open' };
  const { auth, emails } = load();
  const account = await getAdmin(auth, headers, emails[area]);
  if (account) return { kind: 'allowed', area, account: { email: account.email, name: account.name } };
  if (pathname.startsWith('/api/')) return { kind: 'denied', area, status: 401 };
  return { kind: 'denied', area, status: 302, location: LOGIN[area] };
}
