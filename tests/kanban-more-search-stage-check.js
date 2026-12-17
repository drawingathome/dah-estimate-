// tests/kanban-more-search-stage-check.js
// 2026-12-17 N-356: 진행현황 10장 제한의 빈 곳 보강 — ① 검색했다가 지우면 다시 10장 ② '더 보기'(20장) 뒤 다른 칸으로 옮겨도 칸 상태가 어긋나지 않음.
// 서버 저장 함수는 가짜로 바꿔 화면 동작만 본다(제 환경 시험, 실제 기기 아님).
const path = require('path');
const { launchBrowser, startServer, loginAs, blockRealNetwork } = require('./_helpers');
let fail = 0;
function ok(c, m) { console.log((c ? '✅ ' : '❌ ') + m); if (!c) fail++; }
(async () => {
  const dir = path.resolve(__dirname, '..');
  const port = 27172;
  const server = await startServer(dir, port);
  const browser = await launchBrowser();
  try {
    const page = await browser.newPage();
    const errs = []; page.on('pageerror', e => errs.push(e.message));
    await blockRealNetwork(page);
    await page.goto(`http://localhost:${port}/dah-dashboard.html`, { waitUntil: 'domcontentloaded', timeout: 15000 });
    await new Promise(r => setTimeout(r, 600));
    await loginAs(page, 'master');
    const r = await page.evaluate(() => {
      var list = [];
      for (var i = 0; i < 30; i++) list.push({ id: 1000 + i, clientName: '완료' + String(i).padStart(2, '0'), staffName: '마스터', stage: '시공완료', price: 1000, updatedAt: '2026-0' + (1 + (i % 9)) + '-01T00:00:00Z' });
      for (var j = 0; j < 3; j++) list.push({ id: 2000 + j, clientName: '상담' + j, staffName: '마스터', stage: '상담', price: 1000 });
      saveCustomers(list);
      window.patchStageGuarded = function (c, o, f, cb) { if (cb) cb(null); };
      window.patchCustomerFieldsToDb = function () {};
      var pipe = document.getElementById('pipe'); if (!pipe) { pipe = document.createElement('div'); pipe.id = 'pipe'; document.body.appendChild(pipe); }
      _kanbanShown = {}; _kanbanPinnedDone = {};
      renderPipe(loadCustomers());
      function col(label) { return Array.from(document.querySelectorAll('#kanban-wrap .kanban-col')).filter(function (c) { return c.querySelector('.kanban-label').textContent === label; })[0]; }
      function n(label) { return col(label).querySelectorAll('.kanban-item').length; }
      function cnt(label) { return col(label).querySelector('.kanban-count').textContent; }
      var o = {};
      o.start = n('시공완료'); o.startCnt = cnt('시공완료');
      // ① 검색 → 지우기
      filterPipe('완료0');
      o.searching = n('시공완료');
      filterPipe('');
      o.afterClear = n('시공완료'); o.afterClearCnt = cnt('시공완료');
      // ② 더 보기 → 단계 변경
      col('시공완료').querySelector('.kanban-more').click();
      o.more = n('시공완료');
      var shownNames = Array.from(col('시공완료').querySelectorAll('.kanban-item-name')).map(function (x) { return x.textContent; });
      var target = list.filter(function (c) { return c.stage === '시공완료' && shownNames.some(function (s) { return s.endsWith(c.clientName); }); })[3];
      o.targetName = target.clientName;
      changeStageByName(target.clientName, '상담', target.id);
      o.doneAfter = n('시공완료'); o.doneAfterCnt = cnt('시공완료'); o.talkAfter = n('상담');
      o.talkFirst = Array.from(col('상담').querySelectorAll('.kanban-item-name')).map(function (x) { return x.textContent; })[0];
      return o;
    });
    ok(r.start === 10 && r.startCnt === '10 / 30', '처음: 시공완료 10장, 숫자 10 / 30: ' + r.start + ', ' + r.startCnt);
    ok(r.searching >= 1 && r.searching <= 10, '검색 중에는 검색 결과가 나옴(완료0x): ' + r.searching);
    ok(r.afterClear === 10 && r.afterClearCnt === '10 / 30', '검색을 지우면 다시 10장·10 / 30: ' + r.afterClear + ', ' + r.afterClearCnt);
    ok(r.more === 20, '더 보기 → 20장: ' + r.more);
    ok(r.doneAfter === 20 && r.doneAfterCnt === '20 / 29', '다른 칸으로 옮긴 뒤 시공완료는 20장 유지·숫자 20 / 29: ' + r.doneAfter + ', ' + r.doneAfterCnt);
    ok(r.talkAfter === 4 && r.talkFirst.endsWith(r.targetName), '옮긴 고객(' + r.targetName + ')이 상담 칸 맨 위에: ' + r.talkAfter + ', ' + r.talkFirst);
    ok(errs.length === 0, '자바스크립트 오류 없음' + (errs.length ? ': ' + errs[0] : ''));
  } finally { await browser.close(); server.kill(); }
  console.log(fail ? '\n❌ 실패 ' + fail + '건' : '\n✅ 전체 통과');
  process.exit(fail ? 1 : 0);
})();
