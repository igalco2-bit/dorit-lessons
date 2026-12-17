// Worker entry: /api/* goes to the API handlers, everything else is a static file from public/.
import * as data from '../functions/api/data.js';
import * as doc from '../functions/api/doc/[col]/[id].js';
import * as backup from '../functions/api/backup.js';

export default {
  async fetch(request, env, ctx) {
    const p = new URL(request.url).pathname;
    if (p === '/api/data') return data.onRequest({ request, env, ctx });
    if (p === '/api/backup') return backup.onRequest({ request, env, ctx });
    const m = p.match(/^\/api\/doc\/([^/]+)\/([^/]+)$/);
    if (m) return doc.onRequest({ request, env, ctx, params: { col: m[1], id: decodeURIComponent(m[2]) } });
    if (p.startsWith('/api/')) return new Response('{"error":"not found"}', { status: 404, headers: { 'content-type': 'application/json' } });
    return env.ASSETS.fetch(request);
  },
};
