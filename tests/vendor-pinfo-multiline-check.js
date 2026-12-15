// N-346(2026-12-15, 선혜님 실사용: 업체↵제품명↵마수 줄바꿈으로 적으면 원단량이 '21710.2마'처럼 붙어 저장됨): 줄바꿈 입력을 정확히 읽고 원단명·마수를 견적서에 되돌려 쓰며 다시 열어도 그대로 보이는지. N-342 시험 틀 재사용.
// (옛 설명) N-342: 제작 발주서 원단정보 칸 끝 'N마'를 고치면 견적서 원단량·원단 발주서 마수에 같이 반영 — 이 시험은 N-328 시험 틀을 재사용.
// (옛 N-328 설명) N-328 안1(2026-12-12, 선혜님 승인): 제작 발주서의 '원단정보' 칸을 고치면 발주 기록(orderSnap.production.lines[].i)에도 고친 글자가 들어가는지 확인(가짜 서버·가짜 고객).
//  A) 고친 원단정보가 발주완료 때 기록 i에 들어감  B) 안 고치면 i는 원래 값 그대로  C) 줄 수·원래 글자가 안 맞으면 건드리지 않음(단위)  D) '—'로 비우면 i가 빠짐  E) 화면 오류 없음
const path = require('path');
const { launchBrowser, startServer, setupValidSession } = require('./_helpers');
const CORS = { 'Access-Control-Allow-Origin': '*' };
let fail = 0; const ok = (l, c, d) => { console.log((c ? '✅ ' : '❌ ') + l + (c ? '' : ' — ' + (d || ''))); if (!c) fail++; };
setTimeout(() => { console.log("timeout"); process.exit(1); }, 150000);
(async () => {
  const port = 28763; const server = await startServer(require('path').join(__dirname, '..'), port); const browser = await launchBrowser();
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
  // G 줄바꿈으로 적기: 거래처 한솔 / 원단명 'SRB-08 KR217' / 마수 10.2마 (세 줄)
  await page.evaluate(() => { var tr = document.querySelector('.row-curtain'); tr.querySelector('.c-yardage').value = '10마'; tr.querySelector('.c-fabric').value = 'AB-1001'; });
  const code = () => page.evaluate(() => document.querySelector('.row-curtain .c-fabric').value);
  const norm = (t) => String(t || '').replace(/\s+/g, ' ').trim();
  await openCat('production'); await wait(1800);
  await setCell('[data-fi="1"]', '한솔\nSRB-08 KR217\n10.2마');
  ok('G1 견적서 원단량 10.2마(21710.2마로 붙지 않음)', (await yard()) === '10.2마', await yard());
  ok('G2 견적서 원단코드 SRB-08 KR217', (await code()) === 'SRB-08 KR217', await code());
  await done(); await closePv(); await wait(500);
  await openCat('fabric'); await wait(1800);
  const ft = await page.evaluate(() => { var n = document.querySelector('#pv-overlay td[data-ed="fname"]'); var q = document.querySelector('#pv-overlay td[data-ed="fqty"]'); return { n: n && n.innerText.trim(), q: q && q.innerText.trim() }; });
  ok('G3 원단 발주서에도 원단명·마수가 나옴', /SRB-08 KR217/.test(ft.n || '') && /^10\.2마/.test(ft.q || ''), JSON.stringify(ft));
  await closePv(); await wait(500);
  await openCat('production'); await wait(2500);
  ok('G4 다시 열어도 적은 글자 그대로', norm(await fiNow()) === '한솔 SRB-08 KR217 10.2마', await fiNow());
  // H 업체 이름이 다르게 시작하면 원단명은 건드리지 않고 마수만 반영
  await setCell('[data-fi="1"]', '다른업체 아무개 12마');
  ok('H1 업체가 다르면 원단코드는 그대로', (await code()) === 'SRB-08 KR217', await code());
  ok('H2 마수는 12마로 반영', (await yard()) === '12마', await yard());
  // I 쌍둥이(N-347): 원단 발주서 원단명·마수 칸도 줄바꿈으로 적으면 줄 사이가 붙지 않아야 함
  await closePv(); await wait(500);
  await page.evaluate(() => { var tr = document.querySelector('.row-curtain'); tr.querySelector('.c-yardage').value = '10마'; tr.querySelector('.c-fabric').value = 'AB-1001'; });
  await openCat('fabric'); await wait(1800);
  await setCell('td[data-ed="fname"]', 'KR217\n베이지');
  ok('I1 원단 발주서 원단명 줄바꿈이 붙지 않음(KR217 베이지)', (await code()) === 'KR217 베이지', await code());
  await setCell('td[data-ed="fqty"]', '12\n마');
  ok('I2 원단 발주서 마수 줄바꿈도 공백으로(12 마)', (await yard()) === '12 마', await yard());
  ok('페이지 오류 없음', errs.length === 0, errs.join('|'));
  await browser.close(); server.kill && server.kill();
  console.log(fail ? ('❌ 실패 ' + fail) : '✅ 전부 통과'); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
