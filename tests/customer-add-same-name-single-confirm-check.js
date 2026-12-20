// tests/customer-add-same-name-single-confirm-check.js
// 2026-12-20(N-384, 선혜님 iPad 사진·'예'): 대시보드 '고객 추가'에서 같은 이름·다른 연락처 고객을 등록할 때
// 확인창이 연달아 2번 뜨던 것(① "같은 이름의 고객이 있어요" — 연락처 없음, ② "이름의 다른 고객이 이미 있습니다(연락처: …)")을 ②만 1번 뜨게 함.
//  A) 같은 이름·다른 연락처: 확인창 1번(연락처 표시), 확인하면 새 고객 1건 등록
//  B) 같은 이름·다른 연락처에서 취소하면 등록 안 됨
//  C) [회귀 방지] 같은 연락처(다른 이름)는 예전처럼 "이미 등록된 연락처예요" 확인이 계속 뜸
const { launchBrowser, startServer, loginAs } = require('./_helpers');
const path = require('path');
const CORS = { 'Access-Control-Allow-Origin': '*' };
const json = (o) => JSON.stringify(o);

async function scenario(idx, name, phone, accept, editName) {
  const dir = path.resolve(__dirname, '..');
  const port = 30800 + idx;
  const server = await startServer(dir, port);
  const browser = await launchBrowser();
  const page = await browser.newPage();
  const rec = { reqs: [], dialogs: [], errs: [] };
  page.on('pageerror', e => rec.errs.push(e.message));
  page.on('dialog', async d => { rec.dialogs.push(d.message()); try { accept ? await d.accept() : await d.dismiss(); } catch (e) {} });
  await page.setRequestInterception(true);
  page.on('request', (req) => {
    const url = req.url(); const method = req.method();
    if (!url.includes('supabase.co')) { if (url.startsWith('http://localhost') || url.startsWith('http://127.0.0.1')) req.continue(); else req.abort(); return; }
    if (method === 'OPTIONS') { req.respond({ status: 204, headers: { ...CORS, 'Access-Control-Allow-Methods': 'GET,POST,PATCH,DELETE,OPTIONS', 'Access-Control-Allow-Headers': '*' } }); return; }
    const p = new URL(url).pathname + new URL(url).search;
    if (p.includes('/rest/v1/app_settings')) { req.respond({ status: 200, contentType: 'application/json', headers: CORS, body: '[]' }); return; }
    let body = null; try { body = JSON.parse(req.postData() || 'null'); } catch (e) {}
    if (p.includes('rpc/check_phone_duplicate')) { req.respond({ status: 200, contentType: 'application/json', headers: CORS, body: json([]) }); return; }
    if (p.includes('/rest/v1/customers')) { rec.reqs.push({ method, p, body }); req.respond({ status: method === 'POST' ? 201 : 200, contentType: 'application/json', headers: CORS, body: json([{ id: 777, ...(body || {}) }]) }); return; }
    req.respond({ status: 200, contentType: 'application/json', headers: CORS, body: '[]' });
  });
  await page.goto(`http://localhost:${port}/dah-dashboard.html`, { waitUntil: 'domcontentloaded', timeout: 15000 });
  await new Promise(r => setTimeout(r, 700));
  await loginAs(page, 'master');
  await page.evaluate(() => {
    localStorage.setItem('dah_settings', JSON.stringify({ account: '123-456-789', holder: '선혜' }));
    saveCustomers([{ id: 702, memo: '', date: '2026-10-02', clientName: '수정대상', phone: '010-1111-2222', stage: '상담', staffName: '마스터', price: 0, performanceRevenue: 0, depositAmount: 0, balanceAmount: 0, visitCount: 1 }, { id: 701, memo: '', date: '2026-10-01', clientName: '시험동명', phone: '010-7408-0031', stage: '상담', staffName: '마스터', price: 0, performanceRevenue: 0, depositAmount: 0, balanceAmount: 0, visitCount: 1 }]);
  });
  const setNative = (id, v) => page.evaluate((id, v) => { const el = document.getElementById(id); const proto = window.HTMLInputElement.prototype; Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); }, id, v);
  await page.evaluate((en) => { if (en) { editingCustomerId = 702; openAdd(en); } else openAdd(); }, editName || null);
  await new Promise(r => setTimeout(r, 250));
  await setNative('add-name', name);
  await setNative('add-phone', phone);
  await page.click('#add-save-btn');
  await new Promise(r => setTimeout(r, 900));
  await browser.close(); server.kill();
  return rec;
}

(async () => {
  const log = []; const ok = (l, c, d) => log.push((c ? '✅ ' : '❌ ') + l + (d !== undefined && !c ? ' — ' + JSON.stringify(d) : ''));
  const A = await scenario(1, '시험동명', '01099990001', true);
  ok('A1. 같은 이름·다른 연락처: 확인창이 1번만 뜸', A.dialogs.length === 1, A.dialogs);
  ok('A2. 그 창에 기존 고객의 연락처가 보임', A.dialogs.length === 1 && A.dialogs[0].indexOf('010-7408-0031') !== -1, A.dialogs);
  ok('A3. 정보 없는 옛 창("같은 이름의 고객이 있어요")은 안 뜸', !A.dialogs.some(d => d.indexOf('같은 이름의 고객이 있어요') !== -1), A.dialogs);
  ok('A4. 확인하면 새 고객 1건 등록(POST 1건)', A.reqs.filter(r => r.method === 'POST').length === 1, A.reqs);
  ok('A5. 화면 오류 없음', A.errs.length === 0, A.errs);
  const B = await scenario(2, '시험동명', '01099990002', false);
  ok('B1. 취소하면 등록 안 됨(POST 0건)', B.reqs.filter(r => r.method === 'POST').length === 0, B.reqs);
  ok('B2. 취소 경로에서도 확인창은 1번뿐', B.dialogs.length === 1, B.dialogs);
  const C = await scenario(3, '다른이름', '01074080031', true);
  ok('C1. [회귀 방지] 같은 연락처(다른 이름)는 "이미 등록된 연락처예요" 확인이 계속 뜸', C.dialogs.some(d => d.indexOf('이미 등록된 연락처') !== -1), C.dialogs);
  const D = await scenario(4, '시험동명', '01033334444', true, '수정대상');
  ok('D1. [회귀 방지] 고객 정보 수정에서 이름을 다른 고객과 같게 바꾸면 "같은 이름의 고객이 있어요" 확인이 계속 뜸', D.dialogs.some(d => d.indexOf('같은 이름의 고객이 있어요') !== -1), D.dialogs);
  log.forEach(l => console.log(l));
  const f = log.filter(l => l.startsWith('❌')).length;
  console.log(f === 0 ? '\n전체 통과' : '\n실패 ' + f + '건');
  process.exit(f === 0 ? 0 : 1);
})();
