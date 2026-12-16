// tests/kanban-done-limit-check.js
// 2026-12-16 N-353: 진행현황 '시공완료' 칸은 기본 30장만 그리고 '더 보기'로 늘림. 검색 중에는 전체. 다른 칸은 제한 없음.
const path = require('path');
const { launchBrowser, startServer, loginAs, blockRealNetwork } = require('./_helpers');
let fail = 0;
function ok(c, m) { console.log((c ? '✅ ' : '❌ ') + m); if (!c) fail++; }
(async () => {
  const dir = path.resolve(__dirname, '..');
  const port = 27171;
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
      for (var i = 0; i < 70; i++) list.push({ id: 1000 + i, clientName: '완료' + String(i).padStart(2, '0'), staffName: '마스터', stage: '시공완료', price: 1000, updatedAt: '2026-01-' + String(1 + (i % 28)).padStart(2, '0') + 'T00:00:00Z' });
      for (var j = 0; j < 40; j++) list.push({ id: 2000 + j, clientName: '상담' + String(j).padStart(2, '0'), staffName: '마스터', stage: '상담', price: 1000, updatedAt: '2026-02-01T00:00:00Z' });
      for (var k = 0; k < 5; k++) list.push({ id: 3000 + k, clientName: '가견' + k, staffName: '마스터', stage: '가견적', price: 1000 });
      var wrap = document.createElement('div'); wrap.id = 'kanban-wrap'; document.body.appendChild(wrap);
      _kanbanShown = {}; _kanbanPinnedDone = {};
      var logged = []; window.logEvent = function (t, d) { logged.push({ t: t, d: d }); }; _kanbanViewLogAt = 0;
      renderKanbanCols(list, wrap);
      renderKanbanCols(list, wrap);
      var cols;
      function col(label) { return Array.from(wrap.querySelectorAll('.kanban-col')).filter(function (c) { return c.querySelector('.kanban-label').textContent === label; })[0]; }
      function n(label) { return col(label).querySelectorAll('.kanban-item').length; }
      function nameList(label) { return Array.from(col(label).querySelectorAll('.kanban-item-name')).map(function (x) { return x.textContent; }); }
      var out = {};
      out.logN = logged.length; out.logShown = logged[0] && logged[0].d.shown['시공완료']; out.logCount = logged[0] && logged[0].d.count['시공완료']; out.logHasName = JSON.stringify(logged).indexOf('완료00') >= 0;
      out.done1 = n('시공완료'); out.talk1 = n('상담'); out.pre = n('가견적');
      out.doneCount = col('시공완료').querySelector('.kanban-count').textContent;
      out.preMore = !!col('가견적').querySelector('.kanban-more');
      out.btnText = col('시공완료').querySelector('.kanban-more').textContent;
      col('시공완료').querySelector('.kanban-more').click();
      out.done2 = n('시공완료'); out.talk2 = n('상담');
      for (var c = 0; c < 5; c++) { var b = col('시공완료').querySelector('.kanban-more'); if (b) b.click(); }
      out.done3 = n('시공완료'); out.moreGone = !col('시공완료').querySelector('.kanban-more');
      _kanbanShown = {};
      renderKanbanCols(list, wrap);
      var names = nameList('시공완료');
      var oldOne = list.filter(function (c) { return c.stage === '시공완료'; }).sort(function (a, b) { return a.updatedAt.localeCompare(b.updatedAt); })[0];
      out.oldName = oldOne.clientName;
      out.oldShownBefore = names.some(function (x) { return x.endsWith(oldOne.clientName); });
      _kanbanPinnedDone[String(oldOne.id)] = true;
      renderKanbanCols(list, wrap);
      var names2 = nameList('시공완료');
      out.pinnedFirst = names2[0].endsWith(oldOne.clientName);
      out.stillTen = names2.length === 10;
      renderKanbanCols(list, wrap, { noLimit: true });
      out.search = n('시공완료'); out.searchTalk = n('상담');
      return out;
    });
    ok(r.done1 === 10 && r.talk1 === 10, '시공완료·상담 칸은 처음에 10장만: ' + r.done1 + ', ' + r.talk1);
    ok(r.doneCount === '10 / 70', '칸 숫자는 표시/전체로 보임: ' + r.doneCount);
    ok(r.pre === 5 && !r.preMore, '10명 이하인 칸(가견적 5명)은 전부 보이고 더 보기 없음: ' + r.pre);
    ok(/나머지 60명/.test(r.btnText), '더 보기 버튼에 남은 인원: ' + r.btnText);
    ok(r.done2 === 20 && r.talk2 === 10, '시공완료 더 보기 1번 → 20장, 다른 칸(상담)은 그대로 10장: ' + r.done2 + ', ' + r.talk2);
    ok(r.done3 === 70 && r.moreGone, '더 보기를 끝까지 누르면 70장 전부, 버튼 사라짐: ' + r.done3);
    ok(r.search === 70 && r.searchTalk === 40, '검색(noLimit)에는 전체: ' + r.search + ', ' + r.searchTalk);
    ok(!r.oldShownBefore, '가장 오래 수정된 고객은 처음 10장에 안 보임(정렬 기준 확인): ' + r.oldName);
    ok(r.pinnedFirst && r.stillTen, JSON.stringify([r.pinnedFirst, r.stillTen]) + ' 방금 옮긴 고객은 10장 밖이어도 맨 앞에 고정(N-354), 장수는 10 유지');
    ok(r.logN === 1 && r.logShown === 10 && r.logCount === '10 / 70' && !r.logHasName, '실제 그려진 장수를 운영 기록(kanban_view)으로 1분에 1번 남김, 고객 이름은 안 담음: ' + r.logN + ',' + r.logShown + ',' + r.logCount);
    ok(errs.length === 0, '자바스크립트 오류 없음' + (errs.length ? ': ' + errs[0] : ''));
  } finally { await browser.close(); server.kill(); }
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
