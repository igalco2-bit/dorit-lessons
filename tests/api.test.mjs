import { test } from 'node:test';
import assert from 'node:assert/strict';
import { memKV, router } from './helpers.mjs';

const H = c => ({ 'x-code': c, 'content-type': 'application/json' });

test('rejects missing or wrong code, then locks out after 10 tries', async () => {
  const env = { DATA: memKV(), ACCESS_CODE: '4321' };
  const f = router(env);
  assert.equal((await f('/api/data')).status, 401);
  for (let i = 0; i < 9; i++) await f('/api/data', { headers: H('0000') });
  assert.equal((await f('/api/data', { headers: H('4321') })).status, 429);
});

test('fails closed without ACCESS_CODE', async () => {
  const f = router({ DATA: memKV() });
  assert.equal((await f('/api/data', { headers: H('') })).status, 500);
});

test('put, patch, list, delete and daily backup', async () => {
  const env = { DATA: memKV(), ACCESS_CODE: '4321' };
  const f = router(env);
  let r = await f('/api/doc/students/s1', { method: 'PUT', headers: H('4321'), body: JSON.stringify({ name: 'נועה', rate: 150 }) });
  assert.equal(r.status, 200);
  r = await f('/api/doc/students/s1', { method: 'PATCH', headers: H('4321'), body: JSON.stringify({ credit: 300 }) });
  assert.deepEqual((await r.json()).doc, { name: 'נועה', rate: 150, credit: 300 });
  assert.equal((await f('/api/doc/students/nope', { method: 'PATCH', headers: H('4321'), body: '{}' })).status, 404);
  assert.equal((await f('/api/doc/evil/x', { method: 'PUT', headers: H('4321'), body: '{}' })).status, 400);
  assert.equal((await f('/api/doc/students/a:b', { method: 'PUT', headers: H('4321'), body: '{}' })).status, 400);
  assert.equal((await f('/api/doc/students/s2', { method: 'PUT', headers: H('4321'), body: '[1]' })).status, 400);
  const all = await (await f('/api/data', { headers: H('4321') })).json();
  assert.equal(all.students.s1.credit, 300);
  assert.deepEqual(Object.keys(all).sort(), ['extra', 'lessons', 'off', 'prepay', 'settings', 'slots', 'students']);
  assert.ok([...env.DATA.m.keys()].some(k => k.startsWith('bk:')));
  await f('/api/doc/students/s1', { method: 'DELETE', headers: H('4321') });
  assert.deepEqual((await (await f('/api/data', { headers: H('4321') })).json()).students, {});
  const b = await f('/api/backup', { headers: H('4321') });
  assert.match(b.headers.get('content-disposition'), /attachment/);
});
