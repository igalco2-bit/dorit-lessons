import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { memKV, router } from './helpers.mjs';

const sl = ms => new Promise(r => setTimeout(r, ms));

test('login, add student, schedule, mark paid, payments, reminders', async () => {
  const env = { DATA: memKV(), ACCESS_CODE: '4321' };
  const route = router(env);
  const html = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
  const dom = new JSDOM(html, { runScripts: 'dangerously', url: 'https://app.test/#week', beforeParse(w) { w.fetch = (u, i) => route(u, i); } });
  const w = dom.window, d = w.document, $ = s => d.querySelector(s);
  const errs = []; w.addEventListener('error', e => errs.push(e.message));
  await sl(50);
  assert.ok($('#lg'), 'login form shown');
  $('#lg-c').value = '1111'; $('#lg').dispatchEvent(new w.Event('submit', { cancelable: true })); await sl(50);
  assert.match($('main').textContent, /הקוד שגוי/);
  $('#lg-c').value = '4321'; $('#lg').dispatchEvent(new w.Event('submit', { cancelable: true })); await sl(50);
  assert.equal(d.querySelectorAll('.cell').length, 15);

  w.location.hash = '#students'; await sl(30);
  $('[data-new]').click(); await sl(5);
  $('#f-name').value = 'נועה לוי'; $('#f-mom').value = 'מירב'; $('#f-momPhone').value = '052-555-0198'; $('#f-rate').value = '150';
  $('#f-save').click(); await sl(50);
  assert.equal(d.querySelectorAll('.card').length, 1);

  w.location.hash = '#week'; await sl(30);
  d.querySelectorAll('.cell')[0].click(); await sl(5);
  $('#as-go').click(); await sl(50);
  assert.match(d.querySelectorAll('.cell')[0].textContent, /נועה לוי/);
  d.querySelectorAll('.cell')[0].click(); await sl(5);
  $('#box [data-pay="paid"][data-m="ביט"]').click(); await sl(80);
  assert.match(d.querySelectorAll('.cell')[0].textContent, /שולם · ביט/);

  w.location.hash = '#payments'; await sl(30);
  assert.match($('.kpis').textContent, /150/);
  w.location.hash = '#reminders'; await sl(30);
  assert.match($('[data-wa]').href, /^https:\/\/wa\.me\/972525550198\?text=/);

  // data survives a fresh load from the server
  const dom2 = new JSDOM(html, { runScripts: 'dangerously', url: 'https://app.test/#students', beforeParse(w2) { w2.fetch = (u, i) => route(u, i); w2.localStorage.setItem('code', '4321'); } });
  await sl(80);
  assert.equal(dom2.window.document.querySelectorAll('.card').length, 1);
  assert.deepEqual(errs, []);
});

test('replace a cancelled lesson and send a payment reminder', async () => {
  const env = { DATA: memKV(), ACCESS_CODE: '4321' };
  const route = router(env);
  const H = { 'x-code': '4321', 'content-type': 'application/json' };
  const put = (p, b) => route('/api/doc/' + p, { method: 'PUT', headers: H, body: JSON.stringify(b) });
  const now = new Date(), sun = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay() - 7);
  const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const ds = ymd(sun);
  await put('students/a', { name: 'נועה', momPhone: '0525550198', mom: 'מירב', rate: 150, status: 'active', credit: 0 });
  await put('students/b', { name: 'איתי', phone: '0545550177', rate: 160, status: 'active', credit: 0 });
  await put('slots/s1', { sid: 'a', day: 0, time: '14:00', from: ds, to: '' });
  await put('lessons/' + ds + '_1400', { date: ds, time: '14:00', sid: 'a', state: 'cancelled', method: '', amount: 0 });
  const html = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
  const dom = new JSDOM(html, { runScripts: 'dangerously', url: 'https://app.test/#week', beforeParse(w) { w.fetch = (u, i) => route(u, i); w.localStorage.setItem('code', '4321'); } });
  const w = dom.window, d = w.document, $ = s => d.querySelector(s);
  const errs = []; w.addEventListener('error', e => errs.push(e.message));
  await sl(80);
  $('[data-wk="7"]').click(); await sl(10);
  d.querySelectorAll('.cell')[0].click(); await sl(5);
  $('#d-rep').click(); await sl(5);
  $('#rp-s').value = 'b'; $('#rp-go').click(); await sl(60);
  assert.match(d.querySelectorAll('.cell')[0].textContent, /איתי.*במקום נועה/);
  w.location.hash = '#reminders'; await sl(30);
  const a = $('[data-wap="' + ds + '|14:00"]');
  assert.ok(a, 'payment reminder listed');
  assert.match(decodeURIComponent(a.href), /איתי.*160/);
  a.addEventListener('click', e => e.preventDefault()); a.click(); await sl(60);
  const all = await (await route('/api/data', { headers: H })).json();
  assert.deepEqual(all.lessons[ds + '_1400_r'].paySent, ['תלמיד/ה']);
  assert.equal(all.lessons[ds + '_1400'].state, 'cancelled');
  assert.deepEqual(errs, []);
});
