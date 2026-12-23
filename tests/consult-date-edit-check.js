// tests/consult-date-edit-check.js
// 2026-12-21 N-412 (선혜님 '우리 대시보드에 상담일은 왜 수정이 안되지??' → B안 '마스터·실장 모두'):
// 고객 상세의 '상담일' 칸을 눌러 날짜를 바로 고칠 수 있다.
//  ① 마스터: 눌러서 고르면 화면 값·기기 저장소가 바뀌고 서버(customers)로 {date}만 간다(견적서 PATCH·measure_date 없음)
//  ② 비울 수 없다('날짜 지우기' 후 확인해도 값·서버 그대로)
//  ③ 실장: 본인 담당 고객은 고칠 수 있다  ④ 실장: 남의 담당 고객 상세에서는 눌러도 달력이 안 뜬다
const path = require('path');
const { launchBrowser, startServer, loginAs } = require('./_helpers');

function setupNetwork(page, captured) {
  return page.setRequestInterception(true).then(() => {
    page.on('request', (req) => {
      const url = req.url(); const method = req.method();
      const H = { 'Access-Control-Allow-Origin': '*' };
      if (url.includes('supabase.co')) {
        if (method === 'OPTIONS') { req.respond({ status: 204, headers: Object.assign({ 'Access-Control-Allow-Methods': 'GET,POST,PATCH,DELETE,OPTIONS', 'Access-Control-Allow-Headers': '*' }, H) }); return; }
        if (url.includes('/rest/v1/app_settings') && url.includes('staff_emails')) { req.respond({ status: 200, contentType: 'application/json', headers: H, body: JSON.stringify([{ value: {} }]) }); return; }
        if (url.includes('/auth/v1/token') && req.postData()) {
          let body; try { body = JSON.parse(req.postData()); } catch (e) { body = {}; }
          if (body.password === 'TEST_OK_PW') req.respond({ status: 200, contentType: 'application/json', headers: H, body: JSON.stringify({ access_token: 'test-fake-token', refresh_token: 'x', expires_in: 3600, token_type: 'bearer', user: { id: 'u1' } }) });
          else req.respond({ status: 400, contentType: 'application/json', headers: H, body: JSON.stringify({ error_description: 'Invalid login credentials' }) });
          return;
        }
        if (method === 'PATCH') {
          let body; try { body = JSON.parse(req.postData()); } catch (e) { body = {}; }
          captured.push({ url, body });
          req.respond({ status: 200, contentType: 'application/json', headers: H, body: JSON.stringify([{ id: 9601, client_name: '가짜상담일고객', phone: '010-0000-9601', staff_name: '마스터', stage: '상담', date: body.date || '2026-12-05', updated_at: new Date().toISOString() }]) });
          return;
        }
        req.respond({ status: 200, contentType: 'application/json', headers: H, body: '[]' });
        return;
      }
      if (url.startsWith('http://localhost') || url.startsWith('http://127.0.0.1')) req.continue(); else req.abort();
    });
  });
}

const log = [];
function ok(label, cond, detail) { log.push((cond ? '✅' : '❌') + ' ' + label + (detail !== undefined ? ' — ' + detail : '')); }
const wait = ms => new Promise(r => setTimeout(r, ms));

async function openAndGetBox(page, cust) {
  await page.evaluate((cust) => { saveCustomers([cust]); openDetail(cust.clientName, cust.id); }, cust);
  await wait(500);
}
async function clickConsultBox(page) {
  return page.evaluate(() => {
    var box = Array.from(document.querySelectorAll('div')).find(function (d) { return d.children.length === 2 && d.children[0].textContent.trim() === '상담일'; });
    if (!box) return { found: false };
    var before = box.children[1].textContent;
    box.click();
    return { found: true, before: before, popup: !!document.getElementById('custom-date-picker-popup') };
  });
}
async function pickDay(page, dayText) {
  return page.evaluate((dayText) => {
    var popup = document.getElementById('custom-date-picker-popup'); if (!popup) return false;
    var btn = Array.from(popup.querySelectorAll('button')).find(function (b) { return b.textContent.trim() === dayText; });
    if (!btn) return false; btn.click();
    Array.from(popup.querySelectorAll('button')).find(function (b) { return b.textContent.trim() === '확인'; }).click();
    return true;
  }, dayText);
}
async function clearAndConfirm(page) {
  return page.evaluate(() => {
    var popup = document.getElementById('custom-date-picker-popup'); if (!popup) return false;
    Array.from(popup.querySelectorAll('button')).find(function (b) { return b.textContent.trim() === '날짜 지우기'; }).click();
    popup = document.getElementById('custom-date-picker-popup');
    Array.from(popup.querySelectorAll('button')).find(function (b) { return b.textContent.trim() === '확인'; }).click();
    return true;
  });
}
async function consultText(page) {
  return page.evaluate(() => {
    var box = Array.from(document.querySelectorAll('div')).find(function (d) { return d.children.length === 2 && d.children[0].textContent.trim() === '상담일'; });
    return box ? box.children[1].textContent : null;
  });
}

