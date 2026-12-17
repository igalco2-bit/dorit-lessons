// GET /api/data: every collection as {col: {id: doc}}.
import { json, guard, allData } from '../_lib.js';

export async function onRequest({ request, env }) {
  const denied = await guard(request, env);
  if (denied) return denied;
  if (request.method !== 'GET') return json({ error: 'method not allowed' }, 405);
  return json(await allData(env.DATA));
}
