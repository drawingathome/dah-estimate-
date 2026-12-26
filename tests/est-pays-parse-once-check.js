// 저장 견적 목록(dah_saved)은 내용이 그대로면 한 번만 해석해야 한다 (고객 수만큼 반복 해석하면 고객 등록 때 화면이 수 초 멈춤).
const path = require('path');
const { launchBrowser, startServer, loginAs, blockRealNetwork } = require('./_helpers');
(async () => {
  const port = 9873;
  const server = await startServer(path.resolve(__dirname, '..'), port);
  const browser = await launchBrowser();
  const page = await browser.newPage();
  page.on('dialog', d => d.accept().catch(() => {}));
  await blockRealNetwork(page);
  await page.goto(`http://localhost:${port}/dah-dashboard.html`, { waitUntil: 'domcontentloaded', timeout: 15000 });
  await new Promise(r => setTimeout(r, 700));
  await loginAs(page, 'master');
  const r = await page.evaluate(() => {
    const custs = [], ests = [];
    for (let i = 1; i <= 260; i++) {
      custs.push({ id: i, clientName: '고객' + i, stage: '선금결제', price: 1000000 });
      for (let k = 0; k < 2; k++) ests.push({ id: i + '-' + k, clientId: i, clientName: '고객' + i, price: 500000, depositAmount: 100000, memo: 'x'.repeat(1300) });
    }
    localStorage.setItem('dah_saved', JSON.stringify(ests));
    const orig = JSON.parse; let big = 0;
    JSON.parse = function (s) { if (typeof s === 'string' && s.length > 100000) big++; return orig.apply(this, arguments); };
    const t = performance.now();
    for (let n = 0; n < 6; n++) custs.forEach(c => getAllEstPays(c));
    const ms = Math.round(performance.now() - t); const parses = big;
    ests[0].depositAmount = 300000; localStorage.setItem('dah_saved', JSON.stringify(ests));
    const after = getAllEstPays(custs[0]).reduce((s, p) => s + p.depositAmount, 0);
    JSON.parse = orig;
    // 고객 등록 때처럼 getAllEstPays를 잠깐 감싸도(시간 측정) 결과가 같아야 한다
    const real = window.getAllEstPays; window.getAllEstPays = function () { return real.apply(this, arguments); };
    const wrapped = window.getAllEstPays(custs[0]).reduce((s, p) => s + p.depositAmount, 0); window.getAllEstPays = real;
    return { parses, ms, after, wrapped };
  });
  console.log('1560번 호출', r.ms + 'ms, 해석', r.parses + '회');
  const ok1 = r.parses <= 1, ok2 = r.after === 400000;
  console.log((ok1 ? '✅' : '❌') + ' 내용이 그대로면 한 번만 해석');
  console.log((ok2 ? '✅' : '❌') + ' 저장 내용이 바뀌면 새 값을 읽음');
  await browser.close(); server.kill && server.kill();
  const ok3 = r.wrapped === 400000;
  console.log((ok3 ? '✅' : '❌') + ' 감싸서 불러도 같은 값');
  process.exit(ok1 && ok2 && ok3 ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
