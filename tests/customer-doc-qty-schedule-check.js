// tests/customer-doc-qty-schedule-check.js
// 2026-12-20(N-385, 선혜님): ① 고객용 견적서에서 침구(기타 품목) 수량이 폰에서도 보임(폭 칸이 폰에서 숨겨져 안 보였음) ② 상단 '실측 예정/시공 예정' 줄이 나오지 않음.
// PC·폰 모두 확인하고, 인쇄/PDF(폭 칸 '수량 N')에서는 폰 전용 한 줄이 중복으로 나오지 않는지도 본다.
const { launchBrowser, startServer, loginAs } = require('./_helpers');
const path = require('path'), fs = require('fs');
let failed = 0;
function ok(l, c, d) { console.log((c ? '✅ ' : '❌ ') + l + (c ? '' : ' — ' + (d || ''))); if (!c) failed++; }
const ROOT = path.resolve(__dirname, '..');
(async () => {
  const server = await startServer(ROOT, 9966); const browser = await launchBrowser();
  for (const [label, vp] of [['PC 1280px', { width: 1280, height: 900 }], ['폰 390px', { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true }]]) {
    const page = await browser.newPage(); await page.setViewport(vp);
    page.on('dialog', async d => { try { await d.accept(); } catch (e) {} });
    await page.setRequestInterception(true);
    page.on('request', req => {
      const u = req.url();
      if (u.startsWith('http://localhost') || u.startsWith('http://127.0.0.1')) req.continue();
      else if (u.includes('supabase.co')) { const h = { 'Access-Control-Allow-Origin': '*' }; if (req.method() === 'OPTIONS') req.respond({ status: 204, headers: { ...h, 'Access-Control-Allow-Methods': '*', 'Access-Control-Allow-Headers': '*' } }); else req.respond({ status: 200, contentType: 'application/json', headers: h, body: '[]' }); }
      else if (u.includes('logo.png')) req.respond({ status: 200, contentType: 'image/png', body: fs.readFileSync(path.join(ROOT, 'logo.png')) });
      else req.abort();
    });
    await page.goto('http://localhost:9966/dah-estimate.html', { waitUntil: 'domcontentloaded', timeout: 20000 });
    await new Promise(r => setTimeout(r, 1200)); await loginAs(page, 'master'); await new Promise(r => setTimeout(r, 1000));
    await page.evaluate(() => {
      document.getElementById('c-name').value = '시험가'; document.getElementById('c-phone').value = '010-9000-0001'; document.getElementById('c-addr').value = '서울 시험구';
      const m = document.getElementById('c-measure'); if (m) m.value = '2026-09-22';
      const i = document.getElementById('c-install'); if (i) i.value = '2026-10-29';
      document.getElementById('curtain-body').innerHTML = ''; document.getElementById('blind-body').innerHTML = '';
      document.getElementById('other-body').innerHTML = '';
      [['80수 아이보리 사계절누빔형', '200*230', 215000, '1'], ['80수 아이보리 베개커버', '50*70', 32000, '2']].forEach(r => {
        addOtherItemRow(); const tr = document.querySelector('#other-body tr:last-child');
        tr.querySelector('.other-name').value = r[0]; tr.querySelector('.other-size').value = r[1];
        tr.querySelector('.other-price').value = r[2]; tr.querySelector('.other-qty').value = r[3];
        calcOtherItemRow(tr.querySelector('.other-qty'));
      });
      if (typeof calcTotal === 'function') calcTotal();
      printForCustomer();
      const g = document.getElementById('est-auth-gate'); if (g) g.style.display = 'none';
    });
    await new Promise(r => setTimeout(r, 1200));
    const m = await page.evaluate(() => {
      const ov = document.getElementById('pv-overlay');
      const vis = e => e && e.offsetParent !== null && getComputedStyle(e).display !== 'none';
      const qtyLines = [...ov.querySelectorAll('.pv-qty-m')].filter(vis).map(e => e.textContent.trim());
      const widthCells = [...ov.querySelectorAll('.pv-prod-table td.pv-hide-m')].filter(vis).map(e => e.textContent.trim());
      return { qtyLines, widthCells, hasSchedule: !!ov.querySelector('.pv-schedule-bar, .pv-sch-item'), text: ov.textContent };
    });
    console.log(label, JSON.stringify({ q: m.qtyLines, w: m.widthCells, s: m.hasSchedule }));
    ok(label + ' — 상단 실측 예정/시공 예정 줄이 없음', !m.hasSchedule && m.text.indexOf('시공 예정') === -1 && m.text.indexOf('실측 예정') === -1);
    if (label.indexOf('폰') !== -1) {
      ok(label + ' — 폰: 침구 줄마다 수량이 제품명 아래에 보임(수량 1개, 수량 2개)', m.qtyLines.length === 2 && m.qtyLines[0] === '수량 1개' && m.qtyLines[1] === '수량 2개', JSON.stringify(m.qtyLines));
    } else {
      ok(label + ' — PC: 수량 칸에 \'N개\'로 표시되고 폰 전용 한 줄은 중복으로 안 나옴(F-65: 예전 \'수량 N\' 표기 변경)', m.widthCells.indexOf('1개') !== -1 && m.widthCells.indexOf('2개') !== -1 && m.qtyLines.length === 0, JSON.stringify(m));
    }
    await page.emulateMediaType('print');
    const pr = await page.evaluate(() => { const ov = document.getElementById('pv-overlay'); const vis = e => e && e.offsetParent !== null && getComputedStyle(e).display !== 'none'; return { q: [...ov.querySelectorAll('.pv-qty-m')].filter(vis).length, w: [...ov.querySelectorAll('.pv-prod-table td.pv-hide-m')].filter(vis).map(e => e.textContent.trim()) }; });
    ok(label + ' — 인쇄/PDF: 폭 칸에 수량이 나오고 폰 전용 한 줄은 숨김(중복 없음)', pr.q === 0 && pr.w.indexOf('2개') !== -1, JSON.stringify(pr));
    await page.close();
  }
  await browser.close(); server.kill ? server.kill() : server.close && server.close();
  console.log(failed ? '\n❌ 실패 ' + failed + '건' : '\n✅ 전부 통과'); process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
