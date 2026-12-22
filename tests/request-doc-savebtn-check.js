// N-416: 실측·시공 의뢰서 미리보기의 '💾 저장' 단추 — 인쇄 창 없이 저장만(가짜 서버, 운영 확인 아님)
//  1) 저장 단추가 있고 누르면 인쇄 창(openPdfModal)이 열리지 않음
//  2) 드라이브 보관·'실측 의뢰 완료' 기록·고친 내용이 서버에 저장됨
//  3) 서버가 받은 뒤에만 '저장됐어요' 안내, 미리보기는 열린 채 유지
//  4) 인쇄/PDF 단추는 그대로 저장+인쇄 창
const path = require('path');
const { launchBrowser, startServer, setupValidSession } = require('./_helpers');
const CORS = { 'Access-Control-Allow-Origin': '*' };
let fail = 0; const ok = (l, c, d) => { console.log((c ? '✅ ' : '❌ ') + l + (c ? '' : ' — ' + (d || ''))); if (!c) fail++; };
setTimeout(() => { console.log('❌ 시간 초과'); process.exit(1); }, 150000);
(async () => {
  const port = 28751; const server = await startServer(path.resolve(__dirname, '..'), port); const browser = await launchBrowser();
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
    document.getElementById('c-name').value = '권재호'; document.getElementById('c-name').dataset.saved = '1'; /* 2026-12-07 N-256: 이미 저장된 견적서 상태에서 시작 */ document.getElementById('c-phone').value = '010-8914-1991';
    document.getElementById('c-addr').value = '서울 강남구 도산대로85길 52'; document.getElementById('c-region').value = '서울';
    document.getElementById('c-measure').value = '2026-12-02';
    var tr = document.querySelector('.row-curtain'); tr.querySelector('.space-inp').value = '안방';
    tr.querySelector('.mw').value = 200; calcCurtainRow(tr.querySelector('.mw')); tr.querySelector('.mh').value = 240; calcCurtainRow(tr.querySelector('.mh'));
    tr.querySelector('.cprice').value = 50000; calcCurtainRow(tr.querySelector('.cprice'));
  });
  const edited = () => page.evaluate(() => { var e = document.getElementById('pv-request-editable'); return e ? e.innerText : null; });
  await page.evaluate(() => { window.__pdf = 0; window.__drive = []; window.__toast = []; window.openPdfModal = function () { window.__pdf++; }; window.saveDocumentToDrive = function () { window.__drive.push(Array.from(arguments).slice(0, 3).join('|')); }; window.showToast = function (m) { window.__toast.push(String(m)); }; });
  await page.evaluate(() => printRequest('measure', true)); await wait(1200);
  ok('0. 미리보기가 열림', /안방/.test(await edited() || ''));
  const hasBtn = await page.evaluate(() => !!document.getElementById('pv-request-save-btn'));
  ok('1. 미리보기 위쪽에 "💾 저장" 단추가 있음', hasBtn);
  const printHidden = await page.evaluate(() => { var o = document.getElementById('pv-overlay'); var b = Array.from(o.querySelectorAll('button')).find(x => /인쇄/.test(x.textContent)); return !!b && getComputedStyle(b).display === 'none'; });
  ok('1b. 인쇄 / PDF 저장 단추는 화면에서 숨겨짐', printHidden);
  await page.evaluate(() => { var e = document.getElementById('pv-request-editable'); e.innerHTML += '<div>고친내용XYZ</div>'; document.getElementById('pv-request-save-btn').click(); });
  await wait(1800);
  const st = await page.evaluate(() => ({ pdf: window.__pdf, drive: window.__drive, toast: window.__toast, open: !!document.getElementById('pv-overlay') }));
  ok('2. 저장 단추는 인쇄 창을 열지 않음', st.pdf === 0, JSON.stringify(st));
  ok('3. 드라이브 보관이 호출됨', st.drive.length === 1 && /실측시공/.test(st.drive[0]), JSON.stringify(st));
  ok('4. 서버에 "실측 의뢰 완료" 기록과 고친 내용이 저장됨', !!(db.order_status.measure && db.order_status.measure.done) && /고친내용XYZ/.test((((db.order_status.orderSnap || {}).request || {}).measure || {}).edited || ''), JSON.stringify(db.order_status).slice(0, 300));
  ok('5. 서버가 받은 뒤 "저장됐어요" 안내가 뜸', st.toast.some(m => /저장됐어요/.test(m)), JSON.stringify(st.toast));
  ok('6. 저장 뒤에도 미리보기는 열려 있음', st.open);
  await page.evaluate(() => { var o = document.getElementById('pv-overlay'); var b = Array.from(o.querySelectorAll('button')).find(x => /인쇄/.test(x.textContent)); b.click(); }); await wait(800);
  const st2 = await page.evaluate(() => ({ pdf: window.__pdf, drive: window.__drive.length }));
  ok('7. 숨겨진 인쇄/PDF 단추 코드는 그대로 저장하고 인쇄 창을 엶(복원 대비)', st2.pdf === 1 && st2.drive === 2, JSON.stringify(st2));
  ok('8. 화면 오류 없음', errs.length === 0, errs.join(';'));
  await browser.close(); server.close && server.close();
  console.log(fail ? '❌ 실패 ' + fail + '건' : '✅ 모두 통과'); process.exit(fail ? 1 : 0);
})();
