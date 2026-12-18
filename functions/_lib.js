// Shared helpers for the lessons API. Storage: Cloudflare KV, binding DATA.
// Keys: d:<collection>:<id> = one JSON document; bk:<YYYY-MM-DD> = daily backup; fail:<ip> = failed logins.
export const COLS = ['students', 'slots', 'lessons', 'off', 'prepay', 'settings', 'extra'];
export const ID_RE = /^[\w-]{1,64}$/;
const MAX_DOC = 20000;
const KEEP_BACKUPS = 30;
const MAX_FAILS = 10;

export const json = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

const same = (a, b) => {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  let d = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) d |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return d === 0;
};

// Every route needs the access code (secret ACCESS_CODE). Fails closed if it is not set.
export async function guard(request, env) {
  if (!env.DATA) return json({ error: 'storage not configured' }, 500);
  if (!env.ACCESS_CODE) return json({ error: 'access code not configured' }, 500);
  const ip = request.headers.get('cf-connecting-ip') || 'local';
  const fk = 'fail:' + ip;
  const fails = Number(await env.DATA.get(fk)) || 0;
  if (fails >= MAX_FAILS) return json({ error: 'too many attempts' }, 429);
  if (!same(request.headers.get('x-code') || '', String(env.ACCESS_CODE))) {
    await env.DATA.put(fk, String(fails + 1), { expirationTtl: 900 });
    return json({ error: 'unauthorized' }, 401);
  }
  return null;
}

export async function readBody(request) {
  try {
    const text = await request.text();
    if (text.length > MAX_DOC) return null;
    const b = JSON.parse(text);
    return b && typeof b === 'object' && !Array.isArray(b) ? b : null;
  } catch { return null; }
}

export async function listAll(kv, prefix) {
  const names = [];
  let cursor;
  do {
    const page = await kv.list(cursor ? { prefix, cursor } : { prefix });
    for (const k of page.keys) names.push(k.name);
    cursor = page.list_complete ? undefined : page.cursor;
  } while (cursor);
  return names;
}

export async function allData(kv) {
  const out = Object.fromEntries(COLS.map(c => [c, {}]));
  const names = await listAll(kv, 'd:');
  const vals = await Promise.all(names.map(n => kv.get(n, 'json')));
  names.forEach((n, i) => {
    const [, c, id] = n.split(':');
    if (out[c] && vals[i]) out[c][id] = vals[i];
  });
  return out;
}

// One snapshot per day (UTC date), before the first write of the day; keep the newest 30.
export async function ensureDailyBackup(kv, now = new Date()) {
  const date = now.toISOString().slice(0, 10);
  if (await kv.get('bk:' + date)) return false;
  await kv.put('bk:' + date, JSON.stringify({ date, createdAt: now.toISOString(), data: await allData(kv) }));
  const keys = (await listAll(kv, 'bk:')).sort().reverse();
  await Promise.all(keys.slice(KEEP_BACKUPS).map(k => kv.delete(k)));
  return true;
}
