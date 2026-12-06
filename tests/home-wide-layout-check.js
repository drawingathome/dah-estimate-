// tests/home-wide-layout-check.js (N-246, 2026-12-05) PC 넓은 화면 홈 배치: '데이터 점검' 줄이 맨 앞에 끼어도 목표 카드(sec-hero)가 맨 위에 있어야 한다.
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
    return { hero: R('sec-hero'), goal: R('sec-goal'), stage: R('sec-stage'), right: R('home-right-col'), banner: R('integrity-banner'), vw: innerWidth };
  }, withBanner);
  for (const wb of [false, true]) {
    const r = await measure(wb); const tag = wb ? '[점검 줄 있음] ' : '[점검 줄 없음] ';
    ok(tag + 'PC 폭(1712px) 2단 배치', r.vw >= 1024 && r.right && r.hero && r.goal, r);
    ok(tag + '목표 카드가 목표 현황보다 위에 있다(맨 아래로 밀리지 않음)', r.hero.top < r.goal.top && r.goal.top < r.stage.top, r);
    ok(tag + '목표 카드가 오른쪽 처리필요와 비슷한 높이에서 시작(큰 빈 공백 없음, 차이 200px 이하)', Math.abs(r.hero.top - r.right.top) <= 200, [r.hero.top, r.right.top]);
    ok(tag + '왼쪽 카드 3개가 같은 열에 정렬', r.hero.left === r.goal.left && r.goal.left === r.stage.left, r);
    // 홈개선 2번(N-247): 처리 필요(홈 오른쪽 묶음 id=home-right-col)가 왼쪽 큰 칸, 목표·진행 카드는 오른쪽 좁은 칸
    ok(tag + '처리 필요가 왼쪽에 있고 목표 카드보다 넓다', r.right.left < r.hero.left && r.right.w > r.hero.w, r);
  }
  // N-248(12-05): 화면 폭별 점검 — 모바일(375)·태블릿(768)·작은 PC(1100)·노트북(1440)·큰 모니터(1836)·초대형(2540)
  for (const W of [375, 768, 1100, 1440, 1836, 2540]) {
    await page.setViewport({ width: W, height: 900 });
    await new Promise(r => setTimeout(r, 200));
    const r = await measure(true);
    const dw = await page.evaluate(() => document.documentElement.scrollWidth);
    const tag = '[' + W + 'px] ';
    ok(tag + '가로로 넘치지 않음(옆으로 스크롤 안 생김)', dw <= W, { dw });
    ok(tag + '목표 카드 → 목표 현황 → 진행 현황 순서', r.hero.top < r.goal.top && r.goal.top < r.stage.top, r);
    if (W >= 1024) ok(tag + '2단: 처리필요가 목표 카드와 같은 높이에서 시작', Math.abs(r.hero.top - r.right.top) <= 200, [r.hero.top, r.right.top]);
    if (W >= 1024) ok(tag + '처리 필요가 왼쪽 큰 칸(목표 카드보다 왼쪽·더 넓음)', r.right.left < r.hero.left && r.right.w > r.hero.w, r);
    else ok(tag + '1단: 처리필요가 진행 현황 아래에 이어짐', r.right.top >= r.stage.top, r);
    // 홈개선 5번(N-247): 1500px 이상 넓은 화면에서는 홈 폭을 1480px까지 넓힘, 그 아래는 기존 1200px 유지
    { const hw = await page.evaluate(() => Math.round(document.getElementById('home').getBoundingClientRect().width));
      if (W >= 1500 && W < 2000) ok(tag + '넓은 화면(1500~1999px): 홈 폭이 1200px보다 넓고 1480px 이하', hw > 1200 && hw <= 1480, hw);
      else if (W >= 1024) ok(tag + '보통 PC·초대형(2000px↑): 홈 폭이 기존(1200px 이하) 유지', hw <= 1200, hw); }
    ok(tag + '내용이 화면 안에 들어옴(오른쪽 끝이 화면 폭 이내)', (r.right.left + 0) < W && r.hero.left >= 0, r);
  }
  ok('자바스크립트 오류 없음 ' + (errs[0] || ''), errs.length === 0);
  await browser.close(); server.kill();
  console.log(fail ? '\n❌ 실패 ' + fail + '건' : '\n✅ 전체 통과(홈 PC 배치 — 제 환경 Chromium)'); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
