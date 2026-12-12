// N-314(2026-12-12, N-312 독립 검수 높음): 발주서를 열 때 서버 기록 불러오기가 늦거나 실패한 채 칸을 고쳐 닫으면 서버의 옛 고침이 통째로 덮이던 문제의 보호 시험(가짜 서버, 운영 확인 아님)
//  A) 불러오는 중(응답 없음)에 칸을 고치고 닫아도 서버의 옛 고침이 그대로 남음(저장 요청 0건) — 옛 코드는 덮어씀
//  B) 첫 불러오기가 실패해도 자동으로 다시 시도해 옛 고침이 화면에 복원됨 — 옛 코드는 재시도 없음
//  C) 불러오기가 끝내 실패한 채 고쳐 닫아도 서버의 옛 고침이 그대로 남음
//  D) 정상일 때는 예전처럼 새로 고친 칸이 저장됨(동작 보존)
const path = require('path');
const { launchBrowser, startServer, setupValidSession } = require('./_helpers');
const CORS = { 'Access-Control-Allow-Origin': '*' };
let fail = 0; const ok = (l, c, d) => { console.log((c ? '✅ ' : '❌ ') + l + (c ? '' : ' — ' + (d || ''))); if (!c) fail++; };
setTimeout(() => { console.log('❌ 시간 초과'); process.exit(1); }, 170000);
(async () => {
  const port = 28743; const server = await startServer(path.resolve(__dirname, '..'), port); const browser = await launchBrowser();
  const page = await browser.newPage(); const errs = []; page.on('pageerror', e => errs.push(e.message));
  page.on('dialog', async d => { try { await d.accept(); } catch (e) {} });
  let db = { order_status: {}, updated_at: 'T0' }; let hang = 0; let failFirst = 0; let emptyRows = 0; let patches = 0;
  await page.setRequestInterception(true);
  page.on('request', (req) => {
    const url = req.url();
    if (url.includes('supabase.co')) {
      if (req.method() === 'OPTIONS') { req.respond({ status: 204, headers: { ...CORS, 'Access-Control-Allow-Methods': 'GET,POST,PATCH,OPTIONS', 'Access-Control-Allow-Headers': '*' } }); return; }
      if (url.includes('/rest/v1/app_settings')) { req.respond({ status: 200, contentType: 'application/json', headers: CORS, body: '[{"value":{}}]' }); return; }
      if (url.includes('/auth/v1/token')) { req.respond({ status: 200, contentType: 'application/json', headers: CORS, body: JSON.stringify({ access_token: 'fake', refresh_token: 'fake', expires_in: 3600, token_type: 'bearer' }) }); return; }
      if (url.includes('/rest/v1/customers') && req.method() === 'GET' && url.includes('select=order_status')) {
        if (hang > 0) { hang--; return; } if (failFirst > 0) { failFirst--; req.abort(); return; } if (emptyRows > 0) { emptyRows--; req.respond({ status: 200, contentType: 'application/json', headers: CORS, body: '[]' }); return; }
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

  const hasXYZ = () => JSON.stringify((db.order_status.orderSnap || {}).docEdits || {}).includes('고침XYZ');
  const editSpace = (mark) => page.evaluate((mark) => { var list = Array.from(document.querySelectorAll('#pv-overlay [data-vendor] [contenteditable="true"]')); var e = list.find(x => !x.hasAttribute('data-ed') && /안방|고침XYZ/.test(x.innerText)); if (e) e.innerText = mark; return !!e; }, mark);
  // 준비: 정상으로 '안방(고침XYZ)'를 서버에 저장
  await open(); await wait(1500); await editSpace('안방(고침XYZ)'); await closePv(); await wait(1800);
  ok('0. (전제) 서버에 옛 고침이 저장됨', hasXYZ(), saved().slice(0, 200));

  // A) 불러오는 중(응답 없음)에 고치고 닫기
  hang = 1; const pA = patches; await open(); await wait(600);
  const found = await page.evaluate(() => Array.from(document.querySelectorAll('#pv-overlay [data-vendor] [contenteditable="true"]')).some(e => !e.hasAttribute('data-ed') && /안방/.test(e.innerText)));
  await editSpace('안방(다른고침QQ)'); await closePv(); await wait(1500);
  ok('A-0. (전제) 불러오는 중에도 칸을 고칠 수 있음', found);
  ok('A. 불러오는 중에 고치고 닫아도 서버의 옛 고침이 그대로 남음', hasXYZ() && patches === pA, 'patches+' + (patches - pA) + ' ' + saved().slice(0, 200));
  hang = 0; await wait(7000);

  // B) 첫 불러오기 실패 → 자동 재시도로 복원
  failFirst = 1; await open(); await wait(3500);
  const cB = await cells();
  ok('B. 첫 불러오기가 실패해도 자동 재시도로 옛 고침이 화면에 복원됨', cB.some(t => /고침XYZ/.test(t)), JSON.stringify(cB).slice(0, 200));
  await closePv(); await wait(1500);

  // C) 끝내 실패한 채 고치고 닫기
  failFirst = 3; const pC = patches; await open(); await wait(4500); failFirst = 0;
  await editSpace('안방(실패중고침ZZ)'); await closePv(); await wait(1500);
  ok('C. 불러오기가 끝내 실패한 채 고쳐 닫아도 서버의 옛 고침이 그대로 남음', hasXYZ() && patches === pC, 'patches+' + (patches - pC) + ' ' + saved().slice(0, 200));
  failFirst = 0;

  // D) 정상: 새로 고친 칸이 저장됨
  await open(); await wait(2000); await editSpace('안방(정상새고침NN)'); await closePv(); await wait(1800);
  ok('D. 정상일 때는 새로 고친 칸이 예전처럼 저장됨', /정상새고침NN/.test(saved()), saved().slice(0, 200));
  // F) 고객 번호가 있는데 서버가 빈 목록(행 안 보임)만 돌려주면 완료로 보지 않음(L2)
  emptyRows = 3; const pF = patches; const xyzBefore = hasXYZ(); await open(); await wait(4500); emptyRows = 0;
  await editSpace('안방(빈목록고침EE)'); await closePv(); await wait(1500);
  ok('F. 서버가 빈 목록만 돌려줘도(행 안 보임) 고친 칸을 서버에 쓰지 않음', patches === pF && xyzBefore === hasXYZ(), 'patches+' + (patches - pF));
  // G) 열 때 고객 번호가 없다가 나중에 생기면(M1) 서버 기록을 안 읽었으므로 저장하지 않음
  await page.evaluate(() => { window.__cid = window._estEditState.estSaveCustomerId; window._estEditState.estSaveCustomerId = null; });
  await open(); await wait(1500);
  await page.evaluate(() => { window._estEditState.estSaveCustomerId = window.__cid; });
  const pG = patches; await editSpace('안방(번호늦게생김GG)'); await closePv(); await wait(1500);
  ok('G. 열 때 없던 고객 번호가 나중에 생기면 고친 칸을 서버에 쓰지 않음', patches === pG, 'patches+' + (patches - pG));
  ok('E. 화면 오류 없음', errs.length === 0, errs.join(';'));
  await browser.close(); server.close && server.close();
  console.log(fail ? '❌ 실패 ' + fail + '건' : '✅ 모두 통과'); process.exit(fail ? 1 : 0);
})();
