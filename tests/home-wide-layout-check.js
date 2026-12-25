// tests/home-wide-layout-check.js (N-246, 2026-12-05 / 2026-12-25 메인 개편) 홈 배치 순서와 왼쪽 메뉴. '데이터 점검' 줄이 끼어도 순서가 유지돼야 한다.
// 한계: 제 환경 Chromium·가짜 데이터. 실제 운영 화면 모양은 선혜님 눈 확인 필요.
const path = require('path');
const { launchBrowser, startServer, loginAs, blockRealNetwork } = require('./_helpers');
let fail = 0;
function ok(l, c, d) { console.log((c ? '✅ ' : '❌ ') + l + (c ? '' : ' — ' + (d === undefined ? '' : JSON.stringify(d)))); if (!c) fail++; }
setTimeout(() => { console.log('❌ 시간 초과'); process.exit(1); }, 90000);
(async () => {
  const server = await startServer(path.resolve(__dirname, '..'), 9972); const browser = await launchBrowser();
  const page = await browser.newPage(); const errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.setViewport({ width: 1712, height: 1300 });
  await blockRealNetwork(page);
  await page.goto('http://localhost:9972/dah-dashboard.html', { waitUntil: 'domcontentloaded', timeout: 20000 });
  await new Promise(r => setTimeout(r, 800)); await loginAs(page, 'master');
  const measure = withBanner => page.evaluate((withBanner) => {
    const ago = n => new Date(Date.now() - n * 86400000).toISOString().slice(0, 10);
    const L = [];
    for (let i = 0; i < 9; i++) L.push({ id: 100 + i, clientName: '리드' + i, phone: '0102000' + (1000 + i), addr: '서울', stage: i % 2 ? '가견적' : '상담', staffName: '장선혜', date: ago(20 + i), installDate: '' });
    for (let i = 0; i < 4; i++) L.push({ id: 200 + i, clientName: '시공' + i, phone: '0109000' + (2000 + i), addr: '서울', stage: '시공준비중', staffName: '장선혜', date: ago(60), installDate: ago(2), installDateTbd: false });
    saveCustomers(L); renderHome(true);
    const old = document.getElementById('integrity-banner'); if (old) old.remove();
    if (withBanner) { const b = document.createElement('div'); b.id = 'integrity-banner'; b.textContent = '✅ 데이터 점검 정상'; const h = document.getElementById('home'); h.insertBefore(b, h.firstChild); }
    window.scrollTo(0, 0);
    const R = id => { const e = document.getElementById(id); if (!e) return null; const b = e.getBoundingClientRect(); return { top: Math.round(b.top + scrollY), left: Math.round(b.left), w: Math.round(b.width), h: Math.round(b.height) }; };
    return { hero: R('sec-hero'), goal: R('sec-goal'), stage: R('sec-stage'), todo: R('sec-todo'), sched: R('sec-sched'), banner: R('integrity-banner'), vw: innerWidth };
  }, withBanner);
  // 2026-12-25 메인 개편(선혜님 승인 견본 1): 위에서부터 목표 띠 → 처리 필요|일정 → 진행 현황 → 이달 숫자. PC·아이패드는 메뉴가 왼쪽 세로.
  const side = () => page.evaluate(() => {
    const t = document.querySelector('.tabs'); const r = t.getBoundingClientRect(); const h = document.getElementById('home').getBoundingClientRect();
    const tabs = Array.from(t.querySelectorAll('.tab')).map(e => e.getBoundingClientRect());
    return { shown: getComputedStyle(t).display !== 'none', top: Math.round(r.top), h: Math.round(r.height), right: Math.round(r.right), homeLeft: Math.round(h.left), inView: tabs.filter(b => b.height >= 44 && b.top >= 0 && b.bottom <= innerHeight).length };
  });
  for (const wb of [false, true]) {
    const r = await measure(wb); const tag = wb ? '[점검 줄 있음] ' : '[점검 줄 없음] ';
    ok(tag + '목표 띠 → 처리 필요 → 진행 현황 → 이달 숫자 순서', r.hero.top < r.todo.top && r.todo.top < r.stage.top && r.stage.top < r.goal.top, r);
    ok(tag + '처리 필요와 일정이 나란히', Math.abs(r.todo.top - r.sched.top) <= 2 && r.todo.left < r.sched.left, r);
  }
  // N-248(12-05): 화면 폭별 점검
  for (const W of [375, 768, 1100, 1440, 1836, 2540]) {
    await page.setViewport({ width: W, height: 900 });
    await new Promise(r => setTimeout(r, 200));
    const r = await measure(true);
    const dw = await page.evaluate(() => document.documentElement.scrollWidth);
    const tag = '[' + W + 'px] ';
    ok(tag + '가로로 넘치지 않음(옆으로 스크롤 안 생김)', dw <= W, { dw });
    ok(tag + '목표 띠 → 처리 필요 → 진행 현황 → 이달 숫자 순서', r.hero.top < r.todo.top && r.todo.top < r.stage.top && r.stage.top < r.goal.top, r);
    const m = await side();
    if (W > 640) ok(tag + '왼쪽 세로 메뉴 6개가 화면 안에 보이고 본문을 가리지 않음', m.shown && m.inView === 6 && m.right <= m.homeLeft + 1, m);
    else ok(tag + '휴대폰: 왼쪽 메뉴 없음', !m.shown, m);
    const hw = await page.evaluate(() => Math.round(document.getElementById('home').getBoundingClientRect().width));
    ok(tag + '홈 폭이 1480px 이하', hw <= 1480, hw);
  }
  ok('자바스크립트 오류 없음 ' + (errs[0] || ''), errs.length === 0);
  await browser.close(); server.kill();
  console.log(fail ? '\n❌ 실패 ' + fail + '건' : '\n✅ 전체 통과(홈 PC 배치 — 제 환경 Chromium)'); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
