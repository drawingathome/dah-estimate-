// tests/text-contrast-check.js
// 2026-12-22(N-420, 접근성): 안내 문구(버전표시·"항목 없음" 안내·고객용 견적서 사업자 줄)가 흰 배경에서 글자 대비 4.5:1 이상이어야 한다(전엔 2.1~2.3:1).
const { launchBrowser, startServer, loginAs } = require('./_helpers');
const path = require('path'), fs = require('fs');
let failed = 0;
function ok(l, c, d) { console.log((c ? '✅ ' : '❌ ') + l + (c ? '' : ' — ' + (d || ''))); if (!c) failed++; }
const ROOT = path.resolve(__dirname, '..');
(async () => {
  const server = await startServer(ROOT, 9995); const browser = await launchBrowser();
  const page = await browser.newPage(); await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
  page.on('dialog', async d => { try { await d.accept(); } catch (e) {} });
  await page.setRequestInterception(true);
  page.on('request', req => { const u = req.url();
    if (u.startsWith('http://localhost')) req.continue();
    else if (u.includes('supabase.co')) { const h = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' }; if (req.method() === 'OPTIONS') req.respond({ status: 204, headers: h }); else req.respond({ status: 200, headers: h, contentType: 'application/json', body: '[]' }); }
    else if (u.includes('logo.png')) req.respond({ status: 200, contentType: 'image/png', body: fs.readFileSync(path.join(ROOT, 'logo.png')) });
    else req.abort(); });
  await page.goto('http://localhost:9995/dah-estimate.html', { waitUntil: 'domcontentloaded', timeout: 20000 }); await new Promise(r => setTimeout(r, 1200)); await loginAs(page, 'master'); await new Promise(r => setTimeout(r, 1000));
  await page.evaluate(() => { document.getElementById('c-name').value = '시험가'; document.getElementById('curtain-body').innerHTML = ''; addCurtainRow(); const tr = document.querySelector('#curtain-body tr'); tr.querySelector('.mw').value = 300; calcCurtainRow(tr.querySelector('.mw')); tr.querySelector('.mh').value = 240; calcCurtainRow(tr.querySelector('.mh')); tr.querySelector('.cprice').value = 45000; calcCurtainRow(tr.querySelector('.cprice')); calcTotal(); printForCustomer(); const g = document.getElementById('est-auth-gate'); if (g) g.style.display = 'none'; });
  await new Promise(r => setTimeout(r, 1200));
  const res = await page.evaluate(() => {
    const lum = c => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
    const rgb = s => s.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number);
    const ratio = sel => { const el = document.querySelector(sel); if (!el) return null; const a = lum(rgb(getComputedStyle(el).color)), b = lum([255, 255, 255]); return Math.round((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) * 100) / 100; };
    return { supplier: ratio('#pv-overlay .pv-supplier-line'), badge: ratio('#dah-build-badge') };
  });
  ok('고객용 견적서 사업자 줄 글자 대비 4.5 이상', res.supplier >= 4.5, JSON.stringify(res));
  ok('버전 표시 글자 대비 4.5 이상', res.badge >= 4.5, JSON.stringify(res));
  await browser.close(); server.close && server.close(); console.log(failed ? '❌ 실패 ' + failed : '✅ 전부 통과'); process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
