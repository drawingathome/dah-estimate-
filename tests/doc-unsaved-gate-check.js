// tests/doc-unsaved-gate-check.js
// 2026-12-07 N-256: 저장하지 않은 견적서로 실측요청서·발주서를 만들려고 하면 먼저 저장(서버가 받았을 때만 이어서 만듦).
//  1) 저장 안 된 새 견적서 → 저장이 먼저 실행되고, 성공하면 요청서가 열림  2) 저장이 막히면(invalid) 요청서가 열리지 않음
//  3) 이미 저장된 견적서 → 저장 없이 바로 열림  4) 다시보기(skipPrompts) 경로는 영향 없음
// 한계: 가짜 서버·내 Chromium 시험(운영 화면 확인 아님).
const path = require('path');
const { launchBrowser, startServer, setupValidSession } = require('./_helpers');
const CORS = { 'Access-Control-Allow-Origin': '*' };
let fail = 0; const ok = (l, c, d) => { console.log((c ? '✅ ' : '❌ ') + l + (c ? '' : ' — ' + (d || ''))); if (!c) fail++; };
setTimeout(() => { console.log('❌ 시간 초과'); process.exit(1); }, 150000);
(async () => {
  const port = 28733; const server = await startServer(path.resolve(__dirname, '..'), port); const browser = await launchBrowser();
  const page = await browser.newPage(); const errs = []; page.on('pageerror', e => errs.push(e.message));
  page.on('dialog', async d => { try { await d.accept(); } catch (e) {} });
  let db = { order_status: {}, updated_at: 'T0' }; let hang = false; const patches = [];
  await page.setRequestInterception(true);
  page.on('request', (req) => {
    const url = req.url();
    if (url.includes('supabase.co')) {
      if (req.method() === 'OPTIONS') { req.respond({ status: 204, headers: { ...CORS, 'Access-Control-Allow-Methods': 'GET,POST,PATCH,OPTIONS', 'Access-Control-Allow-Headers': '*' } }); return; }
      if (url.includes('/rest/v1/app_settings')) { req.respond({ status: 200, contentType: 'application/json', headers: CORS, body: '[{"value":{}}]' }); return; }
      if (url.includes('/auth/v1/token')) { req.respond({ status: 200, contentType: 'application/json', headers: CORS, body: JSON.stringify({ access_token: 'fake', refresh_token: 'fake', expires_in: 3600, token_type: 'bearer' }) }); return; }
      if (url.includes('/rest/v1/customers') && req.method() === 'GET' && url.includes('select=order_status')) {
        if (hang) return; // 응답 없음
        req.respond({ status: 200, contentType: 'application/json', headers: CORS, body: JSON.stringify([{ order_status: db.order_status, updated_at: db.updated_at }]) }); return;
      }
      if (url.includes('/rest/v1/customers') && req.method() === 'PATCH') {
        patches.push(url); const body = JSON.parse(req.postData() || '{}');
        if (body.order_status) { db.order_status = body.order_status; db.updated_at = 'T' + patches.length; }
        req.respond({ status: 200, contentType: 'application/json', headers: CORS, body: JSON.stringify([{ id: 374, order_status: db.order_status, updated_at: db.updated_at }]) }); return;
      }
      req.respond({ status: 200, contentType: 'application/json', headers: CORS, body: '[]' }); return;
    }
    if (url.startsWith('http://localhost')) req.continue(); else req.abort();
  });
  await page.goto(`http://localhost:${port}/dah-estimate.html`, { waitUntil: 'domcontentloaded', timeout: 15000 });
  await new Promise(r => setTimeout(r, 700)); await setupValidSession(page); await new Promise(r => setTimeout(r, 500));
  const wait = ms => new Promise(r => setTimeout(r, ms));
  await page.evaluate(() => {
    window._estEditState = window._estEditState || {}; window._estEditState.estSaveCustomerId = 374;
    document.getElementById('c-name').value = '권재호'; document.getElementById('c-phone').value = '010-8914-1991';
    document.getElementById('c-addr').value = '서울 강남구 도산대로85길 52'; document.getElementById('c-region').value = '서울';
    document.getElementById('c-measure').value = '2026-12-02';
    var tr = document.querySelector('.row-curtain'); tr.querySelector('.space-inp').value = '안방';
    tr.querySelector('.mw').value = 200; calcCurtainRow(tr.querySelector('.mw')); tr.querySelector('.mh').value = 240; calcCurtainRow(tr.querySelector('.mh'));
    tr.querySelector('.cprice').value = 50000; calcCurtainRow(tr.querySelector('.cprice'));
  });
  const open = () => page.evaluate(() => !!document.getElementById('pv-overlay'));
  const closePv = () => page.evaluate(() => { var o = document.getElementById('pv-overlay'); o && o.remove(); });
  await page.evaluate(() => { window.__toast = []; window.showToast = function (m) { window.__toast.push(m); }; window.print = function () {}; window.open = function () { return null; };
    window.__saveCalls = 0; window.__outcome = 'server';
    window.openInstallerInfoModal = function (label, n, ph, cb, note) { window.__modal = (window.__modal || 0) + 1; cb('기사', '010-0000-0000', ''); }; // 담당자 입력 창은 바로 확인한 것으로 처리
    // 저장 흉내: 호출 횟수를 세고, 정해둔 결과를 _estAfterSave로 알림. 서버 성공이면 '저장됨' 표시도 함께 세움(실제 saveEstimate와 같은 동작)
    window.saveEstimate = function () { window.__saveCalls++; var o = window.__outcome; setTimeout(function () { if (o === 'server') { document.getElementById('c-name').dataset.saved = '1'; window._estDirty = false; } if (window._estAfterSave) { var f = window._estAfterSave; window._estAfterSave = null; f(o); } }, 30); };
    var n = document.getElementById('c-name'); delete n.dataset.saved; });

  // 1) 저장 안 된 새 견적서 → 저장 먼저 → 요청서 열림
  await page.evaluate(() => { printRequest('measure'); }); await wait(1800);
  ok('1a. 저장 안 된 견적서로 실측요청서를 만들면 저장이 먼저 실행됨', (await page.evaluate(() => window.__saveCalls)) === 1, String(await page.evaluate(() => window.__saveCalls)));
  ok('1b. 저장이 성공한 뒤 요청서가 열림', await open());
  await closePv();

  // 2) 저장이 막히면(필수 칸 부족 등) 요청서가 열리지 않음
  await page.evaluate(() => { window.__saveCalls = 0; window.__outcome = 'invalid'; var n = document.getElementById('c-name'); delete n.dataset.saved; });
  await page.evaluate(() => { printRequest('measure'); }); await wait(1500);
  ok('2a. 저장이 막힌 경우에도 저장 시도는 했음', (await page.evaluate(() => window.__saveCalls)) === 1);
  ok('2b. 저장이 막히면 요청서가 열리지 않음', !(await open()));

  // 3) 발주서도 같은 확인
  await page.evaluate(() => { window.__saveCalls = 0; window.__outcome = 'server'; window._dahVendorListRaw = [{ name: '캔가공소', categories: ['production'] }]; var n = document.getElementById('c-name'); delete n.dataset.saved; });
  await page.evaluate(() => { printForVendor('production'); }); await wait(2200);
  ok('3a. 저장 안 된 견적서로 발주서를 만들면 저장이 먼저 실행됨', (await page.evaluate(() => window.__saveCalls)) === 1, String(await page.evaluate(() => window.__saveCalls)));
  ok('3b. 저장 성공 뒤 발주서가 열림', await open());
  await closePv();

  // 4) 이미 저장된 견적서 → 저장 없이 바로 열림
  await page.evaluate(() => { window.__saveCalls = 0; document.getElementById('c-name').dataset.saved = '1'; window._estDirty = false; });
  await page.evaluate(() => { printRequest('measure'); }); await wait(1500);
  ok('4a. 이미 저장된 견적서는 저장을 다시 하지 않음', (await page.evaluate(() => window.__saveCalls)) === 0);
  ok('4b. 바로 열림', await open());
  await closePv();

  // 5) 다시보기 경로(skipPrompts=true)는 저장 확인을 하지 않음
  await page.evaluate(() => { window.__saveCalls = 0; var n = document.getElementById('c-name'); delete n.dataset.saved; });
  await page.evaluate(() => { printRequest('measure', true); }); await wait(1500);
  ok('5. 다시보기 경로는 저장 확인 없이 바로 열림', (await page.evaluate(() => window.__saveCalls)) === 0 && await open());
  await closePv();

  ok('6. 화면 오류 없음', errs.length === 0, errs.join(';'));
  await browser.close(); server.close && server.close();
  console.log(fail ? '❌ 실패 ' + fail + '건' : '✅ 모두 통과'); process.exit(fail ? 1 : 0);
})();
