const path = require('path');
const { launchBrowser, startServer, loginAs, blockRealNetwork } = require('./_helpers');

const VP_WIDTH = parseInt(process.argv[2]) || 390;
const VP_HEIGHT = VP_WIDTH >= 1024 ? 1000 : 900;
const VP_LABEL = VP_WIDTH >= 1024 ? 'PC' : '모바일';

async function run() {
  const dir = path.resolve(__dirname, '..');
  const port = 9860 + (VP_WIDTH >= 1024 ? 1 : 0);
  const server = await startServer(dir, port);
  const browser = await launchBrowser();
  const page = await browser.newPage();
  const jsErrors = [];
  page.on('pageerror', e => jsErrors.push(e.message));
  // 2026-09-21(견적서별 결제 관리 전환 재검증 중 발견): 발주탭 체크박스는
  // 클릭시 prompt()로 "실제 발주하신 거래처명"을 물어보고, 빈 값이면
  // 완료 처리 자체를 취소하는 안전장치가 있음(dash-customer-order.js) -
  // 지금까지 d.accept()만 하고 텍스트를 안 채워서, 8번 검증(발주 전부
  // 체크)이 실제로는 매번 "거래처 미입력으로 취소됨" 상태였던 것으로
  // 보임. type이 'prompt'일 때만 텍스트를 채워서 그 외 confirm/alert는
  // 기존처럼 그대로 accept.
  page.on('dialog', async d => { try { await d.accept(d.type() === 'prompt' ? '테스트거래처' : undefined); } catch (e) {} });
  await blockRealNetwork(page);
  await page.setViewport({ width: VP_WIDTH, height: VP_HEIGHT });
  await page.goto(`http://localhost:${port}/dah-dashboard.html`, { waitUntil: 'domcontentloaded', timeout: 15000 });
  await new Promise(r => setTimeout(r, 700));
  await loginAs(page, 'master');

  const log = [];
  function ok(label, cond, detail) { log.push((cond ? '✅' : '❌') + ' ' + label + (detail !== undefined ? ' — ' + detail : '')); }
  async function wait(ms) { await new Promise(res => setTimeout(res, ms || 250)); }

  let r;

  await wait();
  r = await page.evaluate(() => {
    saveCustomers([{ id: 5000, clientName: '생애주기A', phone: '01055512345', addr: '서울시', stage: '방문예약', staffName: '마스터', date: todayStr(), price: 3000000 }]);
    goTab('home'); renderHome(true);
    return document.getElementById('sec-stage').textContent.includes('방문예약');
  });
  ok('1. 방문예약 생성 후 진행현황에 반영', r === true);

  await wait();
  r = await page.evaluate(() => {
    var arr = loadCustomers(); var c = arr.find(x=>x.id===5000);
    c.stage = '상담'; saveCustomers(arr);
    c.stage = '가견적'; saveCustomers(arr);
    renderHome(true);
    return loadCustomers().find(x=>x.id===5000).stage;
  });
  ok('2. 상담→가견적 수동전환', r === '가견적', r);

  await wait();
  r = await page.evaluate(async () => {
    openDetail('생애주기A', 5000);
    await new Promise(res => setTimeout(res, 400));
    var amt = document.querySelector('input[placeholder="선금 금액"]');
    var date = document.querySelectorAll('#detail-pay-body input[type="date"]')[0];
    var btn = Array.from(document.querySelectorAll('#detail-pay-body button, #detail-pay-body span')).find(b => b.textContent.trim() === '선금 저장');
    amt.value = '1500000'; if (date) date.value = todayStr();
    // 2026-12-11(N-302): 결제 저장이 서버에서 실패하면 단계를 옮기지 않게 바뀜. 이 시험은 '저장 성공 시 선금결제로 넘어가는지'를 보므로 저장 요청을 성공으로 흉내 냄(실패 쪽은 auth-expiry-retry-check 5-3·5b가 검사)
    window.__origSbXHR = window.sbXHR;
    window.sbXHR = function (method, path, body, cb) { if (method === 'PATCH' && /^(estimates|customers)\?/.test(path) && !(body && body.stage && Object.keys(body).length === 1)) { setTimeout(function () { cb(null, null); }, 0); return; } return window.__origSbXHR.apply(this, arguments); };
    btn.click();
    // 2026-09-21: savePayData()는 sbXHR 콜백을 거치는 비동기 함수라,
    // click() 직후 곧바로 stage를 읽으면 아직 changeStage()가 실행되기
    // 전의 값을 읽어버림 - 저장/전환 완료를 기다린 뒤 읽도록 대기 추가.
    await new Promise(res => setTimeout(res, 400));
    window.sbXHR = window.__origSbXHR;
    return loadCustomers().find(x=>x.id===5000).stage;
  });
  ok('3. 선금입금(50%) 후 선금결제 자동전환', r === '선금결제', r);

  await wait();
  r = await page.evaluate(() => {
    var arr = loadCustomers(); var c = arr.find(x=>x.id===5000);
    c.stage = '실측준비중'; c.measureDate = todayStr(); saveCustomers(arr);
    goTab('home'); renderHome(true);
    var homeTodaySchedule = document.getElementById('sec-todo') ? document.getElementById('sec-todo').parentElement.textContent : '';
    goTab('cal'); renderCal();
    var calText = document.getElementById('cal') ? document.getElementById('cal').textContent : '';
    return { stage: loadCustomers().find(x=>x.id===5000).stage, inHomeSchedule: homeTodaySchedule.includes('생애주기A'), inCalendar: calText.includes('생애주기A') };
  });
  ok('3-1. 실측준비중 단계 전환 + measureDate 설정', r.stage === '실측준비중', r.stage);
  ok('3-2. 실측일정이 홈 오늘일정에 반영', r.inHomeSchedule === true);
  ok('3-3. 실측일정이 캘린더에 반영', r.inCalendar === true);

  await wait();
  r = await page.evaluate(async () => {
    var arr = loadCustomers(); var c = arr.find(x=>x.id===5000);
    c.stage = '확정견적'; saveCustomers(arr);
    openDetail('생애주기A', 5000);
    await new Promise(res => setTimeout(res, 400));
    var amt = document.querySelector('input[placeholder^="잔금 금액"]');
    var btn = Array.from(document.querySelectorAll('#detail-pay-body button, #detail-pay-body span')).find(b => b.textContent.trim() === '잔금 저장');
    amt.value = '';
    btn.click();
    return loadCustomers().find(x=>x.id===5000).stage;
  });
  ok('4. 확정견적 단계에서 0원 잔금 저장시 전환 안 됨', r === '확정견적', r);

  await wait(400);
  await page.evaluate(() => { openDetail('생애주기A', 5000, 'order'); });
  await wait(400);
  r = await page.evaluate(() => {
    var bodyText = document.getElementById('detail-order-body') ? document.getElementById('detail-order-body').textContent : document.body.textContent;
    return { hasCheckbox: document.querySelectorAll('#detail-order-body input[type="checkbox"]').length, hasNoDataMsg: bodyText.includes('저장된 견적서가 없어') };
  });
  ok('5. 확정견적 단계 발주탭에 체크박스 표시(재입력 불필요)', r.hasCheckbox > 0 && !r.hasNoDataMsg, JSON.stringify(r));

  await wait();
  r = await page.evaluate(() => {
    var cb = document.querySelectorAll('#detail-order-body input[type="checkbox"]')[0];
    if (cb) cb.click();
    return null;
  });
  await wait(400);
  r = await page.evaluate(() => {
    goTab('home'); renderHome(true);
    var todo = document.getElementById('sec-todo').textContent;
    return todo.includes('생애주기A') && todo.includes('발주 필요');
  });
  ok('6. 발주 일부만 체크시 처리필요에 계속 발주필요로 뜸(전부체크 전까지)', r === true);

  await wait();
  r = await page.evaluate(async () => {
    openDetail('생애주기A', 5000);
    await new Promise(res => setTimeout(res, 400));
    var amt = document.querySelector('input[placeholder^="잔금 금액"]');
    var date = document.querySelectorAll('#detail-pay-body input[type="date"]')[1];
    var btn = Array.from(document.querySelectorAll('#detail-pay-body button, #detail-pay-body span')).find(b => b.textContent.trim() === '잔금 저장');
    amt.value = '1500000'; if (date) date.value = todayStr();
    btn.click();
    await new Promise(res => setTimeout(res, 400));
    return loadCustomers().find(x=>x.id===5000).stage;
  });
  ok('7. 잔금입금(전액)해도 앱이 단계를 직접 올리지 않음(DB 규칙 담당)', r !== '시공준비중' && !!r, r);

  await wait(400);
  await page.evaluate(() => { openDetail('생애주기A', 5000, 'order'); });
  await wait(400);
  r = await page.evaluate(() => {
    document.querySelectorAll('#detail-order-body input[type="checkbox"]').forEach(cb => { if (!cb.checked) cb.click(); });
    return null;
  });
  await wait(400);
  r = await page.evaluate(() => {
    var c = loadCustomers().find(x=>x.id===5000);
    var incomplete = hasIncompleteOrder(c);
    goTab('home'); renderHome(true);
    var todoOnly = document.getElementById('sec-todo').textContent.split('오늘/내일')[0];
    // 2026-10-24: 완납인데 단계가 아직 확정견적이면 "완납 단계 확인"은 정상적으로 남는다(앱이 단계를 직접 올리지 않음). 발주 항목만 사라졌는지 본다.
    return { pass: !incomplete && !todoOnly.includes('발주'), incomplete, todoOnly: todoOnly.slice(-100) };
  });
  ok('8. 발주 전부 체크 후 처리필요에서 발주 항목이 사라짐', r.pass === true, JSON.stringify(r));

  await wait();
  r = await page.evaluate(async () => {
    openDetail('생애주기A', 5000);
    await new Promise(res => setTimeout(res, 400));
    changeStage('시공완료');
    return loadCustomers().find(x=>x.id===5000).stage;
  });
  ok('9. 시공완료 전환', r === '시공완료', r);

  await wait();
  r = await page.evaluate(() => {
    goTab('search'); renderSearch();
    return document.getElementById('search-list').textContent.includes('생애주기A');
  });
  ok('10. 시공완료 후에도 고객목록에 항상 표시(자동숨김 없음)', r === true);

  await wait();
  r = await page.evaluate(async () => {
    var arr = loadCustomers();
    arr.push({ id: 5001, clientName: '동명이인테스트', phone: '01011112222', stage: '상담', staffName: '마스터', date: todayStr(), price: 1000000 });
    arr.push({ id: 5002, clientName: '동명이인테스트', phone: '01033334444', stage: '선금결제', staffName: '마스터', date: todayStr(), price: 2000000, depositAmount: 1000000, depositDate: todayStr() });
    saveCustomers(arr);
    openDetail('동명이인테스트', 5001);
    await new Promise(res => setTimeout(res, 400));
    var infoBarA = document.getElementById('detail-info-bar').textContent;
    openDetail('동명이인테스트', 5002);
    await new Promise(res => setTimeout(res, 400));
    var infoBarB = document.getElementById('detail-info-bar').textContent;
    return { infoBarA, infoBarB };
  });
  ok('11. 동명이인 A(전화 1111) 정확히 구분', r.infoBarA.includes('1112222'));
  ok('12. 동명이인 B(전화 3333) 정확히 구분, A와 안 섞임', r.infoBarB.includes('3334444') && !r.infoBarB.includes('1112222'));

  await wait();
  r = await page.evaluate(() => {
    var arr = loadCustomers(); var c = arr.find(x=>x.id===5000);
    c.stage = '시공준비중'; saveCustomers(arr);
    return loadCustomers().find(x=>x.id===5000).stage;
  });
  ok('13. 시공완료→시공준비중 되돌리기 정상 작동', r === '시공준비중', r);

  console.log('=== 전체 생애주기 시뮬레이션 결과 [' + VP_LABEL + ' ' + VP_WIDTH + 'px] ===');
  log.forEach(l => console.log(l));
  console.log('\n=== JS 에러 ===');
  console.log(jsErrors.length ? jsErrors.join('\n') : '없음 ✅');
  const failCount = log.filter(l=>l.startsWith('❌')).length;
  console.log('\n총 ' + log.length + '개 검사 중 실패:', failCount + '개');

  await browser.close();
  // 2026-09-21(견적서별 결제 관리 전환 후 CI 실패 원인 조사 중 발견): 이
  // 스크립트는 검증 결과(❌ 개수)와 무관하게 항상 process.exit(0)으로
  // 끝나고 있었음 - run().catch()가 잡는 "런타임 크래시"만 실패로
  // 감지되고, "검증했더니 값이 틀렸다"는 결과는 절대로 CI 실패로
  // 이어지지 않는 구조적 결함이었음(payment_order_gating_check.js에서
  // 똑같은 결함을 이미 한 번 발견·수정한 바로 그 패턴). 실패 개수가
  // 0보다 크면 exit(1)하도록 수정.
  process.exit(failCount === 0 && jsErrors.length === 0 ? 0 : 1);
}
run().catch(e => { console.error('스크립트 자체 에러:', e); process.exit(1); });
setTimeout(() => process.exit(1), 30000);
