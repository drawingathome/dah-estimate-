// N-271(실제 화면): 가짜 서버가 고객 3명 + 기록 표(오지은 실장 → 1명)를 주면, 마스터 로그인 화면(칸반·고객 상세 머리줄)에 "원 오지은" 꼬리표가 실제로 그려지는지.
// 실장 로그인에서는 기록 표를 아예 요청하지 않는지도 확인.
const path = require('path');
const { launchBrowser, startServer, loginAs, blockRealNetwork } = require('./_helpers');
let fail = 0;
function ok(c, m) { console.log((c ? '✅ ' : '❌ ') + m); if (!c) fail++; }
const H = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' };
async function scenario(who, port, dir) {
  const server = await startServer(dir, port);
  const browser = await launchBrowser();
  const out = { logRequested: false };
  try {
    const page = await browser.newPage();
    const errs = []; page.on('pageerror', e => errs.push(e.message)); out.errs = errs;
    await blockRealNetwork(page); // 로그인까지는 공용 가짜 서버가 처리
    await page.goto(`http://localhost:${port}/dah-dashboard.html`, { waitUntil: 'domcontentloaded', timeout: 15000 });
    await new Promise(r => setTimeout(r, 600));
    await loginAs(page, who, undefined, who === 'master' ? undefined : '오지은 실장');
    page.removeAllListeners('request'); // 로그인 뒤에는 이 시험의 가짜 서버(고객 3명 + 기록 표)로 교체
    page.on('request', (req) => {
      const url = req.url();
      if (url.includes('supabase.co')) {
        if (req.method() === 'OPTIONS') return req.respond({ status: 204, headers: H });
        let body = '[]';
        if (url.includes('/rest/v1/staff_reassign_log')) { out.logRequested = true; body = JSON.stringify([{ row_id: '911', from_staff: '오지은 실장', moved_at: '2026-12-06T13:57:30Z' }]); }
        else if (url.includes('/rest/v1/customers?select=*')) body = JSON.stringify([
          { id: 911, client_name: '옛오지은고객', staff_name: '마스터', stage: '가견적', price: 1000000, deposit_amount: 0, balance_amount: 0, is_archived: false },
          { id: 912, client_name: '원래내고객', staff_name: '마스터', stage: '가견적', price: 2000000, deposit_amount: 0, balance_amount: 0, is_archived: false },
          { id: 913, client_name: '지금도오지은', staff_name: '오지은 실장', stage: '가견적', price: 500000, deposit_amount: 0, balance_amount: 0, is_archived: false }]);
        return req.respond({ status: 200, contentType: 'application/json', headers: H, body });
      }
      if (url.startsWith('http://localhost') || url.startsWith('http://127.0.0.1')) req.continue(); else req.abort();
    });
    out.r = await page.evaluate(() => new Promise((resolve) => {
      localStorage.setItem('dah_saved', JSON.stringify([]));
      loadCustomersAsync(function (list) {
        var wrap = document.createElement('div'); document.body.appendChild(wrap);
        renderKanbanCols(list, wrap);
        var items = Array.from(wrap.querySelectorAll('.kanban-item-name')).map(function (n) { return n.textContent; });
        var hdr = document.createElement('div'); hdr.id = 'x';
        resolve({ n: list.length, items: items, tags: wrap.querySelectorAll('.orig-staff-tag').length,
          detail: (typeof renderOrigStaffTag === 'function') ? renderOrigStaffTag(list.filter(function (c) { return c.id == 911; })[0]) : 'NOFN',
          detailMine: (typeof renderOrigStaffTag === 'function') ? renderOrigStaffTag(list.filter(function (c) { return c.id == 912; })[0]) : 'NOFN' });
      }, true);
    }));
  } finally { await browser.close(); server.kill(); }
  return out;
}
(async () => {
  const dir = path.resolve(__dirname, '..');
  const m = await scenario('master', 27171, dir);
  console.log('master →', JSON.stringify(m.r));
  ok(m.logRequested, '마스터: 기록 표를 요청함');
  ok(m.r && m.r.n === 3, '마스터: 고객 3명이 불러와짐');
  ok(m.r && m.r.tags === 1, '마스터: 칸반에 꼬리표가 정확히 1개 그려짐(옛 오지은 고객만)');
  ok(m.r && m.r.items.some(t => /옛오지은고객/.test(t) && /원 오지은/.test(t)), '마스터: 꼬리표가 "옛오지은고객" 이름 칸에 붙음');
  ok(m.r && m.r.items.filter(t => /원 오지은/.test(t)).length === 1, '마스터: 원래 내 고객·지금도 오지은 담당 고객에는 안 붙음');
  ok(m.r && /원 오지은/.test(m.r.detail) && m.r.detailMine === '', '마스터: 고객 상세용 꼬리표도 같은 규칙');
  ok(m.errs.length === 0, '마스터: 자바스크립트 오류 없음' + (m.errs[0] ? ': ' + m.errs[0] : ''));
  const s = await scenario('오지은', 27172, dir);
  console.log('staff →', JSON.stringify(s.r));
  ok(!s.logRequested, '실장 로그인: 기록 표를 아예 요청하지 않음');
  ok(s.r && s.r.tags === 0, '실장 로그인: 꼬리표 0개');
  console.log(fail ? '\n❌ 실패 ' + fail + '건' : '\n✅ 전체 통과');
  process.exit(fail ? 1 : 0);
})();
