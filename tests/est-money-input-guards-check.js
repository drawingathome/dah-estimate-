// tests/est-money-input-guards-check.js
// 2026-12-22 N-418(선혜님 선택): 돈·치수 입력 4가지 방어.
// ① 할인 %가 100을 넘으면 빨간 경고(계산은 그대로) ② 계약금 직접입력이 합계보다 크면 합계로 맞춤
// ③ 계약금 칸은 숫자만 ④ 가로·높이 0 이하면 칸이 빨개지고 저장 검증(validateEstimate)이 막음
const { launchBrowser, startServer, loginAs } = require('./_helpers');
const path = require('path'), fs = require('fs');
let failed = 0;
function ok(l, c, d) { console.log((c ? '✅ ' : '❌ ') + l + (c ? '' : ' — ' + (d || ''))); if (!c) failed++; }
const ROOT = path.resolve(__dirname, '..');
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const server = await startServer(ROOT, 9991); const browser = await launchBrowser();
  const page = await browser.newPage(); await page.setViewport({ width: 1280, height: 900 });
  page.on('dialog', async d => { try { await d.accept(); } catch (e) {} });
  await page.setRequestInterception(true);
  page.on('request', req => {
    const u = req.url();
    if (u.startsWith('http://localhost') || u.startsWith('http://127.0.0.1')) req.continue();
    else if (u.includes('supabase.co')) { const h = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' }; if (req.method() === 'OPTIONS') req.respond({ status: 204, headers: h }); else req.respond({ status: 200, headers: h, contentType: 'application/json', body: '[]' }); }
    else if (u.includes('logo.png')) req.respond({ status: 200, contentType: 'image/png', body: fs.readFileSync(path.join(ROOT, 'logo.png')) });
    else req.abort();
  });
  await page.goto('http://localhost:9991/dah-estimate.html', { waitUntil: 'domcontentloaded', timeout: 20000 });
  await sleep(1200); await loginAs(page, 'master'); await sleep(1000);
  // 커튼 1줄(300×240, 단가 50,000) 만들기
  await page.evaluate(() => {
    document.getElementById('curtain-body').innerHTML = ''; addCurtainRow();
    const g = document.getElementById('est-auth-gate'); if (g) g.style.display = 'none';
    const tr = document.querySelector('#curtain-body tr');
    const set = (q, v) => { const e = tr.querySelector(q); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); };
    set('.mw', '300'); set('.mh', '240');
    const p = tr.querySelector('.cprice, .price-inp, input[data-label="단가"]') || [...tr.querySelectorAll('input')].find(i => /price/i.test(i.className));
    if (p) { p.value = '50,000'; p.setAttribute('data-raw', '50000'); p.dispatchEvent(new Event('input', { bubbles: true })); }
    calcTotal();
  });
  await sleep(300);
  const base = await page.evaluate(() => ({ total: document.getElementById('sum-total').textContent }));
  console.log('기준 합계', base.total);

  // ① 할인 150% 경고
  const w1 = await page.evaluate(() => {
    document.getElementById('discount-type').value = 'pct';
    const d = document.getElementById('discount'); d.value = '150'; d.dispatchEvent(new Event('input', { bubbles: true }));
    return !!document.querySelector('#discount-breakdown .disc-over-warn');
  });
  ok('할인 150%일 때 빨간 경고가 보임', w1);
  const w2 = await page.evaluate(() => {
    const d = document.getElementById('discount'); d.value = '10'; d.dispatchEvent(new Event('input', { bubbles: true }));
    return !!document.querySelector('#discount-breakdown .disc-over-warn');
  });
  ok('할인 10%일 때는 경고가 없음', !w2);
  await page.evaluate(() => { const d = document.getElementById('discount'); d.value = '0'; d.dispatchEvent(new Event('input', { bubbles: true })); });

  // ② 계약금 > 합계 → 합계로 맞춤
  const dep = await page.evaluate(() => {
    calcTotal();
    const grand = parseInt(document.getElementById('sum-total').textContent.replace(/[^0-9]/g, '')) || 0;
    const i = document.getElementById('deposit-input'); i.value = '99,999,999'; i.dispatchEvent(new Event('input', { bubbles: true }));
    const bal = parseInt(document.getElementById('sum-balance').textContent.replace(/[^0-9-]/g, '')) || 0;
    return { grand, val: i.value, balText: document.getElementById('sum-balance').textContent, bal };
  });
  ok('합계가 0보다 큼(시험 준비 확인)', dep.grand > 0, JSON.stringify(dep));
  ok('계약금이 합계를 넘으면 합계로 맞춰짐', dep.val.replace(/[^0-9]/g, '') === String(dep.grand), JSON.stringify(dep));
  ok('잔금이 마이너스가 아님', dep.bal >= 0, JSON.stringify(dep));

  // ③ 계약금 칸 숫자만
  await page.focus('#deposit-input'); // 실제 타이핑처럼 커서가 칸에 있는 상태(옛 코드는 이때 글자가 그대로 남았음)
  const only = await page.evaluate(() => {
    const i = document.getElementById('deposit-input'); i.value = 'abc12x'; i.dispatchEvent(new Event('input', { bubbles: true })); return i.value;
  });
  ok('계약금 칸에 글자를 쳐도 숫자만 남음', /^[0-9,]*$/.test(only), '값=' + only);

  // ④ 가로 0/음수 → 빨강 + 저장 검증 막힘
  const dim = await page.evaluate(() => {
    const tr = document.querySelector('#curtain-body tr'); const w = tr.querySelector('.mw');
    w.value = '-100'; w.dispatchEvent(new Event('input', { bubbles: true }));
    const red = w.classList.contains('dim-bad');
    let blocked = null; try { blocked = validateEstimate() === false && /치수/.test(window._lastValidationFailReason || ''); } catch (e) { blocked = 'err ' + e.message; }
    w.value = '300'; w.dispatchEvent(new Event('input', { bubbles: true }));
    return { red, blocked, redAfter: w.classList.contains('dim-bad') };
  });
  ok('가로 -100이면 칸이 빨개짐', dim.red === true, JSON.stringify(dim));
  ok('가로 -100이면 저장 검증이 막음(사유 기록)', dim.blocked === true, JSON.stringify(dim));
  ok('정상 값으로 고치면 빨강이 사라짐', dim.redAfter === false, JSON.stringify(dim));

  await browser.close(); server.close && server.close();
  console.log(failed ? '\n❌ 실패 ' + failed + '건' : '\n✅ 전부 통과'); process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
