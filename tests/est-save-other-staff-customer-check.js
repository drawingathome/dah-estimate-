// tests/est-save-other-staff-customer-check.js
// 2026-12-20 N-404 (선혜님 'B-전체': 실장도 다른 담당자 고객을 DB에서 읽게 됨): 견적서 앱이 '같은 이름·번호 고객'을 찾아 이어 저장할 때
// 예전엔 DB 조회 규칙이 남의 고객을 걸러 줬다. 이제는 앱이 직접 '내 담당·미배정·마스터'만 이어 저장 대상으로 인정해야 한다.
//  D) 실장 + 조회 결과가 다른 담당자 고객 → 그 고객에 이어 저장(PATCH)·견적서 연결을 하지 않는다(안내만)
//  E) 실장 + 내 담당 고객 / F) 실장 + 미배정 고객 → 예전처럼 이어 저장  G) 마스터 + 다른 담당 고객 → 예전 그대로 이어 저장
//  H) 새 번호 확인(RPC) 경로: 실장 + 남의 고객이면 '이미 ○○ 담당' 확인창, 내 고객이면 확인창 없이 이어 저장
const path = require('path');
const { launchBrowser, startServer, setupValidSession } = require('./_helpers');
const H = { 'Access-Control-Allow-Origin': '*' };
const J = (req, status, body) => req.respond({ status, contentType: 'application/json', headers: H, body: JSON.stringify(body) });
let fail = 0; const ok = (l, c, d) => { console.log((c ? '✅ ' : '❌ ') + l + (c ? '' : ' — ' + (d || ''))); if (!c) fail++; };
setTimeout(() => { console.log('❌ 시간 초과'); process.exit(1); }, 90000);
(async () => {
  const dir = path.resolve(__dirname, '..'); const port = 28679;
  const server = await startServer(dir, port); const browser = await launchBrowser();
  async function scenario(visibleRows, opt) {
    opt = opt || {}; const dialogs = [];
    const page = await browser.newPage(); const errs = []; page.on('pageerror', e => errs.push(e.message));
    page.on('dialog', async d => { dialogs.push(d.message()); try { await d.accept(); } catch (e) {} });
    const cap = { postCust: 0, patchCust: 0, getCust: 0, postEst: [] };
    await page.setRequestInterception(true);
    page.on('request', (req) => {
      const url = req.url(), method = req.method();
      if (!url.includes('supabase.co')) { if (url.startsWith('http://localhost')) req.continue(); else req.abort(); return; }
      if (method === 'OPTIONS') { req.respond({ status: 204, headers: { ...H, 'Access-Control-Allow-Methods': 'GET,POST,PATCH,DELETE,OPTIONS', 'Access-Control-Allow-Headers': '*' } }); return; }
      let body = null; try { body = JSON.parse(req.postData() || 'null'); } catch (e) {}
      if (url.includes('/rest/v1/app_settings')) { J(req, 200, [{ value: {} }]); return; }
      if (url.includes('/auth/v1/token')) { J(req, 200, { access_token: 'fake', refresh_token: 'fake', expires_in: 3600, token_type: 'bearer' }); return; }
      if (url.includes('/rest/v1/rpc/check_phone_duplicate')) { J(req, 200, opt.rpc ? [{ exists_flag: true, same_name: true, staff_name: opt.rpcOwner || '다른실장' }] : [{ exists_flag: false }]); return; }
      if (method === 'POST' && url.includes('/rest/v1/customers')) { cap.postCust++; J(req, 409, { code: '23505', message: 'duplicate key value violates unique constraint "customers_active_phone_name_uniq"' }); return; }
      if (method === 'PATCH' && url.includes('/rest/v1/customers')) { cap.patchCust++; J(req, 200, [{ id: 555, updated_at: new Date().toISOString() }]); return; }
      if (method === 'GET' && url.includes('/rest/v1/customers') && url.includes('client_name=eq.')) { cap.getCust++; J(req, 200, visibleRows); return; }
      if (method === 'POST' && url.includes('/rest/v1/estimates')) { cap.postEst.push(body); J(req, 201, [Object.assign({}, body, { id: 'srv-est-9', updated_at: new Date().toISOString(), created_at: new Date().toISOString() })]); return; }
      J(req, 200, []);
    });
    await page.goto(`http://localhost:${port}/dah-estimate.html`, { waitUntil: 'domcontentloaded', timeout: 15000 });
    await new Promise(r => setTimeout(r, 700)); await setupValidSession(page); await new Promise(r => setTimeout(r, 500));
    await page.evaluate((u) => { window._estCurrentUser = u; }, opt.user || { name: '가짜실장', role: 'staff' });
    await page.evaluate(() => {
      window._estEditState = window._estEditState || {}; window._estEditState.estSaveCustomerId = null;
      localStorage.setItem('dah_customers', '[]');
      document.getElementById('c-name').value = '김태연'; document.getElementById('c-phone').value = '010-7502-7924';
      var tr = document.querySelector('.row-curtain'); tr.querySelector('.space-inp').value = '거실';
      tr.querySelector('.mw').value = 100; calcCurtainRow(tr.querySelector('.mw')); tr.querySelector('.mh').value = 100; calcCurtainRow(tr.querySelector('.mh'));
      tr.querySelector('.cprice').value = 10000; calcCurtainRow(tr.querySelector('.cprice'));
      saveEstimate();
    });
    await new Promise(r => setTimeout(r, 3000));
    const st = await page.evaluate(() => ({ custId: window._estEditState && window._estEditState.estSaveCustomerId }));
    await page.close(); return { cap, st, errs, dialogs };
  }
  const row = (staff, stage) => [{ id: 555, client_name: '김태연', phone: '01075027924', stage: stage || '상담', staff_name: staff }];
  let r = await scenario(row('다른실장'));
  ok('D. 실장: 다른 담당자 고객에는 이어 저장(PATCH) 안 함', r.cap.patchCust === 0, JSON.stringify(r.cap));
  ok('D. 실장: 견적서가 남의 고객 번호(555)로 저장되지 않음', !r.cap.postEst.some(x => x && String(x.client_id) === '555'), JSON.stringify(r.cap.postEst.map(x => x && x.client_id)));
  ok('D. 화면 오류(JS) 없음', r.errs.length === 0, r.errs.join(';'));
  r = await scenario(row('가짜실장'));
  ok('E. 실장: 내 담당 고객에는 예전처럼 이어 저장(PATCH 1번)·견적서 연결', r.cap.patchCust === 1 && r.cap.postEst.some(x => x && String(x.client_id) === '555'), JSON.stringify(r.cap));
  r = await scenario(row('미배정'));
  ok('F. 실장: 미배정 고객에는 예전처럼 이어 저장', r.cap.patchCust === 1, JSON.stringify(r.cap));
  r = await scenario(row('다른실장'), { user: { name: '마스터', role: 'master' } });
  ok('G. 마스터: 다른 담당자 고객도 예전처럼 이어 저장', r.cap.patchCust === 1, JSON.stringify(r.cap));
  r = await scenario(row('다른실장'), { rpc: true, rpcOwner: '다른실장' });
  ok('H. 실장 + 서버 확인(RPC)에서 남의 고객: "이미 ○○ 담당" 확인창이 뜸', r.dialogs.some(m => /다른실장 담당으로 등록돼 있어요/.test(m)), JSON.stringify(r.dialogs));
  r = await scenario(row('가짜실장'), { rpc: true, rpcOwner: '가짜실장' });
  ok('H. 실장 + 서버 확인에서 내 고객: 확인창 없이 이어 저장', !r.dialogs.some(m => /담당으로 등록돼 있어요/.test(m)) && r.cap.patchCust >= 1, JSON.stringify([r.dialogs, r.cap]));
  await browser.close(); server.close && server.close();
  console.log(fail ? '❌ 실패 ' + fail + '건' : '✅ 모두 통과'); process.exit(fail ? 1 : 0);
})();
