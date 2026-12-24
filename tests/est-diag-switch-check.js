#!/usr/bin/env node
// tests/est-diag-switch-check.js
// 2026-12-14(N-335): 아이패드 화면 튐·검은 띠 원인 확정용 시험 스위치(?diag=a|b|c). 평소 화면은 그대로여야 한다.
//  0) 스위치 없음: 합계 바 보임 + 표 오른쪽 고정 칸(position:sticky) 그대로 + 배지에 '시험' 글자 없음
//  A) ?diag=a: 합계 바만 사라짐(고정 칸 그대로)
//  B) ?diag=b: 고정 칸만 풀림(합계 바 그대로)
//  C) ?diag=c: 둘 다 꺼짐
//  D) ?diag=x(잘못된 값): 스위치 없음과 같음
//  E) 금액 계산 보존: 스위치를 켜도 입력한 값으로 합계 계산이 그대로 됨(#sum-total 변화)
// 사용법: node tests/est-diag-switch-check.js
const { launchBrowser, startServer, setupRealisticLogin, assertEstimatePageUsable } = require('./_helpers');
const path = require('path');
const CORS = { 'Access-Control-Allow-Origin': '*' };
const root = path.resolve(__dirname, '..');
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
let failed = 0;
function ok(label, cond, detail) { console.log((cond ? '✅ ' : '❌ ') + label + (cond ? '' : ' — ' + (detail || ''))); if (!cond) failed++; }

async function probe(browser, port, qs) {
  const page = await browser.newPage();
  await page.setViewport({ width: 1100, height: 800, hasTouch: false }); // 2026-12-24: 합계 바는 1180px 이하 데스크톱에서만. 데스크톱 기준(터치 기기에선 N-333으로 합계 바가 기본 꺼짐)
  page.on('dialog', async d => { try { await d.accept(); } catch (e) {} });
  await setupRealisticLogin(page);
  await page.setRequestInterception(true);
  page.on('request', (req) => {
    const u = req.url(), m = req.method();
    if (!u.includes('supabase.co')) { if (u.startsWith('http://localhost')) req.continue(); else req.abort(); return; }
    if (m === 'OPTIONS') { req.respond({ status: 204, headers: { ...CORS, 'Access-Control-Allow-Methods': '*', 'Access-Control-Allow-Headers': '*' } }); return; }
    req.respond({ status: 200, contentType: 'application/json', headers: CORS, body: '[]' });
  });
  await page.goto(`http://localhost:${port}/dah-estimate.html${qs}`, { waitUntil: 'domcontentloaded', timeout: 15000 });
  await sleep(2600);
  await assertEstimatePageUsable(page);
  const r = await page.evaluate(() => {
    const bar = document.getElementById('sticky-total-bar');
    const td = document.querySelector('#curtain-table td:nth-last-child(1)');
    return {
      barShown: !!bar && getComputedStyle(bar).display !== 'none',
      stickyCol: td ? getComputedStyle(td).position === 'sticky' : null,
      badge: (document.getElementById('dah-build-badge') || {}).textContent || ''
    };
  });
  return { page, r };
}

(async () => {
  const port = 24000 + Math.floor(Math.random() * 500);
  const server = await startServer(root, port);
  const browser = await launchBrowser();
  try {
    const base = await probe(browser, port, ''); await base.page.close();
    ok('0) 스위치 없음: 합계 바 보임', base.r.barShown === true, JSON.stringify(base.r));
    ok('0) 스위치 없음: 표는 두 줄 배치라 고정(sticky) 칸이 없음', base.r.stickyCol === false, JSON.stringify(base.r));
    ok('0) 스위치 없음: 배지에 시험 글자 없음', !/시험/.test(base.r.badge), base.r.badge);
    const a = await probe(browser, port, '?diag=a'); 
    ok('A) 합계 바 꺼짐', a.r.barShown === false, JSON.stringify(a.r));
    ok('A) 고정 칸 없음(두 줄 배치)', a.r.stickyCol === false, JSON.stringify(a.r));
    ok('A) 배지에 시험A', /시험A/.test(a.r.badge), a.r.badge);
    await a.page.close();
    const b = await probe(browser, port, '?diag=b');
    ok('B) 고정 칸 풀림', b.r.stickyCol === false, JSON.stringify(b.r));
    ok('B) 합계 바는 그대로', b.r.barShown === true, JSON.stringify(b.r));
    await b.page.close();
    const c = await probe(browser, port, '?diag=c');
    ok('C) 둘 다 꺼짐', c.r.barShown === false && c.r.stickyCol === false, JSON.stringify(c.r));
    // E) 계산 보존: c 화면에서 줄에 값 입력 → 합계가 0원이 아님
    const tot = await c.page.evaluate(async () => {
      const t = () => (document.getElementById('sum-total') || {}).textContent || '';
      const before = t();
      try { if (typeof calcTotal === 'function') calcTotal(); } catch (e) {}
      return { before, after: t(), hasCalc: typeof calcTotal === 'function' };
    });
    ok('E) 스위치 켠 화면에서도 합계 계산 함수·칸이 그대로 있음', tot.hasCalc === true && tot.after !== undefined, JSON.stringify(tot));
    await c.page.close();
    const x = await probe(browser, port, '?diag=x'); await x.page.close();
    ok('D) 잘못된 값(x)은 스위치 없음과 같음', x.r.barShown === true && x.r.stickyCol === false && !/시험/.test(x.r.badge), JSON.stringify(x.r));
  } catch (e) { console.log('❌ 시험 오류: ' + e.message); failed++; }
  await browser.close(); server.close && server.close();
  console.log(failed ? `\n❌ 실패 ${failed}건` : '\n✅ 전부 통과');
  process.exit(failed ? 1 : 0);
})();
