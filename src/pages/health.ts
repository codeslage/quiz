import type { APIRoute } from 'astro';
import { checkHealth } from '../server/health.ts';
import { getDb } from '../server/runtime.ts';

export const GET: APIRoute = async () => {
  const result = await checkHealth(getDb());
  return Response.json(result.body, { status: result.status });
};
