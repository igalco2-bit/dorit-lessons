// PUT (replace), PATCH (shallow merge, must exist), DELETE one document.
import { json, guard, readBody, ensureDailyBackup, COLS, ID_RE } from '../../../_lib.js';

export async function onRequest({ request, env, params }) {
  const denied = await guard(request, env);
  if (denied) return denied;
  const { col, id } = params;
  if (!COLS.includes(col) || !ID_RE.test(id || '')) return json({ error: 'bad path' }, 400);
  const kv = env.DATA, key = `d:${col}:${id}`, m = request.method;

  if (m === 'PUT' || m === 'PATCH') {
    const body = await readBody(request);
    if (!body) return json({ error: 'bad body' }, 400);
    let doc = body;
    if (m === 'PATCH') {
      const cur = await kv.get(key, 'json');
      if (!cur) return json({ error: 'not found' }, 404);
      doc = { ...cur, ...body };
      if (JSON.stringify(doc).length > 20000) return json({ error: 'too large' }, 400);
    }
    await ensureDailyBackup(kv);
    await kv.put(key, JSON.stringify(doc));
    return json({ ok: true, doc });
  }
  if (m === 'DELETE') {
    await ensureDailyBackup(kv);
    await kv.delete(key);
    return json({ ok: true });
  }
  return json({ error: 'method not allowed' }, 405);
}
