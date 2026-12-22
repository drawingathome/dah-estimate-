// tests/orange-button-contrast-check.js
// 2026-12-22(N-422, 선혜님 선택 '주황을 살짝 진하게'): 주황 바탕에 흰 글자인 버튼(저장·카톡 공유·고객유형 선택·확인)은 글자 대비 4.5:1 이상.
const { launchBrowser, startServer, loginAs } = require('./_helpers');
const path = require('path'), fs = require('fs');
let failed = 0; function ok(l, c, d) { console.log((c ? '✅ ' : '❌ ') + l + (c ? '' : ' — ' + (d || ''))); if (!c) failed++; }
const ROOT = path.resolve(__dirname, '..');
(async () => {
  const server = await startServer(ROOT, 9996); const browser = await launchBrowser(); const page = await browser.newPage(); await page.setViewport({ width: 1280, height: 900 });
  page.on('dialog', async d => { try { await d.accept(); } catch (e) {} });
  await page.setRequestInterception(true);
  page.on('request', req => { const u = req.url();
    if (u.startsWith('http://localhost')) req.continue();
    else if (u.includes('supabase.co')) { const h = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' }; if (req.method() === 'OPTIONS') req.respond({ status: 204, headers: h }); else req.respond({ status: 200, headers: h, contentType: 'application/json', body: '[]' }); }
    else if (u.includes('logo.png')) req.respond({ status: 200, contentType: 'image/png', body: fs.readFileSync(path.join(ROOT, 'logo.png')) });
    else req.abort(); });
  await page.goto('http://localhost:9996/dah-estimate.html', { waitUntil: 'domcontentloaded', timeout: 20000 }); await new Promise(r => setTimeout(r, 1200)); await loginAs(page, 'master'); await new Promise(r => setTimeout(r, 1000));
  await page.evaluate(() => { document.getElementById('c-name').value = '시험가'; const tr = document.querySelector('#curtain-body tr'); tr.querySelector('.mw').value = 300; calcCurtainRow(tr.querySelector('.mw')); tr.querySelector('.mh').value = 240; calcCurtainRow(tr.querySelector('.mh')); tr.querySelector('.cprice').value = 45000; calcCurtainRow(tr.querySelector('.cprice')); calcTotal(); const on = document.querySelector('.cust-type-btn'); if (on) on.classList.add('on'); });
  const res = await page.evaluate(() => {
    const lum = c => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
    const rgb = s => (s.match(/\d+(\.\d+)?/g) || []).slice(0, 3).map(Number);
    const out = [];
    document.querySelectorAll('button, .cust-type-btn, a, div, span').forEach(el => { const cs = getComputedStyle(el); const bg = rgb(cs.backgroundColor), fg = rgb(cs.color); if (bg.length < 3 || fg.length < 3) return; const r = el.getBoundingClientRect(); if (r.width < 20 || r.height < 16 || cs.display === 'none') return;
      const isOrange = bg[0] > 150 && bg[1] > 40 && bg[1] < 130 && bg[2] < 70 && bg[0] - bg[2] > 120; const white = fg[0] > 235 && fg[1] > 235 && fg[2] > 235; if (!isOrange || !white) return;
      const a = lum(bg), b = lum(fg); out.push({ txt: el.textContent.trim().slice(0, 12), bg: cs.backgroundColor, ratio: Math.round((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) * 100) / 100 }); });
    return out; });
  console.log('주황 바탕+흰 글자 요소', JSON.stringify(res));
  ok('주황 바탕 흰 글자 요소가 1개 이상 있음(시험 준비)', res.length >= 1, JSON.stringify(res));
  ok('모두 글자 대비 4.5 이상', res.every(x => x.ratio >= 4.5), JSON.stringify(res.filter(x => x.ratio < 4.5)));
  await browser.close(); server.close && server.close(); console.log(failed ? '❌ 실패 ' + failed : '✅ 전부 통과'); process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
