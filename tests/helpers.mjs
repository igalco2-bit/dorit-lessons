// In-memory KV and an in-process router that calls the Pages Functions directly.
import * as data from '../functions/api/data.js';
import * as doc from '../functions/api/doc/[col]/[id].js';
import * as backup from '../functions/api/backup.js';

export function memKV() {
  const m = new Map();
  return {
    m,
    async get(k, t) { const v = m.get(k); return v == null ? null : t === 'json' ? JSON.parse(v) : v; },
    async put(k, v) { m.set(k, String(v)); },
    async delete(k) { m.delete(k); },
    async list({ prefix = '' } = {}) { return { keys: [...m.keys()].filter(k => k.startsWith(prefix)).map(name => ({ name })), list_complete: true }; },
  };
}

export function router(env) {
  return async (url, init = {}) => {
    const u = new URL(url, 'https://app.test');
    const request = new Request(u, { method: init.method || 'GET', headers: init.headers, body: init.body });
    const p = u.pathname;
    let mod, params = {};
    if (p === '/api/data') mod = data;
    else if (p === '/api/backup') mod = backup;
    else { const mm = p.match(/^\/api\/doc\/([^/]+)\/([^/]+)$/); if (mm) { mod = doc; params = { col: mm[1], id: mm[2] }; } }
    if (!mod) return new Response('not found', { status: 404 });
    return mod.onRequest({ request, env, params });
  };
}
