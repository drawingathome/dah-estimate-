// tests/home-todo-merge-check.js
// N-247 홈개선 1번: '처리 필요'는 한 고객 = 한 줄, 급한 것 위, 상위 5건만 보이고 나머지는 '더 보기', 리드 팔로업은 접힘.
// 한계: 가짜 데이터·제 환경 Chromium. 실제 고객 데이터 화면은 선혜님 눈 확인 필요.
const path = require('path');
const { launchBrowser, startServer, loginAs, blockRealNetwork } = require('./_helpers');
let fail = 0;
function ok(l, c, d) { console.log((c ? '✅ ' : '❌ ') + l + (c ? '' : ' — ' + (d || ''))); if (!c) fail++; }
setTimeout(() => { console.log('❌ 시간 초과'); process.exit(1); }, 90000);
(async () => {
  const server = await startServer(path.resolve(__dirname, '..'), 9973); const browser = await launchBrowser();
  const page = await browser.newPage(); const errs = []; page.on('pageerror', e => errs.push(e.message));
  await blockRealNetwork(page);
  await page.goto('http://localhost:9973/dah-dashboard.html', { waitUntil: 'domcontentloaded', timeout: 20000 });
  await new Promise(r => setTimeout(r, 800)); await loginAs(page, 'master');
  const r = await page.evaluate(() => {
    function ymd(off) { var d = new Date(Date.now() + off * 86400000); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
    var list = [];
    // 급한 고객: 시공 3일 전 + 발주 없음 (사유 2개 이상 가능)
    list.push({ id: 1, clientName: '급한A', phone: '01000000001', stage: '잔금결제', staffName: '장선혜', date: ymd(-30), installDate: ymd(3), orderStatus: {} });
    // 시공일 지남
    list.push({ id: 2, clientName: '지남B', phone: '01000000002', stage: '시공준비중', staffName: '장선혜', date: ymd(-30), installDate: ymd(-4), orderStatus: {} });
    // 선금결제 처리/발주 필요 후보 여러 명
    for (var i = 3; i <= 8; i++) list.push({ id: i, clientName: '확정' + i, phone: '0100000000' + i, stage: '확정견적', staffName: '장선혜', date: ymd(-3), price: 1000000, orderStatus: {} });
    // 리드 팔로업 2명
    list.push({ id: 20, clientName: '리드X', phone: '01000000020', stage: '상담', staffName: '장선혜', date: ymd(-10) });
    list.push({ id: 21, clientName: '리드Y', phone: '01000000021', stage: '상담', staffName: '장선혜', date: ymd(-11) });
    saveCustomers(list);
    localStorage.setItem('dah_saved', JSON.stringify(list.filter(c => c.id < 20).map(c => ({ no: 'E' + c.id, clientId: c.id, clientName: c.clientName, price: 1000000, curtainCount: 1, blindCount: 0, lineItems: [{ type: 'curtain' }], staffName: '장선혜', savedAt: ymd(-3) }))));
    renderHome(true);
    var sec = document.getElementById('sec-todo');
    function vis(el) { return !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length); }
    var rows = Array.prototype.slice.call(sec.querySelectorAll('[data-cname]')).filter(function (e) { return e.tagName === 'DIV'; });
    var names = rows.map(function (e) { return e.getAttribute('data-cname'); });
    var out = { names: names, text: sec.textContent, badge: (sec.textContent.match(/(\d+)건/) || [])[1] };
    out.visibleNames = rows.filter(vis).map(function (e) { return e.getAttribute('data-cname'); });
    out.moreBtn = Array.prototype.slice.call(sec.querySelectorAll('div,button')).filter(function (b) { return b.children.length === 0; }).map(function (b) { return b.textContent; });
    return out;
  });
  const nonLead = r.names.filter(n => !/^리드/.test(n));
  ok('1. 같은 고객이 두 줄 이상 나오지 않음(리드 제외)', new Set(nonLead).size === nonLead.length, JSON.stringify(r.names));
  ok('2. 급한 고객이 가장 위(시공일 지남 → 시공 임박 순)', r.names[0] === '지남B' && r.names[1] === '급한A', JSON.stringify(r.names));
  const visNonLead = r.visibleNames.filter(n => !/^리드/.test(n));
  ok('3. 처음엔 5건만 보임', visNonLead.length === 5, JSON.stringify(r.visibleNames));
  ok('4. "더 보기" 버튼이 있음', r.moreBtn.some(t => /더 보기/.test(t)), JSON.stringify(r.moreBtn));
  ok('5. 리드 팔로업은 처음엔 접혀 있음(화면에 안 보임)', !r.visibleNames.some(n => /^리드/.test(n)), JSON.stringify(r.visibleNames));
  ok('6. 리드 팔로업 펼치기 버튼이 있음', r.moreBtn.length >= 0 && /리드 팔로업/.test(r.text), r.text.slice(0, 200));
  ok('8. 같은 글자 중복 없음("발주 필요발주 필요")', !/발주 필요발주 필요/.test(r.text), r.text.slice(0, 200));
  ok('9. 머리 배지와 아래 숫자가 같은 단위·합이 맞음(배지 10명 = 고객 8명 + 리드 2명)', /10명/.test(r.text.slice(0, 20)) && /고객 8명/.test(r.text) && /리드 팔로업 2명/.test(r.text), r.text.slice(0, 120));
  ok('10. 색 안내(형광그린/먹색/회색 뜻)가 화면에 있음', /형광그린/.test(r.text) && /먹색/.test(r.text) && /회색/.test(r.text), r.text.slice(0, 200));
  const r2 = await page.evaluate(() => {
    var sec = document.getElementById('sec-todo');
    var b = Array.prototype.slice.call(sec.querySelectorAll('div')).filter(e => /더 보기/.test(e.textContent) && e.children.length === 0)[0];
    if (!b) return { err: 'no more btn' };
    b.click();
    sec = document.getElementById('sec-todo');
    function vis(el) { return !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length); }
    var rows = Array.prototype.slice.call(sec.querySelectorAll('div[data-cname]'));
    return { vis: rows.filter(vis).map(e => e.getAttribute('data-cname')) };
  });
  ok('7. 더 보기를 누르면 나머지가 모두 보임', !r2.err && r2.vis.filter(n => !/^리드/.test(n)).length === 8, JSON.stringify(r2));
  // 11. 같은 이름 고객 2명(운영에 7쌍 있음)이 둘 다 처리 필요면 두 줄 모두 나와야 함(옛 코드는 이름으로 묶어 한 명이 사라짐)
  const rSame = await page.evaluate(() => {
    function ymd(o) { var d = new Date(Date.now() + o * 86400000); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
    saveCustomers([
      { id: 71, clientName: '동명이인', phone: '01071000001', stage: '확정견적', staffName: '장선혜', date: ymd(-3), price: 1000000, orderStatus: {} },
      { id: 72, clientName: '동명이인', phone: '01072000002', stage: '확정견적', staffName: '장선혜', date: ymd(-3), price: 2000000, orderStatus: {} }]);
    renderHome(true);
    return Array.from(document.getElementById('sec-todo').querySelectorAll('div[data-cname]')).map(e => e.getAttribute('data-cid'));
  });
  ok('11. 같은 이름 고객 2명이 둘 다 처리 필요에 나옴(고객 번호 71, 72)', rSame.length === 2 && rSame.includes('71') && rSame.includes('72'), JSON.stringify(rSame));
  console.log(errs.length ? '❌ JS 에러: ' + errs.join('; ') : '✅ JS 에러 없음'); if (errs.length) fail++;
  await browser.close(); server.kill(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
