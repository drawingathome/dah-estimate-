// tests/est-mobile-row-fit-check.js
// 2026-12-22(N-417, 선혜님 요청 "점검해서 나온 것 고치자"): 견적서 폰 화면 줄(카드) 3가지가 화면 밖으로 나가거나 찌그러지지 않는지 본다.
// ① 커튼 줄의 복사·삭제 버튼이 줄(카드) 오른쪽 끝·화면 오른쪽 끝 안에 들어와 있어야 한다(전엔 390px에서 ✕가 366~401px라 화면 밖).
// ② 블라인드 줄 폭이 커튼 줄과 같아야 한다(전엔 est-calc-blind.js가 표를 table로 되돌려 170px로 쪼그라듦).
// ③ "맞추기" 버튼 글자가 한 줄이어야 한다(전엔 34px 폭에서 세로로 3줄).
const { launchBrowser, startServer, loginAs } = require('./_helpers');
const path = require('path'), fs = require('fs');
let failed = 0;
function ok(l, c, d) { console.log((c ? '✅ ' : '❌ ') + l + (c ? '' : ' — ' + (d || ''))); if (!c) failed++; }
const ROOT = path.resolve(__dirname, '..');
(async () => {
  const server = await startServer(ROOT, 9990); const browser = await launchBrowser();
  for (const w of [360, 390, 430]) {
    const page = await browser.newPage(); await page.setViewport({ width: w, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    page.on('dialog', async d => { try { await d.accept(); } catch (e) {} });
    await page.setRequestInterception(true);
    page.on('request', req => {
      const u = req.url();
      if (u.startsWith('http://localhost') || u.startsWith('http://127.0.0.1')) req.continue();
      else if (u.includes('supabase.co')) { const h = { 'Access-Control-Allow-Origin': '*' }; if (req.method() === 'OPTIONS') req.respond({ status: 204, headers: { ...h, 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' } }); else req.respond({ status: 200, contentType: 'application/json', headers: h, body: '[]' }); }
      else if (u.includes('logo.png')) req.respond({ status: 200, contentType: 'image/png', body: fs.readFileSync(path.join(ROOT, 'logo.png')) });
      else req.abort();
    });
    await page.goto('http://localhost:9990/dah-estimate.html', { waitUntil: 'domcontentloaded', timeout: 20000 });
    await new Promise(r => setTimeout(r, 1200)); await loginAs(page, 'master'); await new Promise(r => setTimeout(r, 1000));
    const m = await page.evaluate(() => {
      document.getElementById('curtain-body').innerHTML = ''; document.getElementById('blind-body').innerHTML = '';
      addCurtainRow(); addBlindRow();
      const g = document.getElementById('est-auth-gate'); if (g) g.style.display = 'none';
      const vw = document.documentElement.clientWidth;
      const ctr = document.querySelector('#curtain-body tr'), btr = document.querySelector('#blind-body tr');
      const cr = ctr.getBoundingClientRect(), br = btr.getBoundingClientRect();
      const worst = (tr, r) => Math.max(0, ...[...tr.querySelectorAll('button')].filter(b => b.offsetParent).map(b => Math.max(b.getBoundingClientRect().right - r.right, b.getBoundingClientRect().right - vw)));
      const tb = document.getElementById('btn-target-total'); const tbR = tb.getBoundingClientRect();
      return { vw, cardW: Math.round(cr.width), blindW: Math.round(br.width), cBtnOut: Math.round(worst(ctr, cr)), bBtnOut: Math.round(worst(btr, br)), fitH: Math.round(tbR.height), fitW: Math.round(tbR.width) };
    });
    console.log(w + 'px', JSON.stringify(m));
    ok(w + 'px — 커튼 줄 버튼(복사·삭제)이 줄·화면 안에 있음', m.cBtnOut <= 1, '밖으로 ' + m.cBtnOut + 'px');
    ok(w + 'px — 블라인드 줄 폭이 커튼 줄 폭과 같음(쪼그라들지 않음)', Math.abs(m.blindW - m.cardW) <= 2, '블라인드 ' + m.blindW + ' / 커튼 ' + m.cardW);
    ok(w + 'px — 블라인드 줄 버튼이 줄 안에 있음', m.bBtnOut <= 1, '밖으로 ' + m.bBtnOut + 'px');
    ok(w + 'px — "맞추기" 버튼 글자가 한 줄(높이 40px 이하)', m.fitH <= 40, '높이 ' + m.fitH + 'px');
    await page.close();
  }
  await browser.close(); server.close();
  console.log(failed ? '\n❌ 실패 ' + failed + '건' : '\n✅ 전부 통과');
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
