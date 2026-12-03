// tests/refund-method-check.js (N-244, 2026-12-03) 환불 방법 칸·합계 자동 나눔·세무 CSV 방법 출력
// 한계: 서버(sbXHR)와 DB는 가짜(메모리 모형)다. 실제 SQL은 db/test/refund_method_check.js(임시 PostgreSQL)에서 따로 시험한다.
const path = require('path');
const { launchBrowser, startServer, loginAs, blockRealNetwork } = require('./_helpers');
let fail = 0;
function ok(c, m, d) { console.log((c ? '✅ ' : '❌ ') + m + (c || d === undefined ? '' : ' — ' + JSON.stringify(d))); if (!c) fail++; }
const SETUP = function () {
  window.__t = { calls: [], alerts: [], confirms: [] };
  const T = window.__t;
  // 오다금 모형: 선금 571,000(카드) + 잔금 611,000(카드)
  T.est = { id: 'est-1', depositAmount: 571000, depositDate: '2026-10-12', depositMethod: '카드', balanceAmount: 611000, balanceDate: '2026-10-22', balanceMethod: '카드',
    refundRows: [{ id: 'old1', entry_type: 'refund', slot: 'deposit', amount: 1000, paid_date: '2026-10-12', pay_method: '카드', refund_date: '2026-10-20', reason: '옛 환불' }] };
  window.alert = m => T.alerts.push(String(m));
  window.confirm = m => { T.confirms.push(String(m)); return true; };
  window.showToast = () => {}; window.loadCustomersAsync = cb => { cb && cb(); }; window.closeDetail = () => {}; window.openDetail = () => {};
  window.sbXHR = (method, p, d, cb) => { T.calls.push({ p, d }); cb(null, 'new-id'); };
  T.box = document.createElement('div'); document.body.appendChild(T.box);
  appendRefundSection(T.box, T.est, { id: 257, clientName: '오다금' });
  T.sels = () => Array.from(T.box.querySelectorAll('select'));
  T.byPh = ph => T.box.querySelector('input[placeholder^="' + ph + '"]');
};
(async () => {
  const dir = path.resolve(__dirname, '..');
  const port = 27392;
  const server = await startServer(dir, port);
  const browser = await launchBrowser();
  try {
    const page = await browser.newPage();
    const errs = []; page.on('pageerror', e => errs.push(e.message));
    await blockRealNetwork(page);
    await page.goto(`http://localhost:${port}/dah-dashboard.html`, { waitUntil: 'domcontentloaded', timeout: 15000 });
    await new Promise(r => setTimeout(r, 600));
    await loginAs(page, 'master');
    await page.evaluate(SETUP);
    const r = await page.evaluate(() => {
      const T = window.__t, o = {};
      const sels = T.sels();
      o.selCount = sels.length;
      const msel = sels.find(s => Array.from(s.options).some(x => x.value === '현금'));
      o.methodOpts = msel ? Array.from(msel.options).map(x => x.value) : null;
      const slotSel = sels.find(s => Array.from(s.options).some(x => x.value === 'deposit'));
      o.slotOpts = Array.from(slotSel.options).map(x => x.value);
      o.legacyLine = Array.from(T.box.querySelectorAll('.refund-line')).map(l => l.textContent)[0];
      // (1) 방법을 안 고르면 막힘
      if (o.slotOpts.includes('total')) { slotSel.value = 'total'; slotSel.dispatchEvent(new Event('change')); }
      T.byPh('환불 금액').value = '840,000'; T.byPh('환불 금액').dispatchEvent(new Event('input'));
      T.byPh('환불 사유').value = '원단 품절 컴플레인';
      Array.from(T.box.querySelectorAll('button')).find(b => b.textContent === '환불 처리').click();
      o.noMethodAlert = T.alerts.slice(); o.callsNoMethod = T.calls.length;
      // (2) 현금 선택 → 합계 RPC 한 번
      if (msel) msel.value = '현금';
      Array.from(T.box.querySelectorAll('button')).find(b => b.textContent === '환불 처리').click();
      o.calls = T.calls.slice(); o.confirm = T.confirms[T.confirms.length - 1] || '';
      // (3) 합계가 받은 돈보다 크면 막힘
      T.calls.length = 0; T.alerts.length = 0;
      T.byPh('환불 금액').value = '1,200,000'; T.byPh('환불 금액').dispatchEvent(new Event('input'));
      const b2 = Array.from(T.box.querySelectorAll('button')).find(b => b.textContent === '환불 처리' || b.textContent === '처리 중…'); b2.disabled = false; b2.click();
      o.overAlert = T.alerts.slice(); o.overCalls = T.calls.length;
      // (4) 유틸·CSV
      const eff = getEffectiveRefunds({ refundRows: [{ id: 'a', entry_type: 'refund', slot: 'balance', amount: 5, paid_date: '2026-10-22', refund_method: '현금', refund_date: '2026-12-03' }] });
      o.effMethod = eff[0] && eff[0].refundMethod;
      o.csv = taxRowsToCsv([{ date: '2026-12-03', customer: '오다금', staff: 'x', kind: '환불', amount: -611000, method: '현금', receipt: '', note: '' },
                            { date: '2026-12-03', customer: '옛', staff: 'x', kind: '환불', amount: -1000, method: '', receipt: '', note: '' }], '2026-12');
      return o;
    });
    ok(r.methodOpts && ['카드취소', '현금', '계좌이체'].every(v => r.methodOpts.includes(v)), '환불 방법 선택칸(카드취소·현금·계좌이체)이 있다', r.methodOpts);
    ok(r.slotOpts && r.slotOpts.includes('total'), '선금·잔금 둘 다 있으면 "합계(잔금부터 자동 나눔)" 선택지가 있다', r.slotOpts);
    ok(/방법 미기록/.test(r.legacyLine || ''), '방법이 없는 옛 환불 줄은 "방법 미기록"으로 보인다(원 결제 방법을 환불 방법처럼 보이지 않음)', r.legacyLine);
    ok(/방법/.test((r.noMethodAlert || []).join('|')) && r.callsNoMethod === 0, '환불 방법을 안 고르면 안내하고 서버로 안 보낸다', r.noMethodAlert);
    const c0 = (r.calls || [])[0];
    ok(r.calls.length === 1 && c0 && /rpc\/register_refund_total$/.test(c0.p) && c0.d.p_total === 840000 && c0.d.p_method === '현금' && c0.d.p_estimate_id === 'est-1', '합계 84만원+현금 → register_refund_total 한 번(원자적)', r.calls);
    ok(/잔금 611,000원/.test(r.confirm) && /선금 229,000원/.test(r.confirm) && /현금/.test(r.confirm), '확인창에 잔금 611,000원 + 선금 229,000원 나눔과 환불 방법이 보인다', r.confirm);
    ok(r.overCalls === 0 && /큽니다|클 수 없/.test((r.overAlert || []).join('|')), '합계가 받은 돈(1,182,000원)보다 크면 막는다', r.overAlert);
    ok(r.effMethod === '현금', 'getEffectiveRefunds가 환불 방법을 돌려준다', r.effMethod);
    ok(/환불,'?-611000,현금/.test(r.csv.replace(/"/g, '')) && /\(환불-현금\)/.test(r.csv) && /\(환불-방법 미기록\)/.test(r.csv), '세무사용 CSV: 환불 줄에 방법이 나오고 방법별 합계에 (환불-현금)·(환불-방법 미기록)이 나뉜다', r.csv);
    ok(errs.length === 0, '자바스크립트 오류 없음 ' + errs[0]);
  } finally { await browser.close(); server.kill(); }
  console.log(fail ? '\n❌ 실패 ' + fail + '건' : '\n✅ 전체 통과(환불 방법·합계 — 가짜 서버 시험)');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
