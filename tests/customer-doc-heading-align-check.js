// tests/customer-doc-heading-align-check.js
// 2026-12-22(N-419): 고객용 견적서 구역 제목(커튼 · 블라인드 등)의 왼쪽 끝이 아래 표 왼쪽 끝과 맞아야 한다(전엔 22px 안쪽).
const { launchBrowser, startServer, loginAs } = require('./_helpers');
const path = require('path'), fs = require('fs');
let failed = 0;
function ok(l, c, d) { console.log((c ? '✅ ' : '❌ ') + l + (c ? '' : ' — ' + (d || ''))); if (!c) failed++; }
const ROOT = path.resolve(__dirname, '..');
(async () => {
  const server = await startServer(ROOT, 9992); const browser = await launchBrowser();
  for (const [label, vp, print] of [['PC', { width: 1280, height: 900 }, false], ['폰 390px', { width: 390, height: 844, isMobile: true, hasTouch: true }, false], ['인쇄', { width: 1280, height: 900 }, true]]) {
    const page = await browser.newPage(); await page.setViewport(vp);
    page.on('dialog', async d => { try { await d.accept(); } catch (e) {} });
    await page.setRequestInterception(true);
    page.on('request', req => { const u = req.url();
      if (u.startsWith('http://localhost')) req.continue();
      else if (u.includes('supabase.co')) { const h = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' }; if (req.method() === 'OPTIONS') req.respond({ status: 204, headers: h }); else req.respond({ status: 200, headers: h, contentType: 'application/json', body: '[]' }); }
      else if (u.includes('logo.png')) req.respond({ status: 200, contentType: 'image/png', body: fs.readFileSync(path.join(ROOT, 'logo.png')) });
      else req.abort(); });
    await page.goto('http://localhost:9992/dah-estimate.html', { waitUntil: 'domcontentloaded', timeout: 20000 });
    await new Promise(r => setTimeout(r, 1200)); await loginAs(page, 'master'); await new Promise(r => setTimeout(r, 1000));
    await page.evaluate(() => {
      document.getElementById('c-name').value = '시험가'; document.getElementById('curtain-body').innerHTML = ''; document.getElementById('blind-body').innerHTML = '';
      addCurtainRow(); const tr = document.querySelector('#curtain-body tr:last-child');
      tr.querySelector('.space-inp').value = '거실'; tr.querySelector('.mw').value = 300; calcCurtainRow(tr.querySelector('.mw'));
      tr.querySelector('.mh').value = 240; calcCurtainRow(tr.querySelector('.mh')); tr.querySelector('.cprice').value = 45000; calcCurtainRow(tr.querySelector('.cprice'));
      calcTotal(); printForCustomer(); const g = document.getElementById('est-auth-gate'); if (g) g.style.display = 'none';
    });
    await new Promise(r => setTimeout(r, 1200));
    if (print) await page.emulateMediaType('print');
    const m = await page.evaluate(() => { const ov = document.getElementById('pv-overlay'); const el = ov.querySelector('.pv-section-title'); const rg = document.createRange(); rg.selectNodeContents(el); const t = rg.getBoundingClientRect(); /* 상자가 아니라 안의 아이콘·글자의 실제 왼쪽 */ const tb = ov.querySelector('.pv-prod-table').getBoundingClientRect(); return { titleLeft: Math.round(t.left), tableLeft: Math.round(tb.left) }; });
    ok(label + ' — 구역 제목 왼쪽 끝이 표와 맞음(차이 4px 이내)', Math.abs(m.titleLeft - m.tableLeft) <= 4, JSON.stringify(m));
    await page.close();
  }
  await browser.close(); server.close && server.close(); console.log(failed ? '❌ 실패 ' + failed : '✅ 전부 통과'); process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