async function run() {
  const dir = path.resolve(__dirname, '..');
  const port = 28701;
  const server = await startServer(dir, port);
  const browser = await launchBrowser();
  const errs = [];
  async function newPage(role) {
    const page = await browser.newPage();
    page.on('pageerror', e => errs.push(e.message));
    page.on('dialog', async d => { try { await d.accept(); } catch (e) {} });
    const captured = []; await setupNetwork(page, captured);
    await page.setViewport({ width: 390, height: 1200 });
    await page.goto(`http://localhost:${port}/dah-dashboard.html`, { waitUntil: 'domcontentloaded', timeout: 15000 });
    await wait(700);
    if (role === 'staff') await loginAs(page, 'staff', null, '가짜실장'); else await loginAs(page, 'master');
    return { page, captured };
  }
  try {
    // ① ② 마스터
    let { page, captured } = await newPage('master');
    await openAndGetBox(page, { id: 9601, clientName: '가짜상담일고객', phone: '01000009601', stage: '상담', staffName: '마스터', date: '2026-12-05' });
    let r = await clickConsultBox(page);
    ok('① [마스터] 상담일 칸을 누르면 달력이 뜬다', r.found && r.popup, JSON.stringify(r));
    const picked = await pickDay(page, '17'); await wait(700);
    const txt = await consultText(page);
    const cust = captured.filter(c => c.url.includes('/customers?'));
    const est = captured.filter(c => c.url.includes('/estimates?'));
    ok('① [마스터] 17일을 고르면 화면의 상담일이 2026-12-17로 바뀐다', picked && txt === '2026-12-17', txt);
    ok('① [마스터] 서버(customers)로 {date:"2026-12-17"} 한 건만 간다', cust.length === 1 && JSON.stringify(cust[0].body) === JSON.stringify({ date: '2026-12-17' }), JSON.stringify(cust.map(c => c.body)));
    ok('① [마스터] 견적서(estimates)로는 아무것도 안 간다(상담일은 견적서 칸이 아님)', est.length === 0 && !JSON.stringify(cust).includes('measure_date'));
    const ls = await page.evaluate(() => (loadCustomers()[0] || {}).date);
    ok('① [마스터] 기기 저장소의 상담일도 바뀐다', ls === '2026-12-17', ls);
    captured.length = 0;
    await clickConsultBox(page); await wait(200);
    await clearAndConfirm(page); await wait(600);
    ok('② [마스터] 날짜 지우기+확인해도 상담일은 그대로이고 서버로 안 간다', (await consultText(page)) === '2026-12-17' && captured.filter(c => c.url.includes('/customers?')).length === 0, await consultText(page));
    await page.close();

    // ③ 실장 본인 담당
    ({ page, captured } = await newPage('staff'));
    await openAndGetBox(page, { id: 9601, clientName: '가짜상담일고객', phone: '01000009601', stage: '상담', staffName: '가짜실장', date: '2026-12-05' });
    r = await clickConsultBox(page);
    ok('③ [실장·본인 담당] 상담일 칸을 누르면 달력이 뜬다', r.found && r.popup, JSON.stringify(r));
    await pickDay(page, '20'); await wait(700);
    const c3 = captured.filter(c => c.url.includes('/customers?'));
    ok('③ [실장·본인 담당] 서버로 {date:"2026-12-20"}이 간다', c3.length === 1 && c3[0].body.date === '2026-12-20', JSON.stringify(c3.map(c => c.body)));
    await page.close();

    // ④ 실장 남의 담당
    ({ page, captured } = await newPage('staff'));
    await openAndGetBox(page, { id: 9602, clientName: '가짜남의담당고객', phone: '01000009602', stage: '상담', staffName: '다른실장', date: '2026-12-05' });
    r = await clickConsultBox(page); await wait(300);
    ok('④ [실장·남의 담당] 상담일 칸을 눌러도 달력이 안 뜬다', r.found && !r.popup && !(await page.evaluate(() => !!document.getElementById('custom-date-picker-popup'))), JSON.stringify(r));
    ok('④ [실장·남의 담당] 서버로 아무것도 안 간다', captured.length === 0);
    await page.close();
    // ⑤ N-430 [7] 화면을 연 뒤 저장소의 상담일이 바뀐 경우, 옛 화면값이 아니라 최신 값과 비교한다
    ({ page, captured } = await newPage('master'));
    await openAndGetBox(page, { id: 9603, clientName: '가짜상담일고객3', phone: '01000009603', stage: '상담', staffName: '마스터', date: '2026-12-05' });
    await page.evaluate(() => { var a = loadCustomers(); a[0].date = '2026-12-17'; saveCustomers(a); }); // 다른 곳에서 바뀐 상황
    await clickConsultBox(page); await wait(200);
    await pickDay(page, '5'); await wait(700);
    const c5 = captured.filter(c => c.url.includes('/customers?'));
    ok('⑤ [7] 최신 상담일(17일)과 다른 날(5일)을 고르면 서버로 {date:"2026-12-05"}가 간다', c5.length === 1 && c5[0].body.date === '2026-12-05', JSON.stringify(c5.map(c => c.body)));
    await page.close();
  } finally {
    console.log(log.join('\n'));
    console.log(errs.length ? 'JS 에러: ' + errs.join('\n') : 'JS 에러 없음');
    const allPass = log.every(l => l.startsWith('✅')) && errs.length === 0;
    console.log(allPass ? '\n✅ 전체 통과' : '\n❌ 일부 실패');
    await browser.close(); server.kill();
    if (!allPass) process.exit(1);
  }
}
run().catch(e => { console.error(e); process.exit(1); });
