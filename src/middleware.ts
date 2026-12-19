import { defineMiddleware } from 'astro:middleware';
import { checkAccess } from './server/access.ts';
import { log } from './server/log.ts';
import { getAccessContext } from './server/runtime.ts';

// Schützt die Quiz-Admin-Oberfläche (AK-13) und die Redaktion von AI Heroes (AK-26, ADR 0005) samt ihren Aktionen.
// Das angemeldete Konto steht danach in Astro.locals.admin bzw. Astro.locals.heroesTeam.
export const onRequest = defineMiddleware(async (context, next) => {
  const access = await checkAccess(context.url.pathname, context.request.headers, getAccessContext);
  if (access.kind === 'open') return next();
  if (access.kind === 'allowed') {
    if (access.area === 'admin') context.locals.admin = access.account;
    else context.locals.heroesTeam = access.account;
    return next();
  }
  log.info('admin access rejected', { status: access.status, area: access.area });
  if (access.status === 401) return Response.json({ error: 'Anmeldung erforderlich.' }, { status: 401 });
  return context.redirect(access.location, 302);
});
