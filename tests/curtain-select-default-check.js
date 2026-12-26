// 2026-12-26 주름·개폐·시접 기본값은 '선택' — 고르기 전에는 폭수·금액은 빠지지 않고 나비주름 기준으로 계산되며, 저장된 값(옛 견적 포함)은 그대로 복원
const path = require('path');
const { launchBrowser, startServer, loginAs, blockRealNetwork } = require('./_helpers');
(async () => {
  const server = await startServer(path.join(__dirname, '..'), 27241), browser = await launchBrowser(), page = await browser.newPage();
  const errs = []; page.on('pageerror', e => errs.push(e.message)); await blockRealNetwork(page);
  await page.goto('http://localhost:27241/dah-estimate.html', { waitUntil: 'domcontentloaded' }); await new Promise(r => setTimeout(r, 1200)); await loginAs(page, 'master'); await new Promise(r => setTimeout(r, 800));
  const r = await page.evaluate(() => {
    document.getElementById('curtain-body').innerHTML = ''; addCurtainRow();
    const tr = document.querySelector('#curtain-body tr'), q = s => tr.querySelector(s);
    const def = [q('.pleat-type').value, q('.open-type').value, q('.hem-type').value].join('|');
    q('.mw').value = 280; calcCurtainRow(q('.mw')); q('.cprice').value = 45000; calcCurtainRow(q('.cprice'));
    const before = q('.pnum').value + '/' + q('.camt').textContent;
    q('.pleat-type').value = '나비주름형'; calcCurtainRow(q('.pleat-type'));
    const after = q('.pnum').value + '/' + q('.camt').textContent;
    return { def, before, after };
  });
  r.order = await page.evaluate(() => getVendorOrderBlockers({ a: [{ orderCategory: 'production', size: '300×230', qty: '5폭', space: '거실', product: '커튼', needsPick: ['주름','개폐','시접'] }] }).errors.join(' '));
  if (!/주름·개폐·시접/.test(r.order)) { console.log('❌ 안 고른 채 발주 — 막지 않음', r.order); process.exitCode = 1; }
  const ok = r.def === '||' && r.before === '5/225,000원' && r.after === '5/225,000원' && !errs.length;
  console.log((ok ? 'PASS ' : 'FAIL ') + '주름·개폐·시접 기본 선택 ' + JSON.stringify(r) + errs.join(' / '));
  await browser.close(); if (server.close) server.close(); process.exit(ok ? 0 : 1);
})();
