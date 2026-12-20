// tests/delivery-only-line-check.js
// 2026-12-20(N-389~395, 선혜님 '실측 시공 없이 배송으로 들어가는 라인 정리' + 독립 검토 결과 '모두 예'):
// 배송 전용(견적서에 '시공 안함(배송)' 선택) 고객이 입금 후 '잔금결제'에서 멈출 때
//  ① 판정 함수 isDeliveryOnlyCustomer 한 곳  ② 홈 '처리 필요'에 '발송 처리 필요'  ③ '시공일 입력 필요' 대기 문구가 안 붙음
//  ④ 일정확정·방문 전날(실측·시공 안내) 알림톡이 '지금 할 일'에 안 오름  ⑤ 알림톡 환불 안내에 '실측 수수료 10만원'이 안 붙음.
// 일반(시공 있는) 고객은 예전 그대로여야 하므로 대조군(9602)도 같이 확인한다.
const path = require('path');
const { launchBrowser, startServer, loginAs, blockRealNetwork } = require('./_helpers');
(async () => {
  const dir = path.resolve(__dirname, '..');
  const port = 24907;
  const server = await startServer(dir, port);
  const browser = await launchBrowser();
  const page = await browser.newPage();
  const errs = []; page.on('pageerror', e => errs.push(e.message));
  page.on('dialog', async d => { try { await d.accept(); } catch (e) {} });
  await blockRealNetwork(page);
  await page.setViewport({ width: 390, height: 900 });
  await page.goto(`http://localhost:${port}/dah-dashboard.html`, { waitUntil: 'domcontentloaded', timeout: 15000 });
  await new Promise(r => setTimeout(r, 700));
  await loginAs(page, 'master');
  const log = []; const ok = (l, c, d) => log.push((c ? '✅ ' : '❌ ') + l + (!c && d !== undefined ? ' — ' + JSON.stringify(d) : ''));
  const r = await page.evaluate(() => {
    localStorage.setItem('dah_saved', JSON.stringify([
      { id: 'e9601', clientId: 9601, clientName: '배송시험', region: '', deliveryOnly: true, isArchived: false, savedAt: '2026-12-01T01:00:00Z' },
      { id: 'e9602', clientId: 9602, clientName: '시공시험', region: '서울', deliveryOnly: false, isArchived: false, savedAt: '2026-12-01T01:00:00Z' }]));
    const base = { stage: '잔금결제', date: todayStr(), price: 215000, depositAmount: 215000, balanceAmount: 0, staffName: '마스터', measureDate: '2026-12-10' };
    saveCustomers([Object.assign({ id: 9601, clientName: '배송시험', phone: '01000009601' }, base), Object.assign({ id: 9602, clientName: '시공시험', phone: '01000009602' }, base)]);
    const cs = loadCustomers(); const d = cs.find(c => c.id === 9601), n = cs.find(c => c.id === 9602);
    const out = {
      isD: isDeliveryOnlyCustomer(d), isN: isDeliveryOnlyCustomer(n), isNull: isDeliveryOnlyCustomer(null),
      waitD: getOrderWaitLabels(d), waitN: getOrderWaitLabels(n),
      dueD: getDueAlimKeys(d), dueN: getDueAlimKeys(n),
      refundD: guessContextVars(d).refundNote, refundN: guessContextVars(n).refundNote,
      payD: getPayStatus(d).state
    };
    renderHome(true);
    out.homeText = document.body.textContent;
    return out;
  });
  await new Promise(r2 => setTimeout(r2, 600));
  const homeText = await page.evaluate(() => document.body.textContent);
  ok('1. 판정 함수: 배송 전용=true, 일반=false, 없음=false', r.isD === true && r.isN === false && r.isNull === false, [r.isD, r.isN, r.isNull]);
  ok('2. (전제) 배송 고객이 입금 완료(full) 상태', r.payD === 'full', r.payD);
  ok('3. 배송 전용은 "시공일 입력 필요" 대기 문구가 안 붙고, 일반 고객은 그대로 붙음', r.waitD.length === 0 && r.waitN.indexOf('시공일 입력 필요') !== -1, [r.waitD, r.waitN]);
  ok('4. 홈 처리 필요에 배송 고객은 "발송 처리 필요"가 뜸', homeText.indexOf('발송 처리 필요') !== -1, homeText.indexOf('배송시험') !== -1);
  ok('5. 일반 고객은 "발송 처리 필요"가 안 뜸(1건만)', (homeText.match(/발송 처리 필요/g) || []).length === 1, (homeText.match(/발송 처리 필요/g) || []).length);
  ok('6. 일반 고객은 일정확정 알림톡이 "지금 할 일"에 있음(대조군)', r.dueN.indexOf('tB_schedule_confirm') !== -1, r.dueN);
  ok('7. 배송 전용은 일정확정·방문 전날 알림톡이 "지금 할 일"에 없음', r.dueD.indexOf('tB_schedule_confirm') === -1 && r.dueD.indexOf('tA_visit_dday') === -1, r.dueD);
  ok('8. 배송 전용은 결제 안내(tC_payment)는 그대로 남음', r.dueD.indexOf('tC_payment') !== -1, r.dueD);
  ok('9. 일반 고객 환불 안내에는 실측 수수료 10만원이 있고(대조군), 배송 전용에는 없음', r.refundN.indexOf('수수료') !== -1 && r.refundD.indexOf('수수료') === -1, [r.refundN, r.refundD]);
  ok('10. 화면 오류 없음', errs.length === 0, errs);
  await browser.close(); server.kill();
  log.forEach(l => console.log(l));
  const f = log.filter(l => l.startsWith('❌')).length;
  console.log(f === 0 ? '\n전체 통과' : '\n실패 ' + f + '건');
  process.exit(f === 0 ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
