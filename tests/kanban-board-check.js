// tests/kanban-board-check.js
// 2026-12-25: 진행현황 새 화면 — 단계 탭(인원), 터치 길게 눌러 끌기, 옮긴 뒤 보던 위치 유지, 담당자 뱃지는 두 명 이상일 때만.
const path = require('path');
const { launchBrowser, startServer, loginAs, blockRealNetwork } = require('./_helpers');
let fail = 0;
function ok(c, m) { console.log((c ? '✅ ' : '❌ ') + m); if (!c) fail++; }
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const dir = path.resolve(__dirname, '..');
  const port = 27188;
  const server = await startServer(dir, port);
  const browser = await launchBrowser();
  try {
    for (const [label, width, touch] of [['PC', 1280, false], ['휴대폰', 390, true]]) {
      const page = await browser.newPage();
      const errs = []; page.on('pageerror', e => errs.push(e.message));
      await page.setViewport({ width, height: 844, isMobile: touch, hasTouch: touch });
      await blockRealNetwork(page);
      await page.goto(`http://localhost:${port}/dah-dashboard.html`, { waitUntil: 'domcontentloaded', timeout: 15000 });
      await sleep(600);
      await loginAs(page, 'master');
      await page.evaluate(() => {
        saveCustomers([
          { id: 701, clientName: '상담고객', phone: '010-0000-0000', staffName: '마스터', stage: '상담', price: 620000, depositAmount: 0, balanceAmount: 0 },
          { id: 702, clientName: '실측고객', phone: '010-0000-0001', staffName: '마스터', stage: '실측준비중', price: 2000000, depositAmount: 1000000, depositDate: '2026-10-01', balanceAmount: 0 }
        ]);
        goTab('pipe');
        renderPipe(loadCustomers());
      });
      await sleep(400);
      const a = await page.evaluate(() => ({
        tabs: Array.from(document.querySelectorAll('#kanban-tabs .kanban-tab')).map(t => t.textContent),
        badge: document.querySelectorAll('#kanban-wrap .staff-badge').length,
        overflowX: document.documentElement.scrollWidth - window.innerWidth,
        sideScroll: document.getElementById('kanban-wrap').scrollWidth > document.getElementById('kanban-wrap').clientWidth
      }));
      ok(a.tabs.length === 9 && a.tabs[1] === '상담 1명' && a.tabs[0] === '방문예약 0명', `[${label}] 단계 탭 9개에 인원 표시: ${a.tabs.slice(0, 3).join(', ')}`);
      ok(a.badge === 0, `[${label}] 담당자가 한 명이면 뱃지 없음`);
      ok(a.sideScroll && a.overflowX <= 0, `[${label}] 보드만 옆으로 넘어가고 화면 전체는 안 밀림(${a.overflowX})`);
      await page.evaluate(() => document.querySelector('#kanban-tabs [data-stage="선금결제"]').click());
      await sleep(800);
      const b = await page.evaluate(() => ({
        left: document.getElementById('kanban-wrap').scrollLeft,
        on: (document.querySelector('#kanban-tabs .kanban-tab.on') || {}).textContent
      }));
      ok(/^선금결제 /.test(b.on || ''), `[${label}] 누른 탭이 강조됨: ${b.on}`);
      ok(b.left > 0, `[${label}] 탭을 누르면 그 단계로 이동(${b.left}px)`);
      await page.evaluate(() => renderPipe(loadCustomers()));
      await sleep(200);
      const left2 = await page.evaluate(() => document.getElementById('kanban-wrap').scrollLeft);
      ok(Math.abs(left2 - b.left) <= 2, `[${label}] 다시 그려도 보던 위치 유지(${b.left} → ${left2})`);
      if (touch) {
        const cdp = await page.createCDPSession();
        const pt = (x, y) => [{ x, y }];
        const rects = () => page.evaluate(() => {
          const w = document.getElementById('kanban-wrap');
          renderKanbanCols.scrollToStage(w, '실측준비중');
          return new Promise(res => setTimeout(() => {
            const r = document.querySelector('.kanban-col[data-stage="실측준비중"] .kanban-item').getBoundingClientRect();
            const n = document.querySelector('.kanban-col[data-stage="확정견적"]').getBoundingClientRect();
            res({ sx: r.left + 30, sy: r.top + 20, tx: Math.min(n.left + 10, window.innerWidth - 4), ty: r.top + 20 });
          }, 800));
        });
        const stageOf = () => page.evaluate(() => loadCustomers().find(c => c.id === 702).stage);
        // 짧게 밀기(길게 누르지 않음) → 단계 안 바뀜
        let p = await rects();
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pt(p.sx, p.sy) });
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pt(p.sx + 60, p.sy) });
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await sleep(600);
        ok(await stageOf() === '실측준비중', `[${label}] 그냥 밀면 화면만 넘어가고 단계는 그대로`);
        // 길게 누르고 옆 칸에 놓기 → 단계 바뀜, 고객 창은 안 열림
        p = await rects();
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pt(p.sx, p.sy) });
        await sleep(500);
        const lifted = await page.evaluate(() => !!document.querySelector('.kanban-ghost'));
        for (let i = 1; i <= 5; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pt(p.sx + (p.tx - p.sx) * i / 5, p.sy) });
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await sleep(600);
        const after = await stageOf();
        ok(lifted, `[${label}] 길게 누르면 카드가 들림`);
        ok(after === '확정견적', `[${label}] 옆 칸에 놓으면 단계 변경: ${after}`);
        ok(await page.evaluate(() => !document.querySelector('.kanban-ghost')), `[${label}] 놓은 뒤 들린 카드가 남지 않음`);
      }
      // 담당자가 두 명이면 뱃지 표시
      await page.evaluate(() => {
        const l = loadCustomers();
        l.push({ id: 703, clientName: '실장고객', staffName: '오지은 실장', stage: '상담', price: 0 });
        saveCustomers(l); renderPipe(loadCustomers());
      });
      ok(await page.evaluate(() => document.querySelectorAll('#kanban-wrap .staff-badge').length >= 3), `[${label}] 담당자가 두 명이면 뱃지 표시`);
      ok(errs.length === 0, `[${label}] 자바스크립트 오류 없음` + (errs.length ? ': ' + errs[0] : ''));
      await page.screenshot({ path: `/tmp/w/real-board-${width}.png` });
      await page.close();
    }
  } finally { await browser.close(); server.kill(); }
  console.log(fail ? '\n❌ 실패 ' + fail + '건' : '\n✅ 전체 통과');
  process.exit(fail ? 1 : 0);
})();
