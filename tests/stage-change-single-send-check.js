// N-264(2026-12-08, 선혜님 '시공완료를 눌러도 잘 안 바뀜 여러 번 해야 함'):
// 운영 요청 기록에서 누른 뒤 약 4초 뒤에야 저장 요청이 나가고(화면 다시 그리기가 먼저 돌아 멈춤), 그 사이 같은 단추를 3번 눌러 같은 요청이 3번 나갔다.
// (1) 화면 다시 그리기가 오래 걸려도 저장 요청은 그보다 먼저 나간다  (2) 이미 그 단계면 같은 요청을 또 보내지 않고 안내한다
const path = require('path');
const { launchBrowser, startServer, loginAs } = require('./_helpers');
(async () => {
  const dir = path.resolve(__dirname, '..'); const port = 9892;
  const server = await startServer(dir, port); const browser = await launchBrowser();
  let anyFail = false;
  const ok = (l, c, d) => { console.log((c ? '✅' : '❌') + ' ' + l + (d !== undefined ? ' — ' + d : '')); if (!c) anyFail = true; };
  const page = await browser.newPage();
  page.on('dialog', async d => { try { await d.accept(''); } catch (e) {} });
  const patchTimes = [];
  await page.setRequestInterception(true);
  page.on('request', (req) => {
    const url = req.url(); const H = { 'Access-Control-Allow-Origin': '*' };
    if (url.includes('supabase.co')) {
      if (req.method() === 'OPTIONS') { req.respond({ status: 204, headers: { ...H, 'Access-Control-Allow-Methods': 'GET,POST,PATCH,DELETE,OPTIONS', 'Access-Control-Allow-Headers': '*' } }); return; }
      if (req.method() === 'PATCH' && url.includes('/customers')) { patchTimes.push(Date.now()); req.respond({ status: 200, contentType: 'application/json', headers: H, body: JSON.stringify([{ id: 9, client_name: '오월', stage: '시공완료', updated_at: '2026-12-08T10:00:00.000Z' }]) }); return; }
      req.respond({ status: 200, contentType: 'application/json', headers: H, body: '[]' }); return;
    }
    if (url.startsWith('http://localhost') || url.startsWith('http://127.0.0.1')) req.continue(); else req.abort();
  });
  await page.goto(`http://localhost:${port}/dah-dashboard.html`, { waitUntil: 'networkidle0', timeout: 20000 });
  await new Promise(r => setTimeout(r, 700));
  await loginAs(page, 'master');
  await new Promise(r => setTimeout(r, 800));
  await page.evaluate(() => { saveCustomers([{ id: 9, clientName: '오월', staffName: '마스터', stage: '시공준비중', price: 1000000, installDate: '2026-12-07', updatedAt: '2026-12-08T09:00:00.000Z', is_archived: false }]); openDetail('오월', 9); });
  await new Promise(r => setTimeout(r, 800));
  // 화면 다시 그리기를 일부러 느리게(1.5초 멈춤) 만든다 — 운영에서 본 '멈춤'을 흉내
  const t0 = await page.evaluate(() => { var orig = window.renderHome; window.renderHome = function () { var e = Date.now() + 1500; while (Date.now() < e) {} return orig.apply(this, arguments); }; return Date.now(); });
  await page.evaluate(() => { changeStage('시공완료'); });
  await new Promise(r => setTimeout(r, 2500));
  ok('(1) 저장 요청이 나갔다', patchTimes.length === 1, patchTimes.length + '건');
  ok('(1) 저장 요청이 화면 멈춤(1.5초)보다 먼저 나갔다', patchTimes.length >= 1 && patchTimes[0] - t0 < 1000, (patchTimes[0] - t0) + 'ms');
  await page.evaluate(() => { changeStage('시공완료'); changeStage('시공완료'); });
  await new Promise(r => setTimeout(r, 1200));
  ok('(2) 이미 시공완료인데 또 눌러도 요청이 더 나가지 않는다', patchTimes.length === 1, patchTimes.length + '건');
  const toast = await page.evaluate(() => (document.getElementById('toast') || document.body).textContent);
  ok('(2) "이미 … 단계예요" 안내가 뜬다', /이미 "시공완료" 단계/.test(toast), toast.slice(-40));
  await browser.close(); server.close && server.close();
  process.exit(anyFail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
