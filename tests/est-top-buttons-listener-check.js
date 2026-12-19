#!/usr/bin/env node
// tests/est-top-buttons-listener-check.js
// 2026-12-19 N-375 (코드 구조 2단계 첫 시험 대상): 견적서 상단 5개 버튼(가견적/최종, 신규/재구매/AS)이
// 인라인 onclick 없이도 실제 클릭으로 전과 같이 동작하는지. 옛 코드(인라인 onclick)에서는 '인라인 없음' 항목이 실패한다.
const path = require('path');
const { launchBrowser, startServer } = require('./_helpers');
(async () => {
  const dir = path.resolve(__dirname, '..');
  const port = 27181;
  const server = await startServer(dir, port);
  const browser = await launchBrowser();
  let fail = 0;
  const ok = (c, m) => { console.log((c ? '✅ ' : '❌ ') + m); if (!c) fail++; };
  try {
    const page = await browser.newPage();
    const errs = []; page.on('pageerror', e => errs.push(e.message));
    await page.goto(`http://localhost:${port}/dah-estimate.html`, { waitUntil: 'domcontentloaded', timeout: 15000 });
    await new Promise(r => setTimeout(r, 800));
    const r = await page.evaluate(() => {
      const ids = ['status-ga', 'status-final', 'type-new', 'type-rebuy', 'type-as'];
      const o = { inline: ids.filter(i => document.getElementById(i).hasAttribute('onclick')) };
      const on = i => document.getElementById(i).classList.contains('on');
      document.getElementById('status-final').click();
      o.afterFinal = { tab: typeof currentTab !== 'undefined' ? currentTab : null, final: on('status-final'), ga: on('status-ga') };
      document.getElementById('status-ga').click();
      o.afterGa = { tab: typeof currentTab !== 'undefined' ? currentTab : null, final: on('status-final'), ga: on('status-ga') };
      document.getElementById('type-rebuy').click();
      o.afterRebuy = { rebuy: on('type-rebuy'), neu: on('type-new'), as: on('type-as') };
      document.getElementById('type-as').click();
      o.afterAs = { rebuy: on('type-rebuy'), neu: on('type-new'), as: on('type-as') };
      document.getElementById('type-new').click();
      o.afterNew = { rebuy: on('type-rebuy'), neu: on('type-new'), as: on('type-as') };
      return o;
    });
    ok(r.inline.length === 0, '5개 버튼에 인라인 onclick 없음: ' + JSON.stringify(r.inline));
    ok(r.afterFinal.tab === 'final' && r.afterFinal.final && !r.afterFinal.ga, '최종 견적서 클릭 → 최종 탭: ' + JSON.stringify(r.afterFinal));
    ok(r.afterGa.tab === 'ga' && r.afterGa.ga && !r.afterGa.final, '가견적서 클릭 → 가견적 탭: ' + JSON.stringify(r.afterGa));
    ok(r.afterRebuy.rebuy && !r.afterRebuy.neu && !r.afterRebuy.as, '재구매 클릭 → 재구매만 켜짐: ' + JSON.stringify(r.afterRebuy));
    ok(r.afterAs.as && !r.afterAs.rebuy && !r.afterAs.neu, 'AS 클릭 → AS만 켜짐: ' + JSON.stringify(r.afterAs));
    ok(r.afterNew.neu && !r.afterNew.rebuy && !r.afterNew.as, '신규 클릭 → 신규만 켜짐: ' + JSON.stringify(r.afterNew));
    ok(errs.length === 0, '자바스크립트 오류 없음' + (errs.length ? ': ' + errs[0] : ''));
  } finally { await browser.close(); server.kill(); }
  console.log(fail ? '\n❌ 실패 ' + fail + '건' : '\n✅ 전체 통과');
  process.exit(fail ? 1 : 0);
})();
