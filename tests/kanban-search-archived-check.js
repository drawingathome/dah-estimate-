// tests/kanban-search-archived-check.js
// 2026-12-10 N-292: 진행현황 '검색'(filterPipe)이 보관(삭제 처리, is_archived=true) 고객까지 카드로 보여주던 문제.
// 김명석(활성 97 + 보관 382)을 검색하면 카드가 2장 뜸. 기본 화면(renderPipeKanban)은 보관을 걸러내는데 검색 경로만 안 걸렀음.
// 이 시험은 loadCustomersAsync를 가짜로 바꿔 filterPipe를 실제로 실행하고 화면의 카드를 센다(vm 아님, 실제 브라우저 화면).
const path = require('path');
const { launchBrowser, startServer, loginAs, blockRealNetwork } = require('./_helpers');
let fail = 0;
function ok(c, m) { console.log((c ? '✅ ' : '❌ ') + m); if (!c) fail++; }
(async () => {
  const dir = path.resolve(__dirname, '..');
  const port = 27164;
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
      var list = [
        { id: 97, clientName: '김명석', phone: '010-3716-5980', staffName: '마스터', stage: '시공완료', price: 3407600, performanceRevenue: 3407600, depositAmount: 0, balanceAmount: 3407600, is_archived: false },
        { id: 382, clientName: '김명석', phone: '010-3716-5980', staffName: '마스터', stage: '시공완료', price: 627600, performanceRevenue: 627600, depositAmount: 0, balanceAmount: 627600, is_archived: true },
        { id: 500, clientName: '이영희', phone: '010-1111-2222', staffName: '마스터', stage: '시공완료', price: 100000, depositAmount: 0, balanceAmount: 100000, is_archived: false }
      ];
      // 서버 대신 이 목록을 돌려주는 가짜 로더(filterPipe가 보관 포함 전체를 받는 상황을 그대로 재현)
      window.loadCustomersAsync = function (cb) { cb(list); };
      var pipe = document.getElementById('pipe') || document.createElement('div'); if (!pipe.parentNode) { pipe.id = 'pipe'; document.body.appendChild(pipe); }
      var wrap = document.getElementById('kanban-wrap');
      if (!wrap) { wrap = document.createElement('div'); wrap.id = 'kanban-wrap'; document.body.appendChild(wrap); }
      // 카드 이름 앞에는 담당자 뱃지 글자(예: '마')가 붙어 있어 이름 부분만 비교
      function names() { return Array.from(document.querySelectorAll('#kanban-wrap .kanban-item-name')).map(function (n) { var t = n.textContent; return t.replace(/^마(?=김|이)/, ''); }); }
      filterPipe('김명석');
      var searched = names();
      filterPipe('');
      var empty = names();
      return { searched: searched, empty: empty };
    });
    ok(r.searched.length === 1 && r.searched[0] === '김명석', '김명석 검색 → 카드 1장만(활성 97번): ' + JSON.stringify(r.searched));
    ok(r.empty.indexOf('김명석') !== -1 && r.empty.filter(function (n) { return n === '김명석'; }).length === 1, '검색어 비움 → 김명석은 1장, 보관 고객은 안 보임: ' + JSON.stringify(r.empty));
    ok(r.empty.indexOf('이영희') !== -1, '일반 고객(이영희)은 그대로 보임');
    ok(errs.length === 0, '자바스크립트 오류 없음' + (errs.length ? ': ' + errs[0] : ''));
  } finally { await browser.close(); server.kill(); }
  console.log(fail ? '\n❌ 실패 ' + fail + '건' : '\n✅ 전체 통과');
  process.exit(fail ? 1 : 0);
})();
