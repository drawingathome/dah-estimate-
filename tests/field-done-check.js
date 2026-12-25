// tests/field-done-check.js
// 2026-12-23 N-426(선혜님: '실측·시공은 저장이 따로 안 돼서 관리가 안 됐다' → 예): 실측·시공 완료 기록 + 홈 알림 연결 + 색 3단계.
// 한계: 가짜 서버·가짜 고객 시험(운영 화면 확인 아님).
//  ① 상세 시공 칸 '✓ 완료' → 서버 order_status에 fieldDone.install 저장(기존 키 production 유지) + 단계 시공완료 PATCH
//  ② 실측 칸 '✓ 완료' → fieldDone.measure만 저장, 단계 불변  ③ 기록 뒤 칸에 '✅ 완료 MM-DD' 표시, 누르면 취소(단계 그대로)
//  ④ 계약 전(입금 없음)·시공완료 단계 고객에는 단추가 없음  ⑤ 홈: 시공일 지남 줄에 '시공 완료' 단추(표시는 먹색 '시공확인'), 기록 있으면 알림 없음
//  ⑥ 홈: 진행 중 정상 미수금은 연회색 '미수금' 표시(급함 색 아님)  ⑦ 실장은 남의 고객에 단추 없음
const path = require('path');
const { launchBrowser, startServer, loginAs } = require('./_helpers');

function setupNetwork(page, captured) {
  captured.srvRef = null;
  const SRV = { id: 9701, client_name: '가짜완료고객', phone: '01000009701', staff_name: '마스터', stage: '시공준비중', date: '2026-11-01', measure_date: '2026-11-23', install_date: '2026-12-02', deposit_amount: 1000000, price: 3000000, order_status: { production: { done: true } } }; captured.srvRef = SRV;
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
          if (captured.zero) { req.respond({ status: 200, contentType: 'application/json', headers: H, body: '[]' }); return; }
        Object.assign(SRV, body); SRV.updated_at = new Date().toISOString(); req.respond({ status: 200, contentType: 'application/json', headers: H, body: JSON.stringify([SRV]) });
          return;
        }
        if (method === 'GET' && url.includes('/rest/v1/customers') && url.includes('select=order_status')) { req.respond({ status: 200, contentType: 'application/json', headers: H, body: JSON.stringify([{ order_status: SRV.order_status, updated_at: '2026-12-01T00:00:00.000Z' }]) }); return; }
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
const BASE = { id: 9701, clientName: '가짜완료고객', phone: '01000009701', stage: '시공준비중', staffName: '마스터', date: '2026-11-01', measureDate: '2026-11-23', installDate: '2026-12-02', depositAmount: 1000000, price: 3000000, orderStatus: { production: { done: true } } };

