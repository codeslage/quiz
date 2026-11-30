import { defineMiddleware } from 'astro:middleware';
import { guardFor } from './server/admin-guard.ts';
import { getAdmin } from './server/auth.ts';
import { log } from './server/log.ts';
import { getAuth, getAuthConfig } from './server/runtime.ts';

// Schützt die Admin-Oberfläche und ihre Aktionen (AK-13): ohne erlaubte Sitzung leiten Seiten zur Anmeldung um,
// API-Wege antworten mit 401. Das angemeldete Konto steht danach in Astro.locals.admin.
export const onRequest = defineMiddleware(async (context, next) => {
  if (guardFor(context.url.pathname) === 'open') return next();
  const admin = await getAdmin(getAuth(), context.request.headers, getAuthConfig().adminEmails);
  if (admin) {
    context.locals.admin = { email: admin.email, name: admin.name };
    return next();
  }
  log.info('admin access rejected', { status: 401 });
  if (context.url.pathname.startsWith('/api/')) {
    return Response.json({ error: 'Anmeldung erforderlich.' }, { status: 401 });
  }
  return context.redirect('/admin/login', 302);
});
