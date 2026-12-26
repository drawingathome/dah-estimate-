// N-328 안1(2026-12-12, 선혜님 승인): 제작 발주서의 '원단정보' 칸을 고치면 발주 기록(orderSnap.production.lines[].i)에도 고친 글자가 들어가는지 확인(가짜 서버·가짜 고객).
//  A) 고친 원단정보가 발주완료 때 기록 i에 들어감  B) 안 고치면 i는 원래 값 그대로  C) 줄 수·원래 글자가 안 맞으면 건드리지 않음(단위)  D) '—'로 비우면 i가 빠짐  E) 화면 오류 없음
const path = require('path');
const { launchBrowser, startServer, setupValidSession } = require('./_helpers');
const CORS = { 'Access-Control-Allow-Origin': '*' };
let fail = 0; const ok = (l, c, d) => { console.log((c ? '✅ ' : '❌ ') + l + (c ? '' : ' — ' + (d || ''))); if (!c) fail++; };
setTimeout(() => { console.log('❌ 시간 초과'); process.exit(1); }, 170000);
(async () => {
  const port = 28752; const server = await startServer(path.resolve(__dirname, '..'), port); const browser = await launchBrowser();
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
    [['.pleat-type','나비주름형'],['.open-type','양개형'],['.hem-type','리드']].forEach(function(x){ tr.querySelector(x[0]).value = x[1]; });
    tr.querySelector('.mw').value = 200; calcCurtainRow(tr.querySelector('.mw')); tr.querySelector('.mh').value = 240; calcCurtainRow(tr.querySelector('.mh'));
    tr.querySelector('.cprice').value = 50000; calcCurtainRow(tr.querySelector('.cprice'));
    var dn = tr.querySelector('.c-display-name'); if (dn) dn.value = '시험커튼'; var f = tr.querySelector('.c-fabric'); if (f) f.value = 'AB-1001'; var v = tr.querySelector('.c-vendor'); if (v) v.value = '한솔';
    var y = tr.querySelector('.c-yardage'); if (y) y.value = '10마'; var rv = tr.querySelector('.c-rail-vendor'); if (rv) rv.value = '목성'; var dep = document.getElementById('deposit-input'); if (dep) { dep.value = '100000'; dep.dataset.depositSource = 'real'; }
  });
  const open = () => page.evaluate(() => { window._dahVendorListRaw = [{ name: '시험캔가공소', categories: ['production'] }, { name: '한솔', categories: ['fabric'] }, { name: '목성', categories: ['material'] }]; return printForVendor('production'); });
  const closePv = () => page.evaluate(() => { var o = document.getElementById('pv-overlay'); var b = o && Array.from(o.querySelectorAll('button')).find(x => /닫기/.test(x.textContent)); b && b.click(); });
  const clickDone = () => page.evaluate(() => { var o = document.getElementById('pv-overlay'); var b = o && Array.from(o.querySelectorAll('button')).find(x => /발주완료 표시/.test(x.textContent)); if (b) b.click(); return !!b; });
  const fiCell = () => page.evaluate(() => { var e = document.querySelector('#pv-overlay [data-vendor] [data-fi="1"]'); return e ? e.innerText.trim() : null; });
  const setFi = (t) => page.evaluate((t) => { var e = document.querySelector('#pv-overlay [data-vendor] [data-fi="1"]'); if (e) e.innerText = t; return !!e; }, t);
  const lineI = () => { const p = (db.order_status.orderSnap || {}).production; return p && p.lines && p.lines[0] ? p.lines[0].i : undefined; };

  // B) 안 고치고 발주완료 → i는 원래 값
  await open(); await wait(1800); const orig = await fiCell();
  ok('0. (전제) 원단정보 칸이 보임', !!orig && /시험캔가공소|한솔|AB-1001/.test(orig), String(orig));
  await clickDone(); await wait(300); await wait(2500);
  await closePv(); await wait(800);

  // A) 고치고 발주완료 → i에 고친 글자
  await open(); await wait(1800); await setFi('한솔 AB-1001 12마 (고침원단ZZ)'); await clickDone(); await wait(2500); const iA = lineI();
  ok('A. 고친 원단정보가 발주 기록 i에 들어감', iA === '한솔 AB-1001 12마 (고침원단ZZ)', JSON.stringify(iA));
  ok('A-2. 기록의 다른 칸(공간·거래처)은 그대로', (db.order_status.orderSnap.production.lines[0].s === '안방') && db.order_status.orderSnap.production.lines[0].v === '시험캔가공소', JSON.stringify(db.order_status.orderSnap.production.lines[0]));
  await closePv(); await wait(800);

  // D) '—'로 비우면 i가 빠짐
  await open(); await wait(1800); await setFi('—'); await clickDone(); await wait(2500); const lD = (db.order_status.orderSnap.production.lines[0]);
  ok('D. 원단정보를 \'—\'로 비우면 기록 i가 빠짐', !('i' in lD), JSON.stringify(lD));
  await closePv(); await wait(800);

  // C) 단위: 줄 수·원래 글자가 안 맞으면 건드리지 않음
  const unit = await page.evaluate(() => {
    var mk = () => ({ cats: { production: [{ s: 'a', v: 'V', i: '원래1' }, { s: 'b', v: 'V', i: '원래2' }] } });
    var r = {};
    var p1 = mk(); r.n1 = dahApplyEditedFabricInfo(p1, { V: [{ b: '원래1', v: '고침1' }] }); r.l1 = JSON.stringify(p1.cats.production.map(l => l.i)); // 줄 수 다름
    var p2 = mk(); r.n2 = dahApplyEditedFabricInfo(p2, { V: [{ b: '다른글자', v: '고침1' }, { b: '원래2', v: '원래2' }] }); r.l2 = JSON.stringify(p2.cats.production.map(l => l.i)); // 원래 글자 다름
    var p3 = mk(); r.n3 = dahApplyEditedFabricInfo(p3, { V: [{ b: '원래1', v: '원래1' }, { b: '원래2', v: '고침2' }] }); r.l3 = JSON.stringify(p3.cats.production.map(l => l.i)); // 정상
    var p4 = mk(); r.n4 = dahApplyEditedFabricInfo(p4, { W: [{ b: '원래1', v: 'x' }, { b: '원래2', v: 'y' }] }); r.l4 = JSON.stringify(p4.cats.production.map(l => l.i)); // 다른 발주처
    return r;
  });
  ok('C-1. 줄 수가 다르면 안 바꿈', unit.n1 === 0 && unit.l1 === '["원래1","원래2"]', JSON.stringify(unit));
  ok('C-2. 원래 글자가 기록과 다르면 안 바꿈', unit.n2 === 0 && unit.l2 === '["원래1","원래2"]', JSON.stringify(unit));
  ok('C-3. 맞으면 고친 칸만 바뀜', unit.n3 === 1 && unit.l3 === '["원래1","고침2"]', JSON.stringify(unit));
  ok('C-4. 다른 발주처 이름이면 안 바꿈', unit.n4 === 0 && unit.l4 === '["원래1","원래2"]', JSON.stringify(unit));
  ok('E. 화면 오류 없음', errs.length === 0, errs.join(';'));
  await browser.close(); server.close && server.close();
  console.log(fail ? '❌ 실패 ' + fail + '건' : '✅ 모두 통과'); process.exit(fail ? 1 : 0);
})();