async function run() {
  const dir = path.resolve(__dirname, '..'); const port = 28761;
  const server = await startServer(dir, port); const browser = await launchBrowser(); const errs = [];
  async function newPage(role) {
    const page = await browser.newPage();
    page.on('pageerror', e => errs.push(e.message));
    const dialogs = []; page.on('dialog', async d => { dialogs.push(d.message()); try { await d.accept(); } catch (e) {} });
    const captured = []; await setupNetwork(page, captured);
    await page.setViewport({ width: 390, height: 1400 });
    await page.goto(`http://localhost:${port}/dah-dashboard.html`, { waitUntil: 'domcontentloaded', timeout: 15000 });
    await wait(700);
    if (role === 'staff') await loginAs(page, 'staff', null, '가짜실장'); else await loginAs(page, 'master');
    return { page, captured, dialogs };
  }
  const btns = page => page.evaluate(() => Array.from(document.querySelectorAll('[data-fd-act]:not([data-fd-home])')).map(b => b.getAttribute('data-fd-kind') + ':' + b.getAttribute('data-fd-act') + ':' + b.textContent.trim()));
  const custPatches = cap => cap.filter(c => c.url.includes('/customers?') && c.body);
  try {
    let { page, captured, dialogs } = await newPage('master');
    await page.evaluate((c) => { saveCustomers([c]); openDetail(c.clientName, c.id); }, BASE); await wait(600);
    let b = await btns(page);
    ok('① 상세에 실측·시공 "✓ 완료" 단추가 둘 다 있다', b.indexOf('install:do:✓ 완료') >= 0 && b.indexOf('measure:do:✓ 완료') >= 0, JSON.stringify(b));
    // ② 실측 먼저
    await page.evaluate(() => document.querySelector('[data-fd-kind="measure"]:not([data-fd-home])').click()); await wait(900);
    let pp = custPatches(captured);
    ok('② 실측 완료: 서버로 order_status.fieldDone.measure가 가고 기존 production 키 유지', pp.length === 1 && pp[0].body.order_status && pp[0].body.order_status.fieldDone && !!pp[0].body.order_status.fieldDone.measure && pp[0].body.order_status.production && pp[0].body.order_status.production.done === true, JSON.stringify(pp.map(x => x.body)).slice(0, 300));
    ok('② 실측 완료: 단계는 안 바뀐다', !JSON.stringify(pp).includes('"stage"'));
    b = await btns(page);
    ok('③ 기록 뒤 실측 칸에 "✅ 완료 MM-DD" 표시(취소 단추)', b.some(x => /^measure:undo:✅ 완료 \d\d-\d\d$/.test(x)), JSON.stringify(b));
    // ① 시공
    captured.length = 0;
    await page.evaluate(() => document.querySelector('[data-fd-kind="install"]:not([data-fd-home])').click()); await wait(1500);
    pp = custPatches(captured);
    const osP = pp.filter(x => x.body.order_status), stP = pp.filter(x => x.body.stage);
    ok('① 시공 완료: 서버로 fieldDone.install 저장', osP.length === 1 && !!osP[0].body.order_status.fieldDone.install, JSON.stringify(pp.map(x => x.body)).slice(0, 300));
    ok('① 시공 완료: 단계 "시공완료" PATCH가 따로 한 번 간다', stP.length === 1 && stP[0].body.stage === '시공완료', JSON.stringify(stP.map(x => x.body)));
    ok('① 확인창에 단계 이동 안내가 들어 있다', dialogs.some(d => /시공완료/.test(d) && /옮길까요/.test(d)), JSON.stringify(dialogs));
    ok('① 기기 저장소 단계도 시공완료', (await page.evaluate(() => loadCustomers()[0].stage)) === '시공완료');
    // ③ 취소
    captured.length = 0;
    await page.evaluate(() => { openDetail('가짜완료고객', 9701); }); await wait(500);
    b = await btns(page);
    await page.evaluate(() => document.querySelector('[data-fd-kind="install"][data-fd-act="undo"]').click()); await wait(900);
    pp = custPatches(captured);
    ok('③ 시공 기록 취소: fieldDone에서 install만 빠지고 measure·production 유지, 단계 PATCH 없음', pp.length === 1 && !pp[0].body.order_status.fieldDone.install && !!pp[0].body.order_status.fieldDone.measure && !JSON.stringify(pp).includes('"stage"'), JSON.stringify(pp.map(x => x.body)).slice(0, 300));
    await page.close();

    // ④ 계약 전 / 시공완료 단계
    ({ page } = await newPage('master'));
    await page.evaluate((c) => { saveCustomers([Object.assign({}, c, { depositAmount: 0, price: 0 })]); openDetail(c.clientName, c.id); }, BASE); await wait(500);
    ok('④ 입금 없는(계약 전) 고객에는 완료 단추가 없다', (await btns(page)).length === 0);
    await page.evaluate((c) => { saveCustomers([Object.assign({}, c, { stage: '시공완료' })]); openDetail(c.clientName, c.id); }, BASE); await wait(500);
    ok('④ 시공완료 단계 고객에는 단추가 없다(기록 없음)', (await btns(page)).length === 0);
    await page.close();

    // ⑤ ⑥ 홈
    ({ page, captured } = await newPage('master'));
    await page.evaluate((c) => { saveCustomers([c, Object.assign({}, c, { id: 9702, clientName: '가짜기록고객', phone: '01000009702', orderStatus: { fieldDone: { install: { at: '2026-12-10', by: '마스터' } } } }), Object.assign({}, c, { id: 9703, clientName: '가짜미수고객', phone: '01000009703', stage: '실측준비중', installDate: '2027-02-01', measureDate: '2027-01-20', orderStatus: {} })]); renderHome(true); }, BASE); await wait(800);
    const home = await page.evaluate(() => {
      var rows = Array.from(document.querySelectorAll('[data-cname]')).filter(function (r) { return /가짜/.test(r.textContent); });
      return rows.map(function (r) { var tg = r.querySelector('.dah-tag'); var tag = tg ? tg.textContent + '|' + tg.className : ''; var name = (r.textContent.match(/가짜[가-힣]+고객/) || [''])[0]; var line = Array.from(r.querySelectorAll('div')).filter(function (d) { return /지남|미수금/.test(d.textContent) && d.children.length <= 2 && d.style.color; })[0]; return { tag: tag, name: name, text: r.textContent.replace(/\s+/g, ' ').slice(0, 120), color: line ? line.style.color : null, fd: r.querySelectorAll('[data-fd-act]').length }; });
    });
    const a = home.find(x => x.name === '가짜완료고객'), r2 = home.find(x => x.name === '가짜기록고객'), r3 = home.find(x => x.name === '가짜미수고객');
    ok('⑤ 홈: 시공일 지남 줄이 있고 "시공 완료" 단추가 붙는다', !!a && /지남/.test(a.text) && a.fd === 1, JSON.stringify(home));
    ok('⑤ 홈: 시공일 지남은 "시공확인" 먹색 표시(급함 색 아님)', !!a && /^시공확인\|.*dah-tag-soon/.test(a.tag || ''), a && a.tag);
    ok('⑤ 홈: 시공 완료 기록이 있는 고객은 "시공일 지남" 알림이 없다', !r2 || !/지남/.test(r2.text), JSON.stringify(r2));
    ok('⑥ 홈: 진행 중 정상 미수금은 "미수금" 연회색 표시(급함 색 아님)', !!r3 && /^미수금\|.*dah-tag-ref/.test(r3.tag || ''), JSON.stringify(r3));
    // 홈 단추 동작
    captured.length = 0;
    await page.evaluate(() => { var b = Array.from(document.querySelectorAll('[data-fd-act]')).find(function (x) { return x.getAttribute('data-fd-id') === '9701'; }); b.click(); }); await wait(1500);
    pp = custPatches(captured);
    ok('⑤ 홈 단추: 시공 완료 기록 + 단계 시공완료 PATCH', pp.some(x => x.body.order_status && x.body.order_status.fieldDone && x.body.order_status.fieldDone.install) && pp.some(x => x.body.stage === '시공완료'), JSON.stringify(pp.map(x => x.body)).slice(0, 300));
    await page.close();

    // N-428 (독립 검수 [1][2][5])
    ({ page, captured } = await newPage('master'));
    await page.evaluate((c) => { saveCustomers([c]); openDetail(c.clientName, c.id); }, BASE); await wait(500);
    captured.srvRef.stage = '잔금결제'; // 그 사이 서버 단계가 바뀐 상황
    await page.evaluate(() => document.querySelector('[data-fd-kind="install"]:not([data-fd-home])').click()); await wait(1500);
    pp = custPatches(captured);
    ok('[1] 그 사이 서버 단계가 바뀌었으면 완료만 기록하고 단계 PATCH는 보내지 않는다(덮어쓰기 방지)', pp.some(x => x.body.order_status && x.body.order_status.fieldDone && x.body.order_status.fieldDone.install) && !pp.some(x => x.body.stage), JSON.stringify(pp.map(x => x.body)).slice(0, 300));
    ok('[1] 서버가 바꾼 단계(잔금결제)가 화면 저장소에도 그대로', (await page.evaluate(() => loadCustomers()[0].stage)) === '잔금결제');
    await page.close();
    ({ page, captured } = await newPage('master'));
    await page.evaluate((c) => { saveCustomers([Object.assign({}, c, { orderStatus: { fieldDone: { install: { at: '2026-12-03', by: '마스터', d: '2026-12-02' } } } })]); }, BASE);
    const same = await page.evaluate(() => !!getFieldDone(loadCustomers()[0], 'install'));
    const moved = await page.evaluate(() => { var c = loadCustomers()[0]; c.installDate = '2026-12-30'; return !!getFieldDone(c, 'install'); });
    ok('[2] 같은 예정일이면 완료 기록 인정', same === true);
    ok('[2] 시공 예정일이 바뀌면 옛 완료 기록은 무시(알림이 다시 살아남)', moved === false);
    await page.close();
    ({ page, captured } = await newPage('master'));
    await page.evaluate((c) => { saveCustomers([c]); openDetail(c.clientName, c.id); }, BASE); await wait(500);
    captured.zero = true;
    await page.evaluate(() => document.querySelector('[data-fd-kind="measure"]:not([data-fd-home])').click()); await wait(1500);
    ok('[5] 서버가 0건 반영(권한·충돌)이면 화면의 완료 기록도 되돌린다', (await page.evaluate(() => !!getFieldDone(loadCustomers()[0], 'measure'))) === false);
    await page.close();

    // ⑦ 실장 남의 고객
    ({ page } = await newPage('staff'));
    await page.evaluate((c) => { saveCustomers([Object.assign({}, c, { staffName: '다른실장' })]); openDetail(c.clientName, c.id); }, BASE); await wait(500);
    ok('⑦ 실장: 남의 담당 고객에는 완료 단추가 없다', (await btns(page)).length === 0);
    await page.close();
  } catch (e) { log.push('❌ 시험 중 예외 — ' + e.message); } finally {
    console.log(log.join('\n'));
    console.log(errs.length ? 'JS 에러: ' + errs.join('\n') : 'JS 에러 없음');
    const allPass = log.every(l => l.startsWith('✅')) && errs.length === 0;
    console.log(allPass ? '\n✅ 전체 통과' : '\n❌ 일부 실패');
    await browser.close(); server.kill(); process.exit(allPass ? 0 : 1);
  }
}
run().catch(e => { console.error(e); process.exit(1); });
