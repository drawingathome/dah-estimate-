// N-342(2026-12-15, 선혜님 승인): 제작 발주서 원단정보 칸 끝 'N마'를 고치면 견적서 원단량·원단 발주서 마수에 같이 반영 — 이 시험은 N-328 시험 틀을 재사용.
// (옛 N-328 설명) N-328 안1(2026-12-12, 선혜님 승인): 제작 발주서의 '원단정보' 칸을 고치면 발주 기록(orderSnap.production.lines[].i)에도 고친 글자가 들어가는지 확인(가짜 서버·가짜 고객).
//  A) 고친 원단정보가 발주완료 때 기록 i에 들어감  B) 안 고치면 i는 원래 값 그대로  C) 줄 수·원래 글자가 안 맞으면 건드리지 않음(단위)  D) '—'로 비우면 i가 빠짐  E) 화면 오류 없음
const path = require('path');
const { launchBrowser, startServer, setupValidSession } = require('/home/claude/dah-estimate-/tests/_helpers');
const CORS = { 'Access-Control-Allow-Origin': '*' };
let fail = 0; const ok = (l, c, d) => { console.log((c ? '✅ ' : '❌ ') + l + (c ? '' : ' — ' + (d || ''))); if (!c) fail++; };
setTimeout(() => { console.log("timeout"); process.exit(1); }, 150000);
(async () => {
  const port = 28761; const server = await startServer('/home/claude/dah-estimate-', port); const browser = await launchBrowser();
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
    var dn = tr.querySelector('.c-display-name'); if (dn) dn.value = '시험커튼'; var f = tr.querySelector('.c-fabric'); if (f) f.value = 'AB-1001'; var v = tr.querySelector('.c-vendor'); if (v) v.value = '한솔';
    var y = tr.querySelector('.c-yardage'); if (y) y.value = '10마'; var rv = tr.querySelector('.c-rail-vendor'); if (rv) rv.value = '목성'; var dep = document.getElementById('deposit-input'); if (dep) { dep.value = '100000'; dep.dataset.depositSource = 'real'; }
  });
  const open = () => page.evaluate(() => { window._dahVendorListRaw = [{ name: '시험캔가공소', categories: ['production'] }, { name: '한솔', categories: ['fabric'] }, { name: '목성', categories: ['material'] }]; return printForVendor('production'); });
  const closePv = () => page.evaluate(() => { var o = document.getElementById('pv-overlay'); var b = o && Array.from(o.querySelectorAll('button')).find(x => /닫기/.test(x.textContent)); b && b.click(); });
  const clickDone = () => page.evaluate(() => { var o = document.getElementById('pv-overlay'); var b = o && Array.from(o.querySelectorAll('button')).find(x => /발주완료 표시/.test(x.textContent)); if (b) b.click(); return !!b; });
  const fiCell = () => page.evaluate(() => { var e = document.querySelector('#pv-overlay [data-vendor] [data-fi="1"]'); return e ? e.innerText.trim() : null; });
  const setFi = (t) => page.evaluate((t) => { var e = document.querySelector('#pv-overlay [data-vendor] [data-fi="1"]'); if (e) e.innerText = t; return !!e; }, t);
  const lineI = () => { const p = (db.order_status.orderSnap || {}).production; return p && p.lines && p.lines[0] ? p.lines[0].i : undefined; };


  const openCat = (cat) => page.evaluate((cat) => { window._dahVendorListRaw = [{ name: '시험캔가공소', categories: ['production'] }, { name: '한솔', categories: ['fabric'] }, { name: '목성', categories: ['material'] }]; return printForVendor(cat); }, cat);
  const texts = () => page.evaluate(() => { var o = document.getElementById('pv-overlay'); if(!o) return null; var fi = o.querySelector('[data-fi="1"]'); var q = o.querySelector('td[data-ed="fqty"]'); return { fi: fi && fi.innerText.trim(), fqty: q && q.innerText.trim(), srcY: document.querySelector('.row-curtain .c-yardage').value }; });
  const setCell = (sel, t) => page.evaluate((sel, t) => { var e = document.querySelector('#pv-overlay ' + sel); if (!e) return false; e.innerText = t; e.dispatchEvent(new Event('focusout', { bubbles: true })); return true; }, sel, t);
  const done = async () => { await clickDone(); await wait(2800); };
  const yard = () => page.evaluate(() => document.querySelector('.row-curtain .c-yardage').value);
  const fiNow = () => page.evaluate(() => { var e = document.querySelector('#pv-overlay [data-fi="1"]'); return e && e.innerText.trim(); });
  const yellow = () => page.evaluate(() => !!document.querySelector('#pv-overlay td[data-diff]'));
  // A 제작 발주서에서 끝 마수 고침 → 견적서 원단량 즉시 반영
  await openCat('production'); await wait(1800);
  ok('A0 처음 원단정보 끝 10마', /10마$/.test(await fiNow()||''), await fiNow());
  await setCell('[data-fi="1"]', '한솔 AB-1001 15마');
  ok('A1 견적서 원단량 15마로 반영', (await yard()) === '15마', await yard());
  await done(); await closePv(); await wait(500);
  // B 원단 발주서 다시 열면 마수 15마
  await openCat('fabric'); await wait(1800);
  ok('B1 원단 발주서 마수 15마', /^15마/.test(await page.evaluate(() => { var q = document.querySelector('#pv-overlay td[data-ed="fqty"]'); return q && q.innerText.trim(); }) || ''));
  await closePv(); await wait(500);
  // C 끝이 숫자+마가 아닌 메모만 고침 → 견적서 원단량 그대로, 노란 표시 없음
  await openCat('production'); await wait(1800);
  await setCell('[data-fi="1"]', '한솔 AB-1001 15마 급하게');
  ok('C1 메모만 고치면 원단량 그대로 15마', (await yard()) === '15마', await yard());
  ok('C2 메모만 고치면 노란 표시 없음', !(await yellow()));
  // D 그 사이 견적서 원단량이 바뀌면 덮어쓰지 않고 노랗게
  await page.evaluate(() => { document.querySelector('.row-curtain .c-yardage').value = '20마'; });
  await setCell('[data-fi="1"]', '한솔 AB-1001 18마');
  ok('D1 견적서 값이 바뀐 뒤엔 덮어쓰지 않음(20마)', (await yard()) === '20마', await yard());
  ok('D2 노란 표시', await yellow());
  // E 원단 발주서 쪽 정방향은 그대로(회귀)
  await closePv(); await wait(500);
  await page.evaluate(() => { document.querySelector('.row-curtain .c-yardage').value = '10마'; });
  await openCat('fabric'); await wait(1800);
  await setCell('td[data-ed="fqty"]', '12마');
  ok('E1 정방향 원단→견적서 12마', (await yard()) === '12마', await yard());
  ok('페이지 오류 없음', errs.length === 0, errs.join('|'));
  await browser.close(); server.kill && server.kill();
  console.log(fail ? ('❌ 실패 ' + fail) : '✅ 전부 통과'); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
