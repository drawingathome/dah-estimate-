#!/usr/bin/env node
// tests/est-touch-total-bar-check.js
// 2026-12-15(N-333): 아이패드 WebKit에서 입력칸을 누를 때마다 맨 아래 고정 '합계 바' 때문에 화면이 ~230px씩 아래로 밀리는 것을 재현해 확인 →
// 터치 기기((hover:none) and (pointer:coarse))에서는 이 바를 끈다. 데스크톱(마우스)에서는 그대로 보인다.
//  1) 터치 기기: #sticky-total-bar 가 보이지 않음 (옛 코드에서 실패)
//  2) 터치 기기: 합계 블록(#sum-total)·계산 함수는 그대로 있음 (보존)
//  3) 데스크톱: 합계 바가 그대로 보임 (보존, 옛 코드에서도 통과)
//  4) (N-338) 터치 기기: 제품표 단가 칸(td)이 sticky 아님 (옛 코드에서 실패)  5) 데스크톱: 단가 칸 sticky 그대로 (보존)
// 사용법: node tests/est-touch-total-bar-check.js
const { launchBrowser, startServer, setupRealisticLogin, assertEstimatePageUsable } = require('./_helpers');
const path = require('path');
const CORS = { 'Access-Control-Allow-Origin': '*' };
const root = path.resolve(__dirname, '..');
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
let failed = 0;
function ok(label, cond, detail) { console.log((cond ? '✅ ' : '❌ ') + label + (cond ? '' : ' — ' + (detail || ''))); if (!cond) failed++; }
async function probe(browser, port, touch) {
  const page = await browser.newPage();
  await page.setViewport(touch ? { width: 1366, height: 992, hasTouch: true, isMobile: true } : { width: 1366, height: 992, hasTouch: false });
  page.on('dialog', async d => { try { await d.accept(); } catch (e) {} });
  await setupRealisticLogin(page);
  await page.setRequestInterception(true);
  page.on('request', (req) => {
    const u = req.url(), m = req.method();
    if (!u.includes('supabase.co')) { if (u.startsWith('http://localhost')) req.continue(); else req.abort(); return; }
    if (m === 'OPTIONS') { req.respond({ status: 204, headers: { ...CORS, 'Access-Control-Allow-Methods': '*', 'Access-Control-Allow-Headers': '*' } }); return; }
    req.respond({ status: 200, contentType: 'application/json', headers: CORS, body: '[]' });
  });
  await page.goto(`http://localhost:${port}/dah-estimate.html`, { waitUntil: 'domcontentloaded', timeout: 15000 });
  await sleep(2600);
  await assertEstimatePageUsable(page);
  await page.evaluate(() => { try { addCurtainRow(); } catch (e) {} });
  await sleep(300);
  const r = await page.evaluate(() => {
    const cp = document.querySelector('#curtain-body .cprice'); const cpTd = cp && cp.closest('td');
    const bar = document.getElementById('sticky-total-bar');
    return { coarse: matchMedia('(hover:none) and (pointer:coarse)').matches, barShown: !!bar && getComputedStyle(bar).display !== 'none', hasSum: !!document.getElementById('sum-total'), priceTdPos: cpTd ? getComputedStyle(cpTd).position : 'none', hasCalc: typeof calcTotal === 'function' };
  });
  await page.close();
  return r;
}
(async () => {
  const port = 25000 + Math.floor(Math.random() * 500);
  const server = await startServer(root, port);
  const browser = await launchBrowser();
  try {
    const t = await probe(browser, port, true);
    if (!t.coarse) { console.log('⚠️ 이 크롬 시험 환경은 터치를 coarse로 인식하지 않음 — 시험 무효: ' + JSON.stringify(t)); failed++; }
    ok('1) 터치 기기: 합계 바가 꺼짐', t.barShown === false, JSON.stringify(t));
    ok('2) 터치 기기: 합계 블록·계산 함수는 그대로', t.hasSum && t.hasCalc, JSON.stringify(t));
    ok('4) 터치 기기: 단가 칸 고정(sticky) 풀림', t.priceTdPos === 'static', JSON.stringify(t));
    const d = await probe(browser, port, false);
    ok('3) 데스크톱: 합계 바 그대로 보임', d.barShown === true && d.coarse === false, JSON.stringify(d));
    ok('5) 데스크톱: 단가 칸 고정(sticky) 그대로', d.priceTdPos === 'sticky', JSON.stringify(d));
  } catch (e) { console.log('❌ 시험 오류: ' + e.message); failed++; }
  await browser.close(); server.close && server.close();
  console.log(failed ? `\n❌ 실패 ${failed}건` : '\n✅ 전부 통과');
  process.exit(failed ? 1 : 0);
})();
