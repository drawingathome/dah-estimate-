// tests/vendor-doc-rowkey-check.js
// 2026-12-07 N-261 1단계(줄 무결성): 발주서에서 고친 칸(형상가공·하단시접·내용 등)은 '몇 번째 칸'이 아니라 '그 줄(공간·원단·사이즈)'에 붙어서 저장·복원돼야 함.
// 견적서에 줄이 추가·삭제·이동돼 칸 번호가 밀려도 고친 값이 다른 줄로 넘어가면 안 됨(예전: 번호+처음 글자만 같으면 엉뚱한 줄에 들어감).
// 한계: 가짜 서버·내 Chromium 시험(운영 화면 확인 아님).
const path = require('path');

const { launchBrowser, startServer, setupValidSession } = require('./_helpers');
const CORS = { 'Access-Control-Allow-Origin': '*' };
let fail = 0; const ok = (l, c, d) => { console.log((c ? '✅ ' : '❌ ') + l + (c ? '' : ' — ' + (d || ''))); if (!c) fail++; };
setTimeout(() => { console.log('❌ 시간 초과'); process.exit(1); }, 170000);
(async () => {
  const port = 28731; const server = await startServer(path.resolve(__dirname, '..'), port); const browser = await launchBrowser();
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
  // 제작표의 줄별(공간, 형상가공) 읽기
  const rows = () => page.evaluate(() => Array.from(document.querySelectorAll('#pv-overlay td[data-ed="pspace"]')).map(td => { var c = td.parentNode.children; return [c[0].innerText.trim(), c[3].innerText.trim()]; }));
  const editShape = (space, val) => page.evaluate((space, val) => { var tds = Array.from(document.querySelectorAll('#pv-overlay td[data-ed="pspace"]')); var td = tds.find(t => t.innerText.trim() === space); if (!td) return false; var c = td.parentNode.children[3]; c.textContent = val; c.dispatchEvent(new Event('focusout', { bubbles: true })); return true; }, space, val);
  const clickBtn = (label) => page.evaluate((label) => { var o = document.getElementById('pv-overlay'); var b = Array.from(o.querySelectorAll('button')).find(x => x.textContent.indexOf(label) >= 0); b && b.click(); }, label);
  await page.evaluate(() => { window.print = function () {}; window.open = function () { return null; }; window.__toast = []; window.showToast = function (m) { window.__toast.push(m); };
    window.__addRow = function (sp, w, h) { addCurtainRow(); var all = document.querySelectorAll('#curtain-body .row-curtain'); var tr = all[all.length - 1];
      [['.pleat-type','나비주름형'],['.open-type','양개형'],['.hem-type','리드']].forEach(function(x){ tr.querySelector(x[0]).value = x[1]; }); tr.querySelector('.space-inp').value = sp; tr.querySelector('.mw').value = w; calcCurtainRow(tr.querySelector('.mw')); tr.querySelector('.mh').value = h; calcCurtainRow(tr.querySelector('.mh'));
      tr.querySelector('.cprice').value = 50000; calcCurtainRow(tr.querySelector('.cprice')); var f = tr.querySelector('.c-fabric'); if (f) f.value = 'AB-1001'; var v = tr.querySelector('.c-vendor'); if (v) v.value = '한솔'; var y = tr.querySelector('.c-yardage'); if (y) y.value = '10마'; var dn = tr.querySelector('.c-display-name'); if (dn) dn.value = '나비주름 커튼'; }; });

  await open(); await wait(1800);
  const r0 = await rows();
  ok('0. 처음: 3층 거실, 4층 안방 두 줄이고 형상가공은 모두 O', r0.length === 2 && r0.every(r => r[1] === 'O'), JSON.stringify(r0));

  // 1) 3층 거실 줄의 형상가공을 O로 고치고 발주완료(저장)
  ok('1a. 3층 거실 줄의 형상가공 칸을 X로 고침', await editShape('3층 거실', 'X'));
  await clickBtn('발주완료'); await wait(1800);
  const saved = (db.order_status.orderSnap && db.order_status.orderSnap.docEdits && db.order_status.orderSnap.docEdits.items) || [];
  const shapeItem = saved.find(it => it.v === 'X');
  ok('1b. 고친 칸이 저장됨', !!shapeItem, JSON.stringify(saved).slice(0, 200));
  ok('1c. 저장된 값에 "어느 줄인지"(줄 표시 k)가 같이 들어 있음', !!(shapeItem && shapeItem.k), JSON.stringify(shapeItem));
  await closePv(); await wait(800);

  // 2) 견적서에 '2층 현관' 줄을 추가(층 순서상 맨 위) → 칸 번호가 밀림
  await page.evaluate(() => window.__addRow('2층 현관', 100, 230));
  await open(); await wait(2400);
  const r2 = await rows();
  ok('2a. 줄이 3개이고 2층 현관이 맨 위로 정렬됨', r2.length === 3 && /2층/.test(r2[0][0]) && /3층/.test(r2[1][0]), JSON.stringify(r2));
  const by = (arr, s) => (arr.find(r => r[0].indexOf(s) === 0) || [])[1];
  ok('2b. 고친 값(X)이 원래 줄(3층 거실)에 그대로 붙어 있음', by(r2, '3층') === 'X', JSON.stringify(r2));
  ok('2c. 새로 생긴 2층 현관 줄은 O 그대로(엉뚱한 줄로 넘어가지 않음)', by(r2, '2층') === 'O', JSON.stringify(r2));
  ok('2d. 4층 안방 줄도 O 그대로', by(r2, '4층') === 'O', JSON.stringify(r2));
  await closePv(); await wait(800);

  // 3) 3층 거실 줄을 지우면 → 그 줄에 붙은 고친 값은 사라진 줄 것이라 아무 줄에도 넣지 않음
  await page.evaluate(() => { var all = Array.from(document.querySelectorAll('#curtain-body .row-curtain')); var tr = all.find(t => /3층/.test(t.querySelector('.space-inp').value)); tr.parentNode.removeChild(tr); });
  await open(); await wait(2400);
  const r3 = await rows();
  ok('3a. 3층 거실을 지운 뒤 두 줄 모두 O(고친 값이 다른 줄로 넘어가지 않음)', r3.length === 2 && r3.every(r => r[1] === 'O'), JSON.stringify(r3));
  await closePv(); await wait(800);

  ok('4. 화면 오류 없음', errs.length === 0, errs.join(';'));
  await browser.close(); server.close && server.close();
  console.log(fail ? '❌ 실패 ' + fail + '건' : '✅ 모두 통과'); process.exit(fail ? 1 : 0);
})();
