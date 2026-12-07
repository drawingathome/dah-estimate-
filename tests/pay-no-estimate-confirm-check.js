#!/usr/bin/env node
// tests/pay-no-estimate-confirm-check.js
// 2026-12-07 N-262-4(부산 엘시티 고객님: 견적서 없이 고객에게 입금을 넣어 놓고 나중에 지울 길이 없었음):
// 저장된 견적서가 없는 고객에게 선금을 저장하려 하면 "실제 입금인지" 먼저 확인하고, [취소]하면 아무것도 저장하지 않음. [확인]하면 저장됨.
// 한계: 가짜 서버·내 Chromium 시험(운영 화면 확인 아님). 실제 "선금 저장" 버튼 클릭 경로로 검증.
const path = require('path');
const { launchBrowser, startServer, loginAs } = require('./_helpers');
const CORS = { 'Access-Control-Allow-Origin': '*' };
async function run() {
  const server = await startServer(path.resolve(__dirname, '..'), 28741);
  const browser = await launchBrowser();
  const page = await browser.newPage(); const jsErrors = []; page.on('pageerror', e => jsErrors.push(e.message));
  let mode = 'dismiss'; const dialogs = [];
  page.on('dialog', async d => { dialogs.push(d.message()); try { mode === 'accept' ? await d.accept() : await d.dismiss(); } catch (e) {} });
  const reqLog = [];
  await page.setRequestInterception(true);
  page.on('request', (req) => {
    const url = req.url();
    if (url.includes('supabase.co')) {
      const u = new URL(url); reqLog.push({ method: req.method(), path: u.pathname + u.search });
      if (req.method() === 'OPTIONS') { req.respond({ status: 204, headers: { ...CORS, 'Access-Control-Allow-Methods': 'GET,POST,PATCH,DELETE,OPTIONS', 'Access-Control-Allow-Headers': '*' } }); return; }
      if (url.includes('/auth/v1/token')) { req.respond({ status: 200, contentType: 'application/json', headers: CORS, body: JSON.stringify({ access_token: 'fake', refresh_token: 'fake', expires_in: 3600, token_type: 'bearer', user: { id: 'u' } }) }); return; }
      if (u.pathname.includes('/rest/v1/app_settings')) { req.respond({ status: 200, contentType: 'application/json', headers: CORS, body: JSON.stringify([{ value: {} }]) }); return; }
      if (req.method() === 'PATCH' && u.pathname.includes('/rest/v1/customers')) { req.respond({ status: 200, contentType: 'application/json', headers: CORS, body: JSON.stringify([{ id: 503, updated_at: new Date().toISOString() }]) }); return; }
      req.respond({ status: 200, contentType: 'application/json', headers: CORS, body: '[]' }); return;
    }
    if (url.startsWith('http://localhost')) req.continue(); else req.abort();
  });
  await page.setViewport({ width: 390, height: 1400 });
  await page.goto('http://localhost:28741/dah-dashboard.html', { waitUntil: 'domcontentloaded', timeout: 15000 });
  await new Promise(r => setTimeout(r, 700)); await loginAs(page, 'master'); await new Promise(r => setTimeout(r, 500));
  const log = []; const ok = (l, c, d) => log.push((c ? '✅' : '❌') + ' ' + l + (c ? '' : ' — ' + (d || '')));
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const clickSave = () => page.evaluate(() => {
    const f = document.querySelector('input[placeholder="선금 금액"]'); if (!f) return false; f.value = '100000'; f.dispatchEvent(new Event('input', { bubbles: true }));
    const di = f.closest('div').parentElement.querySelectorAll('input[type="date"]'); if (di.length) di[di.length - 1].value = '2026-12-07';
    Array.from(document.querySelectorAll('button')).filter(b => b.textContent.includes('선금 저장'))[0].click(); return true;
  });
  const patches = () => reqLog.filter(r => r.method === 'PATCH' && r.path.includes('/rest/v1/customers') && r.path.includes('id=eq.503')).length;
  await page.evaluate(() => {
    localStorage.setItem('dah_saved', JSON.stringify([])); // 저장된 견적서 없음
    saveCustomers([{ id: 503, clientName: '견적없는고객', phone: '01011112222', stage: '상담', staffName: '마스터', price: 200000 }]);
    openDetail('견적없는고객', 503);
  });
  await wait(700);
  const hasField = await page.evaluate(() => !!document.querySelector('input[placeholder="선금 금액"]'));
  ok('0. 견적서 없는 고객 화면에 선금 입력칸이 있음', hasField);

  // 1) 취소하면 저장 안 됨
  mode = 'dismiss'; await clickSave(); await wait(1200);
  ok('1a. 저장 전에 "저장된 견적서가 없어요" 확인창이 뜸', dialogs.some(m => /저장된 견적서가 없어요/.test(m)), JSON.stringify(dialogs).slice(0, 200));
  ok('1b. [취소]하면 서버에 저장 요청이 가지 않음', patches() === 0, String(patches()));

  // 2) 확인하면 저장됨
  mode = 'accept'; dialogs.length = 0;
  await page.evaluate(() => { closeDetail && closeDetail(); openDetail('견적없는고객', 503); }); await wait(700);
  await clickSave(); await wait(1500);
  ok('2a. 다시 눌러도 확인창이 뜸', dialogs.some(m => /저장된 견적서가 없어요/.test(m)));
  ok('2b. [확인]하면 저장 요청이 감', patches() >= 1, String(patches()));
  ok('3. 화면 오류 없음', jsErrors.length === 0, jsErrors.join(';'));
  log.forEach(l => console.log(l));
  const failed = log.filter(l => l.startsWith('❌'));
  console.log(failed.length ? '\n❌ 실패 ' + failed.length + '건' : '\n✅ 모두 통과');
  await browser.close(); server.kill(); process.exit(failed.length ? 1 : 0);
}
run().catch(e => { console.error(e); process.exit(1); });
