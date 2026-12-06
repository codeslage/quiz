import type { APIRoute } from 'astro';
import { getAuth } from '../../../server/runtime.ts';

// Endpunkte von Better Auth (Anmelden mit Google, Rückruf, Abmelden, Sitzung), ADR 0002.
export const ALL: APIRoute = ({ request }) => getAuth().handler(request);
