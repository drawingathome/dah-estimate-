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
      for (var j = 0; j < 40; j++) list.push({ id: 2000 + j, clientName: '상담' + j, staffName: '마스터', stage: '상담', price: 1000 });
      var wrap = document.createElement('div'); wrap.id = 'kanban-wrap'; document.body.appendChild(wrap);
      renderKanbanCols(list, wrap);
      var cols = Array.from(wrap.querySelectorAll('.kanban-col'));
      function col(label) { return cols.filter(function (c) { return c.querySelector('.kanban-label').textContent === label; })[0]; }
      var out = {};
      out.done1 = col('시공완료').querySelectorAll('.kanban-item').length;
      out.doneCount = col('시공완료').querySelector('.kanban-count').textContent;
      out.talk = col('상담').querySelectorAll('.kanban-item').length;
      out.talkMore = !!col('상담').querySelector('.kanban-more');
      var btn = col('시공완료').querySelector('.kanban-more');
      out.btnText = btn ? btn.textContent : '';
      btn.click();
      out.done2 = wrap.querySelectorAll('.kanban-col')[8] ? 0 : 0;
      cols = Array.from(wrap.querySelectorAll('.kanban-col'));
      out.done2 = col('시공완료').querySelectorAll('.kanban-item').length;
      col('시공완료').querySelector('.kanban-more').click();
      cols = Array.from(wrap.querySelectorAll('.kanban-col'));
      out.done3 = col('시공완료').querySelectorAll('.kanban-item').length;
      out.moreGone = !col('시공완료').querySelector('.kanban-more');
      // N-354: 정렬(최근 수정 먼저)·방금 옮긴 고객 고정
      _kanbanDoneShown = 30;
      renderKanbanCols(list, wrap);
      cols = Array.from(wrap.querySelectorAll('.kanban-col'));
      var names = Array.from(col('시공완료').querySelectorAll('.kanban-item-name')).map(function (n) { return n.textContent; });
      out.firstUpd = names[0];
      var oldOne = list.filter(function (c) { return c.stage === '시공완료'; }).sort(function (a, b) { return a.updatedAt.localeCompare(b.updatedAt); })[0];
      out.oldName = oldOne.clientName;
      out.oldShownBefore = names.some(function (n) { return n.endsWith(oldOne.clientName); });
      _kanbanPinnedDone[String(oldOne.id)] = true;
      renderKanbanCols(list, wrap);
      cols = Array.from(wrap.querySelectorAll('.kanban-col'));
      var names2 = Array.from(col('시공완료').querySelectorAll('.kanban-item-name')).map(function (n) { return n.textContent; });
      out.pinnedFirst = names2[0].endsWith(oldOne.clientName);
      out.stillThirty = names2.length === 30;
      renderKanbanCols(list, wrap, { noLimit: true });
      cols = Array.from(wrap.querySelectorAll('.kanban-col'));
      out.search = col('시공완료').querySelectorAll('.kanban-item').length;
      return out;
    });
    ok(r.done1 === 30, '시공완료 칸은 처음에 30장만: ' + r.done1);
    ok(r.doneCount === '30 / 70', '칸 숫자는 표시/전체로 보임: ' + r.doneCount);
    ok(r.talk === 40 && !r.talkMore, '다른 칸(상담 40명)은 제한 없음: ' + r.talk);
    ok(/나머지 40명/.test(r.btnText), '더 보기 버튼에 남은 인원: ' + r.btnText);
    ok(r.done2 === 60, '더 보기 1번 → 60장: ' + r.done2);
    ok(r.done3 === 70 && r.moreGone, '더 보기 2번 → 70장 전부, 버튼 사라짐: ' + r.done3);
    ok(r.search === 70, '검색(noLimit)에는 전체 70장: ' + r.search);
    ok(!r.oldShownBefore, '가장 오래 수정된 고객은 처음 30장에 안 보임(정렬 기준 확인): ' + r.oldName);
    ok(r.pinnedFirst && r.stillThirty, JSON.stringify([r.pinnedFirst,r.stillThirty]) + ' '+ '방금 시공완료로 옮긴 고객은 30장 밖이어도 맨 앞에 고정(N-354), 장수는 30 유지');
    ok(errs.length === 0, '자바스크립트 오류 없음' + (errs.length ? ': ' + errs[0] : ''));
  } finally { await browser.close(); server.kill(); }
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
