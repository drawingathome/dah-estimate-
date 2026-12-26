// 견적서 앱 금액 칸(#est-side)의 글씨가 바탕색에 묻히지 않는지 확인 (2026-12-26 쿠폰 글씨 안 보임)
const path = require('path');
const { launchBrowser, startServer, loginAs, blockRealNetwork } = require('./_helpers');
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const server = await startServer(path.join(__dirname, '..'), 27391), browser = await launchBrowser();
  let fail = 0;
  for (const [tag, w, h] of [['pc', 1280, 900], ['ipad', 820, 1180], ['phone', 390, 844]]) {
    const page = await browser.newPage();
    page.on('dialog', d => d.dismiss());
    await page.setViewport({ width: w, height: h });
    await blockRealNetwork(page);
    await page.goto('http://localhost:27391/dah-estimate.html', { waitUntil: 'domcontentloaded' });
    await sleep(1500); await loginAs(page, 'master'); await sleep(800);
    await page.evaluate(() => {
      const g = document.getElementById('est-auth-gate'); if (g) g.remove();
      localStorage.setItem('dah_discount_coupons', JSON.stringify([{ id: 'a', name: '당일 할인', type: 'pct', value: 5 }, { id: 'b', name: '재구매', type: 'pct', value: 5 }]));
      renderCouponList();
      document.querySelector('.coupon-check').click();
    });
    await sleep(500);
    const bad = await page.evaluate(() => {
      const rgb = s => (s.match(/[\d.]+/g) || []).map(Number);
      const lum = c => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(c[0]) + .7152 * f(c[1]) + .0722 * f(c[2]); };
      const bg = e => { for (; e; e = e.parentElement) { const st = getComputedStyle(e); if (st.display === 'contents') continue; const c = rgb(st.backgroundColor); if (c.length === 3 || c[3] > .5) return c; } return [255, 255, 255]; };
      return [...document.querySelectorAll('#est-side *')].filter(e => e.getClientRects().length && !e.disabled &&
        ([...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) || /^(INPUT|SELECT)$/.test(e.tagName) && e.type !== 'checkbox'))
        .map(e => { const a = lum(rgb(getComputedStyle(e).color)), b = lum(bg(e)); return { t: (e.textContent || e.value || e.placeholder || e.id).trim().slice(0, 16), r: +((Math.max(a, b) + .05) / (Math.min(a, b) + .05)).toFixed(2) }; })
        .filter(x => x.r < 3);
    });
    console.log((bad.length ? '❌ ' : '✅ ') + tag + ' 안 보이는 글씨 ' + bad.length + '건 ' + JSON.stringify(bad.slice(0, 8)));
    if (bad.length) fail++;
    await (await page.$('#est-side')).screenshot({ path: '/tmp/w/side-' + tag + '.png' });
    await page.close();
  }
  await browser.close(); server.close && server.close(); process.exit(fail ? 1 : 0);
})();
