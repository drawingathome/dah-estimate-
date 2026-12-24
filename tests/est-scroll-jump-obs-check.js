#!/usr/bin/env node
// tests/est-scroll-jump-obs-check.js
// 2026-12-12(N-313, 선혜님: 아이패드에서 견적서 제품표 칸에 입력하면 화면이 맨 아래로 내려가 글을 쓸 수 없음 — 이 환경에선 재현 못 함):
// 원인 확정 전까지 앱이 스스로 "화면 튐"을 관측 기록(est-click-watch.js, kind=obs)으로 남긴다. 화면 동작은 바꾸지 않는다.
//  1) 입력칸 포커스 직후 화면이 300px 이상 움직이면 scroll-jump 기록(칸 이름·거리·화면 크기, atBottom) — 그리고 화면은 실제로 그만큼 움직임(막지 않음)
//  2) 입력칸과 상관없는 스크롤(포커스 없이)은 기록 안 함
//  3) 포커스 직후라도 300px 미만이면 기록 안 함
//  4) 포커스 뒤 1.5초가 지나 움직이면 기록 안 함
//  5) 개인정보: 칸에 친 글자가 기록에 없음
//  6) 끄기 스위치(dah_obs_off=1)면 기록 없음
//  7) 폭주 방지: 15건 상한
// 사용법: node tests/est-scroll-jump-obs-check.js
const path = require('path');
const { launchBrowser, startServer, setupRealisticLogin, assertEstimatePageUsable } = require('./_helpers');
const CORS = { 'Access-Control-Allow-Origin': '*' };
const root = path.resolve(__dirname, '..');
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
let failed = 0;
function ok(label, cond, detail) { console.log((cond ? '✅ ' : '❌ ') + label + (cond ? '' : ' — ' + (detail || ''))); if (!cond) failed++; }

async function open(port, beforeLoad) {
  const server = await startServer(root, port);
  const browser = await launchBrowser();
  const page = await browser.newPage();
  await page.setViewport({ width: 1024, height: 768, hasTouch: true });
  const jsErrors = [];
  page.on('pageerror', e => jsErrors.push(e.message));
  page.on('dialog', async d => { try { await d.accept(); } catch (e) {} });
  await setupRealisticLogin(page);
  if (beforeLoad) await page.evaluateOnNewDocument(beforeLoad);
  await page.setRequestInterception(true);
  page.on('request', (req) => {
    const u = req.url(), method = req.method();
    if (!u.includes('supabase.co')) { if (u.startsWith('http://localhost')) req.continue(); else req.abort(); return; }
    if (method === 'OPTIONS') { req.respond({ status: 204, headers: { ...CORS, 'Access-Control-Allow-Methods': '*', 'Access-Control-Allow-Headers': '*' } }); return; }
    req.respond({ status: 200, contentType: 'application/json', headers: CORS, body: '[]' });
  });
  await page.goto(`http://localhost:${port}/dah-estimate.html`, { waitUntil: 'domcontentloaded', timeout: 15000 });
  await sleep(2600);
  await assertEstimatePageUsable(page);
  // 화면이 충분히 길도록 줄을 늘림(시험이 유효한지 아래에서 검사)
  await page.evaluate(() => { for (let i = 0; i < 8; i++) { try { addCurtainRow(); } catch (e) {} } });
  await sleep(400);
  const h = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
  if (h < 1200) throw new Error('시험 무효: 화면이 충분히 길지 않음 ' + h);
  return { server, browser, page, jsErrors };
}
const ring = (page) => page.evaluate(() => { try { return JSON.parse(localStorage.getItem('dah_obs_ring') || '[]'); } catch (e) { return null; } });
const jumps = async (page) => (await ring(page) || []).filter(e => e.k === 'scroll-jump');
// 첫 번째 줄의 입력칸에 id를 붙여 포커스
const FOCUS = `(function(){ var i = document.querySelector('#curtain-body tr .space-inp'); i.id = 'probe-in'; i.scrollIntoView({block:'start'}); window.scrollTo(0, 0); i.focus({ preventScroll: true }); return true; })()`;

