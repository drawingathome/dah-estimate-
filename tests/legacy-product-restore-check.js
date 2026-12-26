// 품목표(line_items)가 없는 옛 견적을 열 때, 품목의 금액(합계)이 단가로 들어가 폭수만큼 곱해지면 안 된다.
const path = require('path');
const { launchBrowser, startServer, loginAs, blockRealNetwork } = require('./_helpers');
(async () => {
  const port = 9874;
  const server = await startServer(path.resolve(__dirname, '..'), port);
  const browser = await launchBrowser();
  const page = await browser.newPage();
  page.on('dialog', d => d.accept().catch(() => {}));
  await blockRealNetwork(page);
  await page.goto(`http://localhost:${port}/dah-estimate.html`, { waitUntil: 'domcontentloaded', timeout: 15000 });
  await new Promise(r => setTimeout(r, 700));
  await loginAs(page, 'master');
  const r = await page.evaluate(() => {
    const text = '방 (입구 좌) 268*237(308,000원), 거실 446*237 x7(945,000원), 안방 190*236(199,500원), 방 (입구 우) 268*236(332,500원)';
    restoreLineItemsToForm([], text); calcTotal();
    const rows = () => [...document.querySelectorAll('#other-body tr')];
    const sum = rows().reduce((s, tr) => s + (getPriceVal(tr.querySelector('.other-price')) || 0) * Number(tr.querySelector('.other-qty').value || 1), 0);
    restoreLineItemsToForm([], text); calcTotal();
    return { sum, rows: rows().length, total: document.body.innerText.includes('1,785,000'), doubled: document.body.innerText.includes('3,570,000') };
  });
  console.log(JSON.stringify(r));
  const ok = r.sum === 1785000 && r.rows === 4 && r.total && !r.doubled;
  console.log((ok ? '✅' : '❌') + ' 옛 견적 금액이 그대로(1,785,000원), 다시 열어도 줄이 늘지 않음');
  await browser.close(); server.kill && server.kill();
  process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
