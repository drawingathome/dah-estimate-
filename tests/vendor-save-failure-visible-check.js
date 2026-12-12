// N-326·N-327(2026-12-12, 독립 검수): 발주서 저장이 서버에서 거절·실패해도 화면에 아무 말이 없고, 발주완료는 응답 전에 '완료 처리됨'이 뜨고,
//  서버 조회가 실패해도 잠금 없이 덮어쓸 수 있고, 고침 건수가 줄어드는 저장이 확인 없이 나가던 문제의 보호 시험(가짜 서버·가짜 고객).
//  S1) 저장이 500으로 거절되면 화면에 '반영되지 않았어요' 안내  S2) 네트워크 실패도 같은 안내  S3) 저장 직전 서버 조회가 실패하면 저장 요청을 보내지 않고 안내
//  S4) 발주완료 표시는 서버 응답 뒤에만 '완료 처리됨' (실패하면 다시 누를 수 있음)  S5) 고침 건수가 줄면 확인창, 취소하면 서버 값 유지  D) 정상 저장은 예전처럼 됨
const path = require('path');
const { launchBrowser, startServer, setupValidSession } = require('./_helpers');
const CORS = { 'Access-Control-Allow-Origin': '*' };
let fail = 0; const ok = (l, c, d) => { console.log((c ? '✅ ' : '❌ ') + l + (c ? '' : ' — ' + (d || ''))); if (!c) fail++; };
setTimeout(() => { console.log('❌ 시간 초과'); process.exit(1); }, 170000);
(async () => {
  const port = 28744; const server = await startServer(path.resolve(__dirname, '..'), port); const browser = await launchBrowser();
  const page = await browser.newPage(); const errs = []; page.on('pageerror', e => errs.push(e.message));
  const dialogs = []; let shrinkAnswer = true; page.on('dialog', async d => { dialogs.push(d.message()); try { if (/줄어/.test(d.message()) && !shrinkAnswer) await d.dismiss(); else await d.accept(); } catch (e) {} });
  let db = { order_status: {}, updated_at: 'T0' }; let hang = 0; let failFirst = 0; let emptyRows = 0; let patches = 0; let patchMode = 'ok'; let patchDelay = 0; let getUpdMode = 'ok';
  await page.setRequestInterception(true);
  page.on('request', (req) => {
    const url = req.url();
    if (url.includes('supabase.co')) {
      if (req.method() === 'OPTIONS') { req.respond({ status: 204, headers: { ...CORS, 'Access-Control-Allow-Methods': 'GET,POST,PATCH,OPTIONS', 'Access-Control-Allow-Headers': '*' } }); return; }
      if (url.includes('/rest/v1/app_settings')) { req.respond({ status: 200, contentType: 'application/json', headers: CORS, body: '[{"value":{}}]' }); return; }
      if (url.includes('/auth/v1/token')) { req.respond({ status: 200, contentType: 'application/json', headers: CORS, body: JSON.stringify({ access_token: 'fake', refresh_token: 'fake', expires_in: 3600, token_type: 'bearer' }) }); return; }
      if (url.includes('/rest/v1/customers') && req.method() === 'GET' && url.includes('select=order_status,updated_at') && getUpdMode === 'bad') { req.respond({ status: 401, contentType: 'application/json', headers: CORS, body: '{"message":"JWT expired"}' }); return; }
      if (url.includes('/rest/v1/customers') && req.method() === 'GET' && url.includes('select=order_status')) {
        if (hang > 0) { hang--; return; } if (failFirst > 0) { failFirst--; req.abort(); return; } if (emptyRows > 0) { emptyRows--; req.respond({ status: 200, contentType: 'application/json', headers: CORS, body: '[]' }); return; }
        req.respond({ status: 200, contentType: 'application/json', headers: CORS, body: JSON.stringify([{ order_status: db.order_status, updated_at: db.updated_at }]) }); return;
      }
      if (url.includes('/rest/v1/customers') && req.method() === 'PATCH') {
        patches++; const body = JSON.parse(req.postData() || '{}'); if (patchMode === 'abort') { req.abort(); return; } if (patchMode === '500') { req.respond({ status: 500, contentType: 'application/json', headers: CORS, body: '{"message":"err"}' }); return; } if (patchDelay) { setTimeout(() => { if (body.order_status) { db.order_status = body.order_status; db.updated_at = 'T' + patches; } req.respond({ status: 200, contentType: 'application/json', headers: CORS, body: JSON.stringify([{ id: 374, order_status: db.order_status, updated_at: db.updated_at }]) }); }, patchDelay); return; }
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
    document.getElementById('c-name').value = '시험고객'; document.getElementById('c-name').dataset.saved = '1'; document.getElementById('c-phone').value = '010-0000-0000';
    document.getElementById('c-addr').value = '서울 시험구 시험로 1'; document.getElementById('c-region').value = '서울';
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

  const bodyText = () => page.evaluate(() => document.body.innerText);
  const clearToasts = () => page.evaluate(() => { var t = document.getElementById('toast'); if (t) t.textContent = ''; var p = document.getElementById('pv-saved-toast'); if (p) p.remove(); });
  const hasMsg = async (re) => re.test(await bodyText());
  // 준비: 정상으로 '안방(고침XYZ)'를 서버에 저장
  await open(); await wait(1500); await editSpace('안방(고침XYZ)'); await closePv(); await wait(1800);
  ok('0. (전제) 서버에 고침이 저장됨', hasXYZ(), saved().slice(0, 200));

  // S1) 저장이 500으로 거절됨
  patchMode = '500'; await open(); await wait(1800); await editSpace('안방(거절시험1)'); await clearToasts(); await closePv(); await wait(1800);
  ok('S1. 저장이 서버에서 거절되면 화면에 \'반영되지 않았어요\' 안내가 뜸', await hasMsg(/반영되지 않았어요/), (await bodyText()).slice(-200));
  patchMode = 'ok';

  // S2) 네트워크 실패
  patchMode = 'abort'; await open(); await wait(1800); await editSpace('안방(거절시험2)'); await clearToasts(); await closePv(); await wait(1800);
  ok('S2. 저장 요청이 네트워크로 실패해도 같은 안내가 뜸', await hasMsg(/반영되지 않았어요/), (await bodyText()).slice(-200));
  patchMode = 'ok';

  // S3) 저장 직전 서버 조회가 실패(401) → 저장 요청 0건 + 안내
  getUpdMode = 'bad'; const pS3 = patches; const before3 = saved(); await open(); await wait(1800); await editSpace('안방(조회실패시험3)'); await clearToasts(); await closePv(); await wait(1800);
  ok('S3-a. 저장 직전 서버 조회가 실패하면 저장 요청을 보내지 않음(서버 값 그대로)', patches === pS3 && saved() === before3, 'patches+' + (patches - pS3));
  ok('S3-b. 그때 화면에 \'읽지 못해 저장하지 않았어요\' 안내가 뜸', await hasMsg(/읽지 못해 저장하지 않았어요/), (await bodyText()).slice(-200));
  getUpdMode = 'ok';

  // S4) 발주완료 표시는 서버 응답 뒤에만 '완료 처리됨'
  const clickDone = () => page.evaluate(() => { var o = document.getElementById('pv-overlay'); var b = o && Array.from(o.querySelectorAll('button')).find(x => /발주완료 표시|완료 처리됨|저장 중/.test(x.textContent)); if (b) b.click(); return !!b; });
  const doneText = () => page.evaluate(() => { var o = document.getElementById('pv-overlay'); var b = o && Array.from(o.querySelectorAll('button')).find(x => /발주완료 표시|완료 처리됨|저장 중/.test(x.textContent)); return b ? { t: b.textContent.trim(), d: b.disabled } : null; });
  patchDelay = 1500; await open(); await wait(1800); await clickDone(); await wait(400);
  const mid = await doneText();
  ok('S4-a. 서버 응답 전에는 \'완료 처리됨\'이 뜨지 않음', !!mid && !/완료 처리됨/.test(mid.t), JSON.stringify(mid));
  await wait(2500); const end = await doneText();
  ok('S4-b. 서버가 저장하면 \'완료 처리됨\'으로 바뀜', !!end && /완료 처리됨/.test(end.t), JSON.stringify(end));
  await closePv(); await wait(500); patchDelay = 0;
  patchMode = '500'; await open(); await wait(1800); await clearToasts(); await clickDone(); await wait(2500);
  const failEnd = await doneText();
  ok('S4-c. 저장이 거절되면 \'완료 처리됨\'이 아니고 다시 누를 수 있음', !!failEnd && !/완료 처리됨/.test(failEnd.t) && failEnd.d === false, JSON.stringify(failEnd));
  ok('S4-d. 그때 \'반영되지 않았어요\' 안내가 뜸', await hasMsg(/반영되지 않았어요/), (await bodyText()).slice(-200));
  patchMode = 'ok'; await closePv(); await wait(500);

  // S5) 고침 건수가 줄어드는 저장은 확인을 받고, 취소하면 서버 값 유지
  patchMode = 'ok'; patchDelay = 0; getUpdMode = 'ok'; await open(); await wait(1800); await editSpace('안방(고침XYZ)'); await closePv(); await wait(1800); // S5 준비: 앞 시험 결과와 상관없이 서버에 고침 1건을 정상으로 저장
  ok('S5-준비. 서버에 고침이 있음', hasXYZ(), saved().slice(0, 160));
  await open(); await wait(1800);
  const reverted = await page.evaluate(() => { var list = Array.from(document.querySelectorAll('#pv-overlay [data-vendor] [contenteditable="true"]')); var e = list.find(x => /고침XYZ/.test(x.innerText)); if (!e || typeof e._pvBase !== 'string') return false; e.innerText = e._pvBase; return true; });
  ok('S5-0. (전제) 복원된 고친 칸을 원래 글자로 되돌림', reverted);
  shrinkAnswer = false; dialogs.length = 0; const pS5 = patches; await closePv(); await wait(1800);
  ok('S5-a. 고침이 줄어드는 저장은 확인창이 뜸', dialogs.some(m => /줄어/.test(m)), JSON.stringify(dialogs).slice(0, 200));
  ok('S5-b. 확인창을 취소하면 서버의 고침이 그대로 남음', hasXYZ() && patches === pS5, 'patches+' + (patches - pS5));
  shrinkAnswer = true;

  // D) 정상 저장은 예전처럼 됨(안내 없음)
  await open(); await wait(1800); await editSpace('안방(정상새고침NN)'); await clearToasts(); await closePv(); await wait(1800);
  ok('D-a. 정상일 때는 새로 고친 칸이 저장됨', /정상새고침NN/.test(saved()), saved().slice(0, 200));
  ok('D-b. 정상 저장에는 실패 안내가 뜨지 않음', !(await hasMsg(/반영되지 않았어요|읽지 못해 저장하지 않았어요/)));
  ok('E. 화면 오류 없음', errs.length === 0, errs.join(';'));
  await browser.close(); server.close && server.close();
  console.log(fail ? '❌ 실패 ' + fail + '건' : '✅ 모두 통과'); process.exit(fail ? 1 : 0);
})();
