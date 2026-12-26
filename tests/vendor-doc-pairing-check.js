// tests/vendor-doc-pairing-check.js
// 2026-12-07 N-254(윤정자 발주서: 공간 칸만 서로 바뀌고 사이즈는 그대로 인쇄됨 → 견적서와 발주서의 짝이 달라짐).
// 캔가공소(제작) 발주서의 공간·원단·제작사이즈는 견적서가 기준: 고치면 노란 칸 + 인쇄·발주완료 차단, 예전에 고쳐 저장된 값은 다시 열어도 자동으로 넣지 않음.
// 한계: 가짜 서버·내 Chromium 시험(운영 화면 확인 아님).
const path = require('path');

const { launchBrowser, startServer, setupValidSession } = require('./_helpers');
const CORS = { 'Access-Control-Allow-Origin': '*' };
let fail = 0; const ok = (l, c, d) => { console.log((c ? '✅ ' : '❌ ') + l + (c ? '' : ' — ' + (d || ''))); if (!c) fail++; };
setTimeout(() => { console.log('❌ 시간 초과'); process.exit(1); }, 170000);
(async () => {
  const port = 28719; const server = await startServer(path.resolve(__dirname, '..'), port); const browser = await launchBrowser();
  const page = await browser.newPage(); const errs = []; page.on('pageerror', e => errs.push(e.message));
  page.on('dialog', async d => { try { await d.accept(); } catch (e) {} });
  let db = { order_status: {}, updated_at: 'T0' }; let hang = false; let patches = 0;
  await page.setRequestInterception(true);
  page.on('request', (req) => {
    const url = req.url();
    if (url.includes('supabase.co')) {
      if (req.method() === 'OPTIONS') { req.respond({ status: 204, headers: { ...CORS, 'Access-Control-Allow-Methods': 'GET,POST,PATCH,OPTIONS', 'Access-Control-Allow-Headers': '*' } }); return; }
      if (url.includes('/rest/v1/app_settings')) { req.respond({ status: 200, contentType: 'application/json', headers: CORS, body: '[{"value":{}}]' }); return; }
      if (url.includes('/auth/v1/token')) { req.respond({ status: 200, contentType: 'application/json', headers: CORS, body: JSON.stringify({ access_token: 'fake', refresh_token: 'fake', expires_in: 3600, token_type: 'bearer' }) }); return; }
      if (url.includes('/rest/v1/customers') && req.method() === 'GET' && url.includes('select=order_status')) {
        if (hang) return;
        req.respond({ status: 200, contentType: 'application/json', headers: CORS, body: JSON.stringify([{ order_status: db.order_status, updated_at: db.updated_at }]) }); return;
      }
      if (url.includes('/rest/v1/customers') && req.method() === 'PATCH') {
        patches++; const body = JSON.parse(req.postData() || '{}');
        if (body.order_status) { db.order_status = body.order_status; db.updated_at = 'T' + patches; }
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
    window._saveCalls = 0; window.saveEstimate = function () { window._saveCalls++; };
    document.getElementById('c-name').value = '권재호'; document.getElementById('c-name').dataset.saved = '1'; /* 2026-12-07 N-256: 이미 저장된 견적서 상태에서 시작 */ document.getElementById('c-phone').value = '010-8914-1991';
    document.getElementById('c-addr').value = '서울 강남구 도산대로85길 52'; document.getElementById('c-region').value = '서울';
    document.getElementById('c-measure').value = '2026-12-02'; document.getElementById('c-install').value = '2026-12-10';
    window._dahVendorListRaw = [{ name: '캔가공소', categories: ['production'] }];
    function fill(tr, sp, w, h) { [['.pleat-type','나비주름형'],['.open-type','양개형'],['.hem-type','리드']].forEach(function(x){ tr.querySelector(x[0]).value = x[1]; }); tr.querySelector('.space-inp').value = sp; tr.querySelector('.mw').value = w; calcCurtainRow(tr.querySelector('.mw')); tr.querySelector('.mh').value = h; calcCurtainRow(tr.querySelector('.mh'));
      tr.querySelector('.cprice').value = 50000; calcCurtainRow(tr.querySelector('.cprice')); var f = tr.querySelector('.c-fabric'); if (f) f.value = 'AB-1001'; var v = tr.querySelector('.c-vendor'); if (v) v.value = '한솔'; var y = tr.querySelector('.c-yardage'); if (y) y.value = '10마'; var dn = tr.querySelector('.c-display-name'); if (dn) dn.value = '나비주름 커튼'; }
    fill(document.querySelector('.row-curtain'), '3층 거실', 300, 240);
    addCurtainRow(); fill(document.querySelectorAll('#curtain-body .row-curtain')[1], '4층 안방', 180, 250);
    var dep = document.getElementById('deposit-input'); if (dep) { dep.value = '100000'; dep.dataset.depositSource = 'real'; }
  });
  const open = () => page.evaluate(() => printForVendor('production'));
  const closePv = () => page.evaluate(() => { var o = document.getElementById('pv-overlay'); var b = o && Array.from(o.querySelectorAll('button')).find(x => /닫기/.test(x.textContent)); b && b.click(); });
  const prod = () => page.evaluate(() => Array.from(document.querySelectorAll('#pv-overlay td[data-ed="pspace"]')).map(td => Array.from(td.parentNode.children).slice(0, 3).map(c => c.innerText.trim())));
  const swap = () => page.evaluate(() => { var tds = Array.from(document.querySelectorAll('#pv-overlay td[data-ed="pspace"]')); if (tds.length < 2) return false;
    var a = tds[0].textContent, b = tds[1].textContent; tds[0].textContent = b; tds[1].textContent = a; tds.forEach(td => td.dispatchEvent(new Event('focusout', { bubbles: true }))); return true; });
  const clickBtn = (label) => page.evaluate((label) => { var o = document.getElementById('pv-overlay'); var b = Array.from(o.querySelectorAll('button')).find(x => x.textContent.indexOf(label) >= 0); b && b.click(); }, label);
  await page.evaluate(() => { window.print = function () {}; window.open = function () { return null; }; window.__toast = []; window.showToast = function (m) { window.__toast.push(m); }; });

  await open(); await wait(1800);
  const t0 = await prod();
  ok('0. 캔가공소 발주서가 열리고 3층→4층 순서로 나옴', t0.length === 2 && /3층/.test(t0[0][0]) && /4층/.test(t0[1][0]), JSON.stringify(t0));
  const tagged = await page.evaluate(() => ['pspace', 'pname', 'psize'].map(k => document.querySelectorAll('#pv-overlay td[data-ed="' + k + '"]').length));
  ok('1. 공간·원단·제작사이즈 칸에 표시(data-ed)가 붙어 있음(각 2개)', tagged.join() === '2,2,2', tagged.join());

  // 2) 공간만 바꿔치기 → 노란 칸 + 인쇄 차단
  ok('2a. 공간 칸 두 개를 서로 바꿈(사이즈는 그대로)', await swap());
  const y = await page.evaluate(() => document.querySelectorAll('#pv-overlay td[data-diff]').length);
  ok('2b. 바뀐 칸이 노란 칸으로 표시됨', y === 2, String(y));
  const ban = await page.evaluate(() => { var b = document.querySelector('#pv-overlay #pv-diff-banner'); return b ? b.innerText : null; });
  ok('2b-2. 문서 맨 위에 안내 띠("직접 고친 칸 2개")가 보임 — 화면 캡처에도 찍히게', !!ban && /직접 고친 칸 2개/.test(ban), String(ban));
  const p0 = patches;
  await page.evaluate(() => { window.__confirms = []; window.confirm = function (m) { window.__confirms.push(m); return false; }; });
  await clickBtn('인쇄'); await wait(1200);
  const asked = await page.evaluate(() => window.__confirms.slice());
  ok('2c. 인쇄를 누르면 막지 않고 "직접 고친 칸 … 그대로 진행할까요?" 확인창이 뜸', asked.length === 1 && /직접 고친 칸이 2개/.test(asked[0]) && /그대로 진행/.test(asked[0]), (asked[0] || '').slice(0, 120));
  ok('2d. 확인창에서 취소하면 발주 기록이 저장되지 않음', patches === p0, String(patches - p0));
  await page.evaluate(() => { window.confirm = function (m) { window.__confirms.push(m); return true; }; });
  await clickBtn('발주완료'); await wait(1800);
  const t2 = await page.evaluate(() => ({ done: Array.from(document.querySelectorAll('#pv-overlay button')).some(b => /완료 처리됨/.test(b.textContent)) }));
  ok('2e. 확인창에서 "진행"하면 고친 채로 발주완료가 처리됨(수정 가능)', t2.done, JSON.stringify(t2));

  // 3) 원래대로 되돌리면 다시 통과
  await swap(); await wait(200);
  const y2 = await page.evaluate(() => document.querySelectorAll('#pv-overlay td[data-diff]').length);
  ok('3a. 원래대로 되돌리면 노란 칸이 사라짐', y2 === 0, String(y2));
  const ban2 = await page.evaluate(() => !!document.querySelector('#pv-overlay #pv-diff-banner'));
  ok('3a-2. 되돌리면 빨간 띠도 사라짐', !ban2);
  await clickBtn('발주완료'); await wait(1800);
  const done = await page.evaluate(() => Array.from(document.querySelectorAll('#pv-overlay button')).some(b => /완료 처리됨/.test(b.textContent)));
  ok('3b. 되돌리면 발주완료 표시가 정상 처리됨', done, JSON.stringify(await page.evaluate(() => window.__toast.slice(-2))));
  await closePv(); await wait(800);

  // 4) 예전에 저장된(공간만 바뀐) docEdits가 있어도 다시 열 때 자동으로 넣지 않음
  db.order_status = { orderSnap: { docEdits: { kind: 'vendor', items: [{ i: 0, b: '3층 거실', v: '4층 안방' }, { i: 6, b: '4층 안방', v: '3층 거실' }] } } };
  await open(); await wait(2200);
  const t4 = await prod(); const txt = await page.evaluate(() => (document.getElementById('pv-overlay') || {}).innerText || '');
  ok('4a. 저장돼 있던 바뀐 공간을 자동으로 넣지 않고 견적서 그대로 나옴', t4.length === 2 && /3층/.test(t4[0][0]) && /4층/.test(t4[1][0]), JSON.stringify(t4));
  ok('4b. 줄 표시 없는 예전 기록은 "넣지 않았어요 … 다시 고쳐 주세요" 안내가 보임', /넣지 않았어요/.test(txt) && /다시 고쳐/.test(txt), txt.slice(0, 120));
  const y4 = await page.evaluate(() => document.querySelectorAll('#pv-overlay td[data-diff]').length);
  ok('4c. 다시 열었을 때 노란 칸 없음(견적서와 같음)', y4 === 0, String(y4));
  await closePv(); await wait(800);

  // 6) N-268(선혜님 '저거는 저장도 안 되는 상황'): 발주서에서 공간 칸을 고치고 닫았다가 다시 열면 고친 값이 줄 기준으로 되살아나야 함
  db = { order_status: {}, updated_at: 'T0' };
  await open(); await wait(1800);
  ok('6a. 공간 칸 두 개를 서로 바꿈', await swap());
  await closePv(); await wait(1500);
  await open(); await wait(2500);
  const t6 = await prod();
  ok('6b. 닫았다 다시 열어도 고친 공간(4층→3층 순서)이 그대로 되살아남', t6.length === 2 && /4층/.test(t6[0][0]) && /3층/.test(t6[1][0]), JSON.stringify(t6));
  const y6 = await page.evaluate(() => document.querySelectorAll('#pv-overlay td[data-diff]').length);
  ok('6c. 되살아난 칸은 노란 칸으로 표시되고 안내 띠가 보임', y6 === 2 && await page.evaluate(() => !!document.querySelector('#pv-overlay #pv-diff-banner')), String(y6));
  await closePv(); await wait(800);

  ok('5. 화면 오류 없음', errs.length === 0, errs.join(';'));
  await browser.close(); server.close && server.close();
  console.log(fail ? '❌ 실패 ' + fail + '건' : '✅ 모두 통과'); process.exit(fail ? 1 : 0);
})();
