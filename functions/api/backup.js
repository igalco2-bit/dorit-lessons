// GET /api/backup: the current data as a downloadable JSON file.
import { guard, allData } from '../_lib.js';

export async function onRequest({ request, env }) {
  const denied = await guard(request, env);
  if (denied) return denied;
  const date = new Date().toISOString().slice(0, 10);
  return new Response(JSON.stringify({ date, data: await allData(env.DATA) }, null, 1), {
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'content-disposition': `attachment; filename="lessons-backup-${date}.json"` },
  });
}