(async () => {
  const port = 22000 + Math.floor(Math.random() * 500);
  let ctx;
  try {
    ctx = await open(port);
    const { page } = ctx;
    // 1) 포커스 직후 큰 움직임
    await page.evaluate(FOCUS); await sleep(100);
    await page.evaluate(() => { window.scrollTo(0, 1500); }); await sleep(400);
    let j = await jumps(page);
    ok('1-1 입력칸 포커스 직후 화면이 300px 넘게 움직이면 scroll-jump 기록', j.length === 1, JSON.stringify(j.map(x => x.d)).slice(0, 200));
    ok('1-2 기록에 칸 이름·움직인 거리·화면 크기', j[0] && j[0].d.field === 'probe-in' && j[0].d.dy >= 1400 && j[0].d.vh > 0 && j[0].d.vw === 1024 && typeof j[0].d.atBottom === 'boolean', String(JSON.stringify(j[0] && j[0].d)).slice(0, 300));
    ok('1-2b N-348: 칸의 누른 순간 화면 위치(ft0/fb0)·키보드 크기(kbd)·고정 칸 여부(stk)가 함께 기록됨', j[0] && typeof j[0].d.ft0 === 'number' && typeof j[0].d.fb0 === 'number' && 'kbd' in j[0].d && typeof j[0].d.stk === 'boolean', JSON.stringify(j[0] && j[0].d).slice(0, 300));
    await sleep(1000);
    const allR = (await ring(page)) || [];
    const smp = allR.filter(e => e.k === 'focus-sample'), late = allR.filter(e => e.k === 'scroll-jump-late');
    ok('1-2c N-349: 안 튄 경우 비교용 표본(focus-sample)에 늦은 측정값(vvH1·scale1·kbd1·ft1)이 남음', smp.length >= 1 && smp[0].d && 'vvH1' in smp[0].d && 'scale1' in smp[0].d && 'kbd1' in smp[0].d && typeof smp[0].d.ft1 === 'number', String(JSON.stringify(smp[0] && smp[0].d)).slice(0, 300));
    ok('1-2d N-349: 튄 경우에도 늦은 측정(scroll-jump-late)이 남음', late.length >= 1 && late[0].d && 'scale' in late[0].d && 'vvH' in late[0].d, String(JSON.stringify(late[0] && late[0].d)).slice(0, 200));
    ok('1-2e N-349: 같은 칸 표본은 2번까지만(한 화면 최대 14건)', smp.length <= 14);
    const y1 = await page.evaluate(() => Math.round(scrollY));
    ok('1-3 화면 움직임을 막거나 되돌리지 않음(실제로 움직여 있음)', y1 >= 1400, 'y=' + y1);
    // 5) 개인정보: 친 글자가 없음
    await page.evaluate(FOCUS); await page.keyboard.type('비밀입력값XYZ', { delay: 10 });
    await page.evaluate(() => { window.scrollTo(0, 1600); }); await sleep(400);
    const raw = JSON.stringify(await ring(page));
    ok('5 기록에 입력한 글자가 없음', !raw.includes('비밀입력값XYZ'));
    // 2) 포커스 없이 스크롤
    await page.evaluate(() => { document.activeElement && document.activeElement.blur(); }); await sleep(1800);
    const n0 = (await jumps(page)).length;
    await page.evaluate(() => { window.scrollTo(0, 0); }); await sleep(300);
    await page.evaluate(() => { window.scrollTo(0, 1500); }); await sleep(300);
    ok('2 입력칸과 상관없는 스크롤은 기록 안 함', (await jumps(page)).length === n0);
    // 3) 300px 미만
    await page.evaluate(FOCUS); await sleep(50);
    await page.evaluate(() => { window.scrollTo(0, 120); }); await sleep(300);
    ok('3 300px 미만 움직임은 기록 안 함', (await jumps(page)).length === n0);
    // 4) 1.5초 뒤
    await page.evaluate(FOCUS); await sleep(1800);
    await page.evaluate(() => { window.scrollTo(0, 1500); }); await sleep(300);
    ok('4 포커스 뒤 1.5초가 지난 움직임은 기록 안 함', (await jumps(page)).length === n0);
    // 7) 상한
    for (let i = 0; i < 30; i++) { await page.evaluate(FOCUS); await sleep(30); await page.evaluate((k) => { window.scrollTo(0, 400 + (k % 2) * 700); }, i); await sleep(40); }
    ok('7 폭주 방지: 한 화면 15건 상한', (await jumps(page)).length <= 15, String((await jumps(page)).length));
    ok('JS 오류 없음', ctx.jsErrors.length === 0, ctx.jsErrors.join('|'));
    await ctx.browser.close(); ctx.server.close && ctx.server.close();
    // 6) 끄기 스위치
    ctx = await open(port + 1, () => { try { localStorage.setItem('dah_obs_off', '1'); } catch (e) {} });
    await ctx.page.evaluate(FOCUS); await sleep(100);
    await ctx.page.evaluate(() => { window.scrollTo(0, 1500); }); await sleep(400);
    ok('6 끄기 스위치면 기록 없음', (await jumps(ctx.page)).length === 0);
  } catch (e) { console.log('❌ 시험 실행 실패: ' + e.message); failed++; }
  try { ctx && (await ctx.browser.close()); ctx && ctx.server.close && ctx.server.close(); } catch (e) {}
  console.log(failed ? `\n❌ ${failed}건 실패` : '\n✅ 전체 통과');
  process.exit(failed ? 1 : 0);
})();
