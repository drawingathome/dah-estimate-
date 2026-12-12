// tests/customer-add-slow-timing-check.js
// 2026-12-12(N-311, 선혜님 '고객등록이 너무 오래 걸린다 — 확인창도 늦고 상세도 늦게 열림'):
//  A) 서버 중복 확인을 기다리는 동안 저장 버튼이 '확인 중…'으로 바뀐다(멈춘 것처럼 보이지 않게)
//  B) 서버 확인이 1.5초를 넘게 걸리면 '고객 등록 느림'이 serverCheckMs와 함께 기록된다
//  C) 빨리 끝나면 기록하지 않는다(불필요한 기록 없음)
// 서버 응답 지연은 가짜 서버로 흉내 낸 것이며, 선혜님 기기의 실제 속도를 잰 시험이 아니다.
const { launchBrowser, startServer, loginAs } = require('./_helpers');
const path = require('path');
const CORS = { 'Access-Control-Allow-Origin': '*' };
const json = (o) => JSON.stringify(o);
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

async function scenario(idx, delayMs) {
  const dir = path.resolve(__dirname, '..');
  const port = 30800 + idx;
  const server = await startServer(dir, port);
  const browser = await launchBrowser();
  const page = await browser.newPage();
  const rec = { errs: [], logged: [], btnDuring: null, btnAfter: null };
  page.on('pageerror', e => rec.errs.push(e.message));
  page.on('dialog', async d => { try { await d.accept(); } catch (e) {} });
  await page.setRequestInterception(true);
  page.on('request', (req) => {
    const url = req.url(); const method = req.method();
    if (!url.includes('supabase.co')) { if (url.startsWith('http://localhost') || url.startsWith('http://127.0.0.1')) req.continue(); else req.abort(); return; }
    if (method === 'OPTIONS') { req.respond({ status: 204, headers: { ...CORS, 'Access-Control-Allow-Methods': 'GET,POST,PATCH,DELETE,OPTIONS', 'Access-Control-Allow-Headers': '*' } }); return; }
    const p = new URL(url).pathname + new URL(url).search;
    if (p.includes('rpc/check_phone_duplicate')) { setTimeout(() => { try { req.respond({ status: 200, contentType: 'application/json', headers: CORS, body: json([{ exists_flag: false }]) }); } catch (e) {} }, delayMs); return; }
    if (p.includes('/rest/v1/customers')) { let b = null; try { b = JSON.parse(req.postData() || 'null'); } catch (e) {} req.respond({ status: method === 'POST' ? 201 : 200, contentType: 'application/json', headers: CORS, body: json([{ id: 888, ...(b || {}) }]) }); return; }
    req.respond({ status: 200, contentType: 'application/json', headers: CORS, body: '[]' });
  });
  await page.goto(`http://localhost:${port}/dah-dashboard.html`, { waitUntil: 'domcontentloaded', timeout: 15000 });
  await sleep(700);
  await loginAs(page, 'master');
  await page.evaluate(() => { window.__logged = []; var o = window.reportClientError; window.reportClientError = function (m, s, x) { window.__logged.push({ m: m, x: x }); if (typeof o === 'function') try { return o.apply(this, arguments); } catch (e) {} }; });
  const setNative = (id, v) => page.evaluate((id, v) => { const el = document.getElementById(id); const proto = window.HTMLInputElement.prototype; Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); }, id, v);
  await page.evaluate(() => openAdd());
  await sleep(250);
  await setNative('add-name', '느림시험고객');
  await setNative('add-phone', '01077778888');
  await page.click('#add-save-btn');
  await sleep(Math.min(delayMs, 600) > 100 ? 300 : 20);
  rec.btnDuring = await page.evaluate(() => { const b = document.getElementById('add-save-btn'); return b ? b.textContent : null; });
  await sleep(delayMs + 1500);
  rec.logged = await page.evaluate(() => window.__logged.filter(x => x.m === '고객 등록 느림'));
  await browser.close(); server.kill();
  return rec;
}

(async () => {
  const log = []; const ok = (l, c, d) => log.push((c ? '✅ ' : '❌ ') + l + (d !== undefined && !c ? ' — ' + JSON.stringify(d) : ''));
  const S = await scenario(1, 1800);
  ok('A. 서버 확인을 기다리는 동안 저장 버튼이 "확인 중…"', S.btnDuring && S.btnDuring.indexOf('확인 중') !== -1, S.btnDuring);
  ok('B. 서버 확인이 1.5초 넘으면 "고객 등록 느림"이 기록됨(serverCheckMs>1500)', S.logged.length === 1 && S.logged[0].x && S.logged[0].x.serverCheckMs > 1500, S.logged);
  ok('B2. 화면 오류 없음', S.errs.length === 0, S.errs);
  const F = await scenario(2, 50);
  ok('C. 빨리 끝나면 기록하지 않음', F.logged.length === 0, F.logged);
  ok('C2. 화면 오류 없음', F.errs.length === 0, F.errs);
  log.forEach(l => console.log(l));
  const f = log.filter(l => l.startsWith('❌')).length;
  console.log(f === 0 ? '\n전체 통과' : '\n실패 ' + f + '건');
  process.exit(f === 0 ? 0 : 1);
})();
