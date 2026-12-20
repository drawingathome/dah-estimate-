// tests/staff-other-customers-readonly-check.js
// 2026-12-20 N-399~401 (선혜님 'B-전체': 실장도 다른 담당자 고객을 '볼 수만' 있게): DB가 전체 조회를 허용해도
//  ① 실장 화면용 목록·기기 저장소(dah_customers)에는 본인 담당+미배정만 들어간다(홈·칸반·캘린더·매출·알림이 모두 이 목록을 씀)
//  ② 다른 담당자 고객은 메모리의 별도 목록에만 두고, 검색할 때만 '읽기 전용' 줄(열기·수정 버튼 없음)로 보여 준다
//  ③ 실시간 변경으로 들어온 다른 담당자 행도 화면용 목록에 안 섞인다  ④ 마스터는 예전 그대로 전체
const path = require('path');
const { launchBrowser, startServer, loginAs, blockRealNetwork } = require('./_helpers');
let fail = 0;
function ok(c, m) { console.log((c ? '✅ ' : '❌ ') + m); if (!c) fail++; }
const ROWS = [
  { id: 1, client_name: '가짜내고객', phone: '010-0000-1001', staff_name: '가짜실장', stage: '상담', price: 100000, deposit_amount: 0, balance_amount: 0, is_archived: false },
  { id: 2, client_name: '가짜남의고객', phone: '010-0000-1002', staff_name: '다른실장', stage: '선금결제', price: 300000, deposit_amount: 100000, balance_amount: 0, is_archived: false },
  { id: 3, client_name: '가짜미배정고객', phone: '010-0000-1003', staff_name: '미배정', stage: '상담', price: 0, deposit_amount: 0, balance_amount: 0, is_archived: false },
  { id: 4, client_name: '가짜마스터고객', phone: '010-0000-1004', staff_name: '마스터', stage: '시공완료', price: 500000, deposit_amount: 500000, balance_amount: 0, is_archived: false }
];
(async () => {
  const dir = path.resolve(__dirname, '..');
  const port = 27169;
  const server = await startServer(dir, port);
  const browser = await launchBrowser();
  try {
    for (const role of ['staff', 'master']) {
      const page = await browser.newPage();
      const errs = []; page.on('pageerror', e => errs.push(e.message));
      page.on('dialog', async d => { try { await d.accept(); } catch (e) {} });
      await blockRealNetwork(page);
      await page.goto(`http://localhost:${port}/dah-dashboard.html`, { waitUntil: 'domcontentloaded', timeout: 15000 });
      await new Promise(r => setTimeout(r, 600));
      if (role === 'staff') await loginAs(page, 'staff', null, '가짜실장'); else await loginAs(page, 'master');
      const r = await page.evaluate(async (ROWS, role) => {
        window.sbXHR = function (m, p, b, cb) { if (m === 'GET' && p.indexOf('customers?select') === 0) cb(null, JSON.parse(JSON.stringify(ROWS))); else cb(null, []); };
        await new Promise(res => loadCustomersAsync(res, true));
        const out = { mine: loadCustomers().map(c => c.clientName), others: getOtherStaffCustomers().map(c => c.clientName), ls: localStorage.getItem('dah_customers') || '' };
        // 검색 화면(검색어 있음 / 없음)
        const input = document.getElementById('cust-search');
        function listText() { return document.getElementById('search-list').textContent; }
        input.value = ''; renderSearch(); out.noQueryHasOthers = !!document.querySelector('#search-list .other-staff-row');
        input.value = '남의'; renderSearch();
        out.rows = Array.from(document.querySelectorAll('#search-list .other-staff-row')).length;
        out.clickable = Array.from(document.querySelectorAll('#search-list .cust-item')).map(n => n.textContent).join('|');
        out.head = (document.querySelector('#search-list .other-staff-head') || {}).textContent || '';
        out.rowText = (document.querySelector('#search-list .other-staff-row') || {}).textContent || '';
        out.buttons = document.querySelectorAll('#search-list .other-staff-row button').length;
        input.value = '내고객'; renderSearch(); out.ownQueryOthers = document.querySelectorAll('#search-list .other-staff-row').length;
        // 실시간: 다른 담당자 행이 들어와도 화면용 목록에 안 섞임
        input.value = '';
        if (typeof _handleRealtimeCustomerChange === 'function') {
          _handleRealtimeCustomerChange({ eventType: 'INSERT', new: { id: 9, client_name: '가짜실시간남의', phone: '010-0000-1009', staff_name: '다른실장', stage: '상담', price: 1, is_archived: false }, old: {} });
          _handleRealtimeCustomerChange({ eventType: 'UPDATE', new: { id: 1, client_name: '가짜내고객', phone: '010-0000-1001', staff_name: '다른실장', stage: '상담', price: 100000, is_archived: false }, old: {} });
        }
        out.afterRealtime = loadCustomers().map(c => c.clientName);
        out.afterRealtimeOthers = getOtherStaffCustomers().map(c => c.clientName);
        return out;
      }, ROWS, role);
      if (role === 'staff') {
        ok(JSON.stringify(r.mine.sort()) === JSON.stringify(['가짜내고객', '가짜미배정고객']), '[실장] 화면용 목록: 내 고객+미배정만(남의·마스터 고객 없음): ' + JSON.stringify(r.mine));
        ok(r.ls.indexOf('가짜남의고객') === -1 && r.ls.indexOf('가짜마스터고객') === -1, '[실장] 기기 저장소(dah_customers)에 남의 고객 없음');
        ok(r.others.length === 2 && r.others.indexOf('가짜남의고객') !== -1 && r.others.indexOf('가짜마스터고객') !== -1, '[실장] 볼 수만 있는 고객은 별도 목록(메모리)에: ' + JSON.stringify(r.others));
        ok(r.noQueryHasOthers === false, '[실장] 검색어가 없으면 읽기 전용 줄이 안 뜸');
        ok(r.rows === 1 && r.head.indexOf('보기만 가능') !== -1, "[실장] 검색 '남의'에서 읽기 전용 1줄 + '보기만 가능' 머리글: " + r.head + ' / ' + r.rows);
        ok(r.rowText.indexOf('다른실장 담당') !== -1 && r.rowText.indexOf('300,000') !== -1, '[실장] 읽기 전용 줄에 담당자·금액이 보임: ' + r.rowText);
        ok(r.clickable.indexOf('가짜남의고객') === -1 && r.buttons === 0, '[실장] 읽기 전용 줄은 열기(cust-item)·버튼 없음');
        ok(r.ownQueryOthers === 0, "[실장] 내 고객만 검색하면 읽기 전용 줄이 안 뜸");
        ok(r.afterRealtime.indexOf('가짜실시간남의') === -1, '[실장] 실시간으로 들어온 남의 고객이 화면용 목록에 안 섞임: ' + JSON.stringify(r.afterRealtime));
        ok(r.afterRealtime.indexOf('가짜내고객') === -1 && r.afterRealtimeOthers.indexOf('가짜내고객') !== -1, '[실장] 내 고객이 다른 담당으로 옮겨지면 내 목록에서 빠지고 읽기 전용 목록으로 감');
      } else {
        ok(r.mine.length === 4 && r.others.length === 0, '[마스터] 예전 그대로 전체 4명, 읽기 전용 목록 없음: ' + JSON.stringify([r.mine.length, r.others.length]));
        ok(r.rows === 0, '[마스터] 읽기 전용 줄 없음');
      }
      ok(errs.length === 0, '[' + role + '] 자바스크립트 오류 없음' + (errs.length ? ': ' + errs[0] : ''));
      await page.close();
    }
  } finally { await browser.close(); server.kill(); }
  console.log(fail ? '\n❌ 실패 ' + fail + '건' : '\n✅ 전체 통과');
  process.exit(fail ? 1 : 0);
})();
