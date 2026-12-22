// tests/vendor-doc-reopen-writeback-row-check.js
// 2026-12-22 N-415(선혜님: 블라인드 발주서에서 원단명(노란 칸)+끈길이를 고쳤는데 다시 열면 끈길이만 남음):
// 끈길이처럼 견적서에 되돌려 쓰는 칸을 고치면 그 줄의 '처음 글자'가 바뀌어, 다시 열 때 같은 줄의 다른 고침(원단명)이 못 붙던 문제.
// 한계: 문서 함수에 가짜 원본 행·가짜 서버를 넣은 시험(운영 화면 확인 아님).
const path = require('path');
const { launchBrowser, startServer, loginAs } = require('./_helpers');
let fail = 0;
function ok(l, c, d) { console.log((c ? '✅ ' : '❌ ') + l + (c ? '' : ' — ' + (d || ''))); if (!c) fail++; }
setTimeout(() => { console.log('❌ 시간 초과'); process.exit(1); }, 90000);
(async () => {
  const dir = path.resolve(__dirname, '..'); const port = 28741; const server = await startServer(dir, port); const browser = await launchBrowser();
  const page = await browser.newPage(); const errs = []; page.on('pageerror', e => errs.push(e.message));
  let db = { order_status: {} };
  await page.setRequestInterception(true);
  page.on('request', req => { const u = req.url(), h = { 'Access-Control-Allow-Origin': '*' };
    if (u.startsWith('http://localhost')) return req.continue();
    if (req.method() === 'OPTIONS') return req.respond({ status: 204, headers: { ...h, 'Access-Control-Allow-Methods': '*', 'Access-Control-Allow-Headers': '*' } });
    if (u.includes('supabase.co') && u.includes('/rest/v1/customers') && req.method() === 'GET' && u.includes('select=order_status')) return req.respond({ status: 200, contentType: 'application/json', headers: h, body: JSON.stringify([{ order_status: db.order_status }]) });
    if (u.includes('supabase.co')) return req.respond({ status: 200, contentType: 'application/json', headers: h, body: '[]' });
    req.abort(); });
  await page.goto(`http://localhost:${port}/dah-estimate.html`, { waitUntil: 'domcontentloaded', timeout: 15000 });
  await new Promise(r => setTimeout(r, 900)); await loginAs(page, 'master'); await new Promise(r => setTimeout(r, 800));
  const wait = ms => new Promise(r => setTimeout(r, ms));
  // 공통: 두 줄짜리 블라인드 발주서 만들기(원본 행은 화면 밖에 두고 유지 — '다시 열기'는 원본 행 값으로 새로 만듦)
  await page.evaluate(() => {
    function srcRow(handle, cord) {
      var tr = document.createElement('tr');
      tr.innerHTML = '<td><select class="handle-dir"><option value="">선택</option><option>좌손</option><option>우손</option></select><input class="b-cord-length"><input class="b-bottom-bar"><input class="b-comment"><input class="blind-opt"></td>';
      tr.querySelector('.handle-dir').value = handle; tr.querySelector('.b-cord-length').value = cord; return tr;
    }
    window.__rows = [srcRow('우손', ''), srcRow('좌손', '')];
    window.__mk = function (i, space) { var rr = window.__rows[i];
      return { space: space, product: '(틀매입) L모드 암막 아이보리', color: '—', size: '120×200', kind: '콤비', handle: rr.querySelector('.handle-dir').value + '잡이', cordLength: rr.querySelector('.b-cord-length').value || '—', bottomBar: '—', comment: '—', qty: '1개', vendor: '윈텍', orderCategory: 'blind', sourceRow: rr, vendorField: '.b-vendor', vendorIsSelect: true,
        rawHandle: rr.querySelector('.handle-dir').value, rawCord: rr.querySelector('.b-cord-length').value, rawBar: '', rawComment: '', rawOpt: '' }; };
    window.__vn = '윈텍'; window.__open = function () { var old = document.getElementById('__box'); if (old) old.remove();
      var items = [window.__mk(0, '거실'), window.__mk(1, '안방')];
      var box = document.createElement('div'); box.id = '__box'; box.innerHTML = buildVendorDocForOne(window.__vn, items, '홍길동', '오지은 실장', null, '2026-12-22', '2026-12-26', '서울');
      document.body.appendChild(box); wireVendorFieldEdit(box, { [window.__vn]: items }); dahVendorMarkBase(box); window.__items = items; return box; };
    window._estEditState = window._estEditState || {}; window._estEditState.estSaveCustomerId = 416;
  });
  // 1) 첫 열기: 거실 줄 원단명 + 끈길이 고침
  const first = await page.evaluate(() => {
    var box = window.__open();
    function cell(idx, f) { return box.querySelector('td[data-ed="' + f + '"][data-ed-idx="' + idx + '"]'); }
    var tn = cell(0, 'name'); tn.innerText = tn.innerText.trim() + '\nAL25-8275L'; tn.dispatchEvent(new Event('focusout', { bubbles: true }));
    var tc = cell(0, 'cord'); tc.textContent = '100'; tc.dispatchEvent(new Event('focusout', { bubbles: true }));
    var items = dahVendorCollectEdits(box);
    return { items: items, src: window.__rows[0].querySelector('.b-cord-length').value };
  });
  ok('1a. 끈길이는 견적서 원본 행에 저장됨(100)', first.src === '100', first.src);
  ok('1b. 고친 칸 2개(원단명·끈길이)가 모아짐', first.items.length === 2, JSON.stringify(first.items));
  db.order_status = { orderSnap: { docEdits: { kind: 'vendor', items: first.items } } };
  // 2) 다시 열기(끈길이는 원본에서 100으로 나옴) → 복원
  const second = await page.evaluate(async () => {
    var box = window.__open(); var content = document.createElement('div'); box.parentNode.insertBefore(content, box); content.appendChild(box);
    dahVendorRestoreEdits(box, content, 0); await new Promise(r => setTimeout(r, 1500));
    function cell(idx, f) { return box.querySelector('td[data-ed="' + f + '"][data-ed-idx="' + idx + '"]'); }
    return { name0: cell(0, 'name').innerText.trim(), cord0: cell(0, 'cord').innerText.trim(), name1: cell(1, 'name').innerText.trim(), cord1: cell(1, 'cord').innerText.trim(), banner: /견적이 바뀌어/.test(content.innerText) };
  });
  ok('2a. 다시 열면 거실 줄 원단명 수정이 그대로 복원됨', /AL25-8275L/.test(second.name0), JSON.stringify(second));
  ok('2b. 거실 줄 끈길이는 100', second.cord0 === '100', JSON.stringify(second));
  ok('2c. 안방 줄은 건드리지 않음(원단명 그대로, 끈길이 —)', !/AL25/.test(second.name1) && second.cord1 === '—', JSON.stringify(second));
  ok('2d. "견적이 바뀌어 넣지 못했다" 안내가 뜨지 않음', second.banner === false, JSON.stringify(second));
  // 2-2) 쌍둥이: 거래처를 바꿔(견적서로 되돌려 씀) 다른 거래처 블록으로 옮겨간 줄도 원단명 수정이 따라감
  db.order_status = { orderSnap: { docEdits: { kind: 'vendor', items: first.items } } };
  const moved = await page.evaluate(async () => {
    window.__vn = '다른거래처'; var box = window.__open(); var content = document.createElement('div'); box.parentNode.insertBefore(content, box); content.appendChild(box);
    dahVendorRestoreEdits(box, content, 0); await new Promise(r => setTimeout(r, 1500));
    function cell(idx, f) { return box.querySelector('td[data-ed="' + f + '"][data-ed-idx="' + idx + '"]'); }
    window.__vn = '윈텍';
    return { name0: cell(0, 'name').innerText.trim(), name1: cell(1, 'name').innerText.trim() };
  });
  ok('2e. 거래처가 바뀐 줄도 원단명 수정이 따라가고 다른 줄엔 안 들어감', /AL25-8275L/.test(moved.name0) && !/AL25/.test(moved.name1), JSON.stringify(moved));
  // 3) 예전 기록(k2 없음, 끈길이 되돌린 뒤 저장된 것)도 거실 원단명이 딱 한 칸이면 복원
  const legacyItems = first.items.map(it => { const c = Object.assign({}, it); delete c.k2; delete c.n2; delete c.k3; delete c.n3; return c; });
  db.order_status = { orderSnap: { docEdits: { kind: 'vendor', items: legacyItems } } };
  const third = await page.evaluate(async () => {
    var box = window.__open(); var content = document.createElement('div'); box.parentNode.insertBefore(content, box); content.appendChild(box);
    dahVendorRestoreEdits(box, content, 0); await new Promise(r => setTimeout(r, 1500));
    function cell(idx, f) { return box.querySelector('td[data-ed="' + f + '"][data-ed-idx="' + idx + '"]'); }
    return { name0: cell(0, 'name').innerText.trim(), name1: cell(1, 'name').innerText.trim() };
  });
  ok('3a. k2 없는 예전 기록: 원단명 칸이 문서에 둘이면(거실·안방 같은 이름) 엉뚱한 줄에 넣지 않음', !/AL25/.test(third.name0) && !/AL25/.test(third.name1), JSON.stringify(third));
  ok('4. 화면 오류 없음', errs.length === 0, errs.join(';'));
  await browser.close(); server.kill && server.kill(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
