// tests/vendor-qty-total-check.js (2026-12-25) 발주서 '총 수량': 단위가 같은 숫자만 더하고, 섞이거나 빈 칸이 있으면 숨김. 수량을 손으로 고치면 다시 계산.
const path = require('path');
const { launchBrowser, startServer, blockRealNetwork } = require('./_helpers');
let fail = 0;
function ok(l, c, d) { console.log((c ? '✅ ' : '❌ ') + l + (c ? '' : ' — ' + JSON.stringify(d))); if (!c) fail++; }
setTimeout(() => { console.log('❌ 시간 초과'); process.exit(1); }, 60000);
(async () => {
  const server = await startServer(path.resolve(__dirname, '..'), 27219); const browser = await launchBrowser();
  const page = await browser.newPage(); const errs = []; page.on('pageerror', e => errs.push(e.message));
  await blockRealNetwork(page);
  await page.goto('http://localhost:27219/dah-estimate.html', { waitUntil: 'domcontentloaded', timeout: 20000 });
  await new Promise(r => setTimeout(r, 800));
  const r = await page.evaluate(() => {
    const out = {
      sum: dahVendorQtySum(['12마', '3.5마', '0.1마 (여유)']),
      mixed: dahVendorQtySum(['12마', '2개']),
      blank: dahVendorQtySum(['12마', '—']),
      none: dahVendorQtySum([])
    };
    const box = document.createElement('div');
    box.innerHTML = '<table><tbody><tr><td class="pv-qty">2개</td></tr><tr><td class="pv-qty">3개</td></tr></tbody>' + dahVendorTotalRow([{ qty: '2개' }, { qty: '3개' }], 3) + '</table>';
    document.body.appendChild(box);
    const cell = box.querySelector('.pv-qty'), foot = box.querySelector('.pv-qty-total'), sum = box.querySelector('.pv-qty-sum');
    out.first = sum.textContent;
    const edit = v => { cell.textContent = v; cell.dispatchEvent(new Event('input', { bubbles: true })); };
    edit('10개'); out.edited = sum.textContent;
    edit('?'); out.hidden = foot.style.display;
    edit('1개'); out.back = [foot.style.display, sum.textContent];
    return out;
  });
  ok('1. 같은 단위는 합산(소수점 포함)', r.sum === '15.6마', r.sum);
  ok('2. 단위가 섞이거나 빈 칸·빈 목록이면 합계 없음', r.mixed === '' && r.blank === '' && r.none === '', r);
  ok('3. 총 수량 줄 표시', r.first === '5개', r.first);
  ok('4. 수량을 고치면 다시 계산', r.edited === '13개', r.edited);
  ok('5. 더할 수 없게 고치면 숨기고, 되돌리면 다시 표시', r.hidden === 'none' && r.back[0] === '' && r.back[1] === '4개', r);
  ok('자바스크립트 오류 없음', errs.length === 0, errs[0]);
  await browser.close(); server.kill();
  console.log(fail ? '\n❌ 실패 ' + fail + '건' : '\n✅ 전체 통과'); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
