// tests/kanban-search-staff-filter-check.js
// 2026-12-17 N-357 재현·보호: 진행현황 '검색'(filterPipe)이 실장 권한 필터(filterForStaffWithUnassigned)를 거치는지.
// 기본 화면(renderPipe)은 실장에게 '내 담당 + 미배정'만 보여 주는데, 검색 경로는 필터 없이 전체를 그렸음(dash-kanban.js filterPipe).
// 실제 서버는 DB 규칙(RLS)이 이미 막으므로 평소엔 안 보이지만, 기기에 남은 캐시 등으로 다른 담당자 행이 들어오면 화면이 그대로 보여 줌.
// 이 시험은 loadCustomersAsync를 가짜로 바꿔 다른 담당자 고객이 섞인 목록을 주고, 실장 로그인 상태에서 검색 경로의 카드를 센다.
const path = require('path');
const { launchBrowser, startServer, loginAs, blockRealNetwork } = require('./_helpers');
let fail = 0;
function ok(c, m) { console.log((c ? '✅ ' : '❌ ') + m); if (!c) fail++; }
(async () => {
  const dir = path.resolve(__dirname, '..');
  const port = 27168;
  const server = await startServer(dir, port);
  const browser = await launchBrowser();
  try {
    const page = await browser.newPage();
    const errs = []; page.on('pageerror', e => errs.push(e.message));
    await blockRealNetwork(page);
    await page.goto(`http://localhost:${port}/dah-dashboard.html`, { waitUntil: 'domcontentloaded', timeout: 15000 });
    await new Promise(r => setTimeout(r, 600));
    await loginAs(page, 'staff', null, '가짜실장');
    const r = await page.evaluate(() => {
      function mk(id, name, staff) { return { id: id, clientName: name, phone: '010-0000-' + String(1000 + id), staffName: staff, stage: '상담', price: 100000, depositAmount: 0, balanceAmount: 100000, is_archived: false }; }
      var list = [mk(1, '가짜내고객', '가짜실장'), mk(2, '가짜남의고객', '다른실장'), mk(3, '가짜미배정고객', '미배정')];
      window.loadCustomersAsync = function (cb) { cb(list); };
      var pipe = document.getElementById('pipe') || document.createElement('div'); if (!pipe.parentNode) { pipe.id = 'pipe'; document.body.appendChild(pipe); }
      var wrap = document.getElementById('kanban-wrap');
      if (!wrap) { wrap = document.createElement('div'); wrap.id = 'kanban-wrap'; document.body.appendChild(wrap); }
      function names() { return Array.from(document.querySelectorAll('#kanban-wrap .kanban-item-name')).map(function (n) { return n.textContent.replace(/^[가-힣A-Za-z](?=가짜)/, ''); }); }
      renderPipe(list);
      var base = names();
      filterPipe('');
      var emptySearch = names();
      filterPipe('가짜');
      var searched = names();
      return { role: currentUser && currentUser.role, base: base, emptySearch: emptySearch, searched: searched };
    });
    ok(r.role === 'staff', '실장 권한으로 로그인된 상태: ' + r.role);
    ok(r.base.indexOf('가짜남의고객') === -1 && r.base.indexOf('가짜내고객') !== -1 && r.base.indexOf('가짜미배정고객') !== -1, '기본 화면: 내 고객·미배정만, 남의 고객 없음: ' + JSON.stringify(r.base));
    ok(r.emptySearch.indexOf('가짜남의고객') === -1, '검색어 비움(filterPipe(\'\')): 남의 고객 안 보임: ' + JSON.stringify(r.emptySearch));
    ok(r.searched.indexOf('가짜남의고객') === -1, "검색 '가짜': 남의 고객 안 보임: " + JSON.stringify(r.searched));
    ok(errs.length === 0, '자바스크립트 오류 없음' + (errs.length ? ': ' + errs[0] : ''));
  } finally { await browser.close(); server.kill(); }
  console.log(fail ? '\n❌ 실패 ' + fail + '건' : '\n✅ 전체 통과');
  process.exit(fail ? 1 : 0);
})();
