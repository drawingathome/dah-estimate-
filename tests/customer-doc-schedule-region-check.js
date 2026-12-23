// tests/customer-doc-schedule-region-check.js
// 2026-12-23(N-425, 선혜님): '시공 지역'을 고른(실측·시공이 있는) 견적서에는 상단 번호 줄에 실측·시공 날짜가 나오고, '시공 안함(배송)'이면 나오지 않는다.
const { launchBrowser, startServer, loginAs } = require('./_helpers');
const path = require('path'), fs = require('fs');
let failed = 0;
function ok(l, c, d) { console.log((c ? '✅ ' : '❌ ') + l + (c ? '' : ' — ' + (d || ''))); if (!c) failed++; }
const ROOT = path.resolve(__dirname, '..');
async function build(browser, region, withDates) {
  const page = await browser.newPage(); await page.setViewport({ width: 1280, height: 900 });
  page.on('dialog', async d => { try { await d.accept(); } catch (e) {} });
  await page.setRequestInterception(true);
  page.on('request', req => { const u = req.url();
    if (u.startsWith('http://localhost')) req.continue();
    else if (u.includes('supabase.co')) { const h = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' }; if (req.method() === 'OPTIONS') req.respond({ status: 204, headers: h }); else req.respond({ status: 200, headers: h, contentType: 'application/json', body: '[]' }); }
    else if (u.includes('logo.png')) req.respond({ status: 200, contentType: 'image/png', body: fs.readFileSync(path.join(ROOT, 'logo.png')) });
    else req.abort(); });
  await page.goto('http://localhost:9994/dah-estimate.html', { waitUntil: 'domcontentloaded', timeout: 20000 });
  await new Promise(r => setTimeout(r, 1200)); await loginAs(page, 'master'); await new Promise(r => setTimeout(r, 1000));
  const r = await page.evaluate((region, withDates) => {
    document.getElementById('c-name').value = '시험가'; document.getElementById('curtain-body').innerHTML = ''; document.getElementById('blind-body').innerHTML = '';
    addCurtainRow(); const tr = document.querySelector('#curtain-body tr:last-child');
    tr.querySelector('.space-inp').value = '거실'; tr.querySelector('.mw').value = 300; calcCurtainRow(tr.querySelector('.mw'));
    tr.querySelector('.mh').value = 240; calcCurtainRow(tr.querySelector('.mh')); tr.querySelector('.cprice').value = 45000; calcCurtainRow(tr.querySelector('.cprice'));
    document.getElementById('c-region').value = region;
    document.getElementById('c-measure').value = withDates ? '2026-09-22' : ''; document.getElementById('c-install').value = withDates ? '2026-10-29' : '';
    calcTotal(); printForCustomer(); const g = document.getElementById('est-auth-gate'); if (g) g.style.display = 'none';
    const meta = document.querySelector('#pv-overlay .pv-recipient'); return meta ? meta.textContent.replace(/\s+/g, ' ') : '(meta 없음)';
  }, region, withDates);
  await page.close(); return r;
}
(async () => {
  const server = await startServer(ROOT, 9994); const browser = await launchBrowser();
  const a = await build(browser, '서울', true);
  ok('시공 지역 선택 + 날짜 입력 → 실측 날짜가 번호 줄에 나옴', a.indexOf('실측') !== -1 && a.indexOf('2026년 9월 22일') !== -1, a);
  ok('시공 지역 선택 + 날짜 입력 → 시공 날짜가 번호 줄에 나옴', a.indexOf('시공') !== -1 && a.indexOf('2026년 10월 29일') !== -1, a);
  const b = await build(browser, '', true);
  ok('시공 안함(배송) → 날짜를 입력해도 상단에 안 나옴', b.indexOf('실측') === -1 && b.indexOf('시공') === -1, b);
  const c = await build(browser, '서울', false);
  ok('시공 지역 선택 + 날짜 비어 있음 → 빈 항목이 안 나옴', c.indexOf('실측') === -1 && c.indexOf('시공') === -1, c);
  await browser.close(); server.close && server.close(); console.log(failed ? '❌ 실패 ' + failed : '✅ 전부 통과'); process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
