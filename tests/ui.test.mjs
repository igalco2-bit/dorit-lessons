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
