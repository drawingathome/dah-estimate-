// N-312(2026-12-12, 선혜님: 장지윤 발주서 고친 내용이 저장했는데 다시 열면 사라짐 — DB docEdits가 빈 목록으로 덮여 있었음):
// 견적이 바뀌어 화면에 못 넣은 '예전에 고친 내용'을, 아무것도 안 고치고 닫을 때 서버 기록에서 지우던 문제의 보호 시험(가짜 서버, 운영 확인 아님)
//  1) 공간 칸·비고 칸을 고쳐 닫으면 2건 저장됨(전제)
//  2) 견적의 공간이 바뀐 뒤 다시 열고 아무것도 안 고치고 닫아도 못 넣은 옛 고침('안방(고침XYZ)')이 서버에 그대로 남음 — 옛 코드는 여기서 사라짐
//  3) 견적이 다시 안방으로 돌아오면 그 옛 고침이 화면에 되살아남(데이터가 끝까지 살아 있음)
//  4) 못 넣은 옛 고침뿐일 때(비고도 없을 때)도 빈 목록으로 덮어쓰지 않음
//  5) 같은 줄의 칸을 사람이 새로 고치면 새 값이 이기고 같은 줄이 두 번 저장되지 않음
//  1) 고친 칸(공간·사이즈·수량·비고 등)이 닫기만 해도 order_status.orderSnap.docEdits에 저장됨
//  2) 다시 열면 그 칸이 복원됨(견적이 그대로인 칸만 자동, 견적이 바뀐 칸은 자동 적용 안 함+불러오기 안내)
//  3) 견적서로 되돌려 쓰는 칸(원단 마수·코드 등)을 고친 뒤 닫으면 견적서 저장(saveEstimate)도 실행됨
//  4) 안 고치고 닫으면 서버에 아무것도 쓰지 않음
//  5) 서버가 응답하지 않아도 발주서는 열림
const path = require('path');
const { launchBrowser, startServer, setupValidSession } = require('./_helpers');
const CORS = { 'Access-Control-Allow-Origin': '*' };
let fail = 0; const ok = (l, c, d) => { console.log((c ? '✅ ' : '❌ ') + l + (c ? '' : ' — ' + (d || ''))); if (!c) fail++; };
setTimeout(() => { console.log('❌ 시간 초과'); process.exit(1); }, 170000);
(async () => {
  const port = 28733; const server = await startServer(path.resolve(__dirname, '..'), port); const browser = await launchBrowser();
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
    document.getElementById('c-name').value = '권재호'; document.getElementById('c-name').dataset.saved = '1'; document.getElementById('c-phone').value = '010-8914-1991';
    document.getElementById('c-addr').value = '서울 강남구 도산대로85길 52'; document.getElementById('c-region').value = '서울';
    document.getElementById('c-measure').value = '2026-12-02'; document.getElementById('c-install').value = '2026-12-10';
    var tr = document.querySelector('.row-curtain'); tr.querySelector('.space-inp').value = '안방';
    tr.querySelector('.mw').value = 200; calcCurtainRow(tr.querySelector('.mw')); tr.querySelector('.mh').value = 240; calcCurtainRow(tr.querySelector('.mh'));
    tr.querySelector('.cprice').value = 50000; calcCurtainRow(tr.querySelector('.cprice'));
    var f = tr.querySelector('.c-fabric'); if (f) f.value = 'AB-1001'; var v = tr.querySelector('.c-vendor'); if (v) v.value = '한솔';
    var y = tr.querySelector('.c-yardage'); if (y) y.value = '10마'; var rv = tr.querySelector('.c-rail-vendor'); if (rv) rv.value = '목성'; var dep = document.getElementById('deposit-input'); if (dep) { dep.value = '100000'; dep.dataset.depositSource = 'real'; }
  });
  const open = () => page.evaluate(() => printForVendor());
  const closePv = () => page.evaluate(() => { var o = document.getElementById('pv-overlay'); var b = o && Array.from(o.querySelectorAll('button')).find(x => /닫기/.test(x.textContent)); b && b.click(); });
  const cells = () => page.evaluate(() => Array.from(document.querySelectorAll('#pv-overlay [data-vendor] [contenteditable="true"]')).map(e => e.innerText.trim()));
  const saved = () => JSON.stringify((db.order_status.orderSnap || {}).docEdits || {});
  const setSpace = (v) => page.evaluate((v) => { document.querySelector('.row-curtain .space-inp').value = v; }, v);

  // 1) 공간 칸 + 비고 칸을 고쳐 닫기
  await open(); await wait(1500);
  const info = await page.evaluate(() => {
    var list = Array.from(document.querySelectorAll('#pv-overlay [data-vendor] [contenteditable="true"]'));
    var plain = list.findIndex(e => !e.hasAttribute('data-ed') && /안방/.test(e.innerText));
    var note = list.findIndex(e => e.classList.contains('pv-vendor-note-editable'));
    if (plain >= 0) list[plain].innerText = '안방(고침XYZ)';
    if (note >= 0) list[note].innerText = '발주비고ABC';
    return { plain: plain, note: note };
  });
  ok('1-0. 고칠 칸(공간, 비고)을 찾음', info.plain >= 0 && info.note >= 0, JSON.stringify(info));
  await closePv(); await wait(1800);
  ok('1. 공간 고침·비고 두 건이 서버에 저장됨(전제)', saved().includes('고침XYZ') && saved().includes('발주비고ABC'), saved().slice(0, 300));

  // 2) 견적의 공간이 바뀐 뒤, 아무것도 안 고치고 닫아도 못 넣은 옛 고침이 남아야 함
  await setSpace('거실로변경'); const pNoEdit = patches;
  await open(); await wait(2000);
  const c2 = await cells();
  ok('2-0. (전제) 바뀐 줄에는 옛 고침이 화면에 안 들어감', !c2.some(t => /고침XYZ/.test(t)) && c2.some(t => /발주비고ABC/.test(t)), JSON.stringify(c2).slice(0, 200));
  await closePv(); await wait(1800);
  ok('2. 아무것도 안 고치고 닫아도 못 넣은 옛 고침(안방 고침XYZ)이 서버에 그대로 남음', saved().includes('고침XYZ'), saved().slice(0, 300));
  ok('2a. (N-314 M-A) 아무것도 안 고치고 닫으면 서버에 다시 쓰지 않음(저장 요청 0건)', patches === pNoEdit, 'patches+' + (patches - pNoEdit));
  ok('2b. 화면에 들어갔던 비고 고침도 그대로 남음', saved().includes('발주비고ABC'), saved().slice(0, 300));

  // 3) 견적이 다시 안방으로 돌아오면 옛 고침이 되살아남
  await setSpace('안방');
  await open(); await wait(2000);
  const c3 = await cells();
  ok('3. 견적이 다시 안방이 되면 옛 고침이 화면에 되살아남', c3.some(t => /안방\(고침XYZ\)/.test(t)), JSON.stringify(c3).slice(0, 200));
  await closePv(); await wait(1200);

  // 4) 못 넣은 옛 고침뿐일 때: 비고 고침을 서버에서 빼고(옛 고침 1건만) 견적을 바꿔 열고 닫기
  db.order_status = JSON.parse(JSON.stringify(db.order_status));
  const only = (db.order_status.orderSnap.docEdits.items || []).filter(it => /고침XYZ/.test(it.v));
  db.order_status.orderSnap.docEdits.items = only;
  await setSpace('거실로변경');
  await open(); await wait(2000); await closePv(); await wait(1800);
  const items4 = ((db.order_status.orderSnap || {}).docEdits || {}).items || [];
  ok('4. 못 넣은 옛 고침뿐이어도 빈 목록으로 덮어쓰지 않음', items4.length === 1 && /고침XYZ/.test(items4[0].v), saved().slice(0, 300));

  // 5) 같은 줄을 사람이 새로 고치면 새 값이 이기고, 같은 줄이 두 번 저장되지 않음
  await open(); await wait(1800);
  await page.evaluate(() => {
    var list = Array.from(document.querySelectorAll('#pv-overlay [data-vendor] [contenteditable="true"]'));
    var plain = list.find(e => !e.hasAttribute('data-ed') && /거실로변경/.test(e.innerText)); if (plain) plain.innerText = '거실(새고침NEW)';
  });
  await closePv(); await wait(1800);
  const items5 = ((db.order_status.orderSnap || {}).docEdits || {}).items || [];
  ok('5a. 새로 고친 칸이 저장됨', /새고침NEW/.test(saved()), saved().slice(0, 300));
  ok('5b. 못 넣은 옛 고침은 함께 남아 있음', /고침XYZ/.test(saved()), saved().slice(0, 300));
  const keys5 = items5.map(it => [it.k, it.c, it.n].join('/'));
  ok('5c. 같은 줄·칸이 두 번 저장되지 않음', new Set(keys5).size === keys5.length, JSON.stringify(keys5));
  ok('6. 화면 오류 없음', errs.length === 0, errs.join(';'));
  await browser.close(); server.close && server.close();
  console.log(fail ? '❌ 실패 ' + fail + '건' : '✅ 모두 통과'); process.exit(fail ? 1 : 0);
})();
