// tests/customer-doc-print-pages-check.js
// 2026-12-23(N-423): 가견적서를 A4로 인쇄할 때 줄 수가 많아도 1장에 들어가고, 빈 장/안내문만 단독 장이 생기지 않아야 한다.
const { launchBrowser, startServer, loginAs } = require('./_helpers');
const path = require('path'), fs = require('fs');
let failed = 0;
function ok(l, c, d) { console.log((c ? '✅ ' : '❌ ') + l + (c ? '' : ' — ' + (d || ''))); if (!c) failed++; }
const ROOT = path.resolve(__dirname, '..');
const SAVE = process.env.DAH_SAVE_PDF_DIR || '';
async function pagesFor(browser, nC, nB, terms) {
  const page = await browser.newPage(); await page.setViewport({ width: 1280, height: 900 });
  page.on('dialog', async d => { try { await d.accept(); } catch (e) {} });
  await page.setRequestInterception(true);
  page.on('request', req => { const u = req.url();
    if (u.startsWith('http://localhost')) req.continue();
    else if (u.includes('supabase.co')) { const h = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' }; if (req.method() === 'OPTIONS') req.respond({ status: 204, headers: h }); else req.respond({ status: 200, headers: h, contentType: 'application/json', body: '[]' }); }
    else if (u.includes('logo.png')) req.respond({ status: 200, contentType: 'image/png', body: fs.readFileSync(path.join(ROOT, 'logo.png')) });
    else req.abort(); });
  await page.goto('http://localhost:9993/dah-estimate.html', { waitUntil: 'domcontentloaded', timeout: 20000 });
  await new Promise(r => setTimeout(r, 1200)); await loginAs(page, 'master'); await new Promise(r => setTimeout(r, 1000));
  await page.evaluate((nC, nB, terms) => {
    document.getElementById('c-name').value = '김선혜'; document.getElementById('curtain-body').innerHTML = ''; document.getElementById('blind-body').innerHTML = '';
    const sp = ['거실', '안방', '주방', '작은방', '서재', '아이방', '드레스룸', '다용도실', '현관', '베란다'];
    for (let i = 0; i < nC; i++) { addCurtainRow(); const tr = document.querySelector('#curtain-body tr:last-child');
      tr.querySelector('.space-inp').value = sp[i % sp.length]; tr.querySelector('.mw').value = 280 + i * 10; calcCurtainRow(tr.querySelector('.mw'));
      tr.querySelector('.mh').value = 240; calcCurtainRow(tr.querySelector('.mh')); tr.querySelector('.cprice').value = 45000; calcCurtainRow(tr.querySelector('.cprice')); }
    if (typeof addBlindRow === 'function') for (let i = 0; i < nB; i++) { addBlindRow(); const tr = document.querySelector('#blind-body tr:last-child'); if (!tr) break;
      const s = tr.querySelector('.space-inp'); if (s) s.value = sp[(i + 5) % sp.length]; const w = tr.querySelector('.bmw'), h = tr.querySelector('.bmh');
      if (w) { w.value = 120; if (typeof calcBlindRow === 'function') calcBlindRow(w); } if (h) { h.value = 150; if (typeof calcBlindRow === 'function') calcBlindRow(h); } }
    document.getElementById('c-region').value = '서울'; document.getElementById('c-measure').value = '2026-09-22'; document.getElementById('c-install').value = '2026-10-29'; // 실측·시공 날짜가 번호 줄에 붙는 가장 긴 경우로 시험(N-425)
    calcTotal(); printForCustomer(); const g = document.getElementById('est-auth-gate'); if (g) g.style.display = 'none';
    // 2026-12-24: 약관 2페이지는 따로 확인하고, 줄 수 시험은 견적서만 센다
    if (!terms) { const c = document.getElementById('pv-terms-chk'); if (c) { c.checked = false; c.onchange(); } }
  }, nC, nB, !!terms);
  await new Promise(r => setTimeout(r, 1200)); await page.emulateMediaType('print');
  const rows = await page.evaluate(() => document.querySelectorAll('#pv-overlay .pv-prod-table tbody tr').length);
  const look = await page.evaluate(() => { const ov = document.getElementById('pv-overlay'); const T = sel => { const e = ov.querySelector(sel); return e ? Math.round(e.getBoundingClientRect().top) : null; }; const L = sel => { const e = ov.querySelector(sel); return e ? Math.round(e.getBoundingClientRect().left) : null; };
    return { tableLeft: L('.pv-prod-table'), totalLeft: L('.pv-total-block'), sumLeft: L('.pv-sum-table'), supLeft: L('.pv-supplier-line'), recLeft: L('.pv-recipient'), supTop: T('.pv-supplier-line'), recTop: T('.pv-recipient'), payLeft: L('.pv-payment-split > div'), supplierText: (ov.querySelector('.pv-supplier-line')||{}).textContent||'', hasSumTable: !!ov.querySelector('.pv-sum-table'), metaText: (ov.querySelector('.pv-meta')||{}).textContent||'', notesText: (ov.querySelector('.pv-notes')||{}).textContent||'', bankTop: T('.pv-bank'), payTop: T('.pv-payment-split'), notesTop: T('.pv-notes'), hasFooterAcct: !!ov.querySelector('.pv-footer'), spaceBorder: (()=>{const e=ov.querySelector('td.space-cell'); return e?parseFloat(getComputedStyle(e).borderRightWidth):null;})(), flowSteps: ov.querySelectorAll('.pv-flow-step').length, flowNow: (ov.querySelector('.pv-flow-step.is-now strong')||{}).textContent||'', notesSize: ov.querySelector('.pv-notes-item')?parseFloat(getComputedStyle(ov.querySelector('.pv-notes-item')).fontSize):0, nameSize: parseFloat(getComputedStyle(ov.querySelector('.pv-recipient-name')).fontSize), totalColor: getComputedStyle(ov.querySelector('.pv-total-value')).color }; });
  const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
  if (SAVE) fs.writeFileSync(path.join(SAVE, 'doc_' + nC + '_' + nB + '.pdf'), Buffer.from(pdf));
  const pages = Math.max(0, ...(Buffer.from(pdf).toString('latin1').match(/\/Count\s+\d+/g) || []).map(x => +x.replace(/\D/g, ''))); // PDF 목차의 총 쪽수
  // N-431: 2장 이상이면 2장째가 '빈 장'이 아니어야 함(글자 100자 이상). pdftotext가 없는 환경에서는 이 확인만 건너뜀.
  let page2Chars = null;
  if (pages > 1) { const tmp = path.join(require('os').tmpdir(), 'dah-pages-' + process.pid + '.pdf'); fs.writeFileSync(tmp, Buffer.from(pdf)); const r = require('child_process').spawnSync('pdftotext', ['-f', '2', '-l', '2', tmp, '-']); if (!r.error && r.status === 0) page2Chars = r.stdout.toString().replace(/\s+/g, '').length; try { fs.unlinkSync(tmp); } catch (e) {} }
  await page.close(); return { rows, pages, look, page2Chars };
}
(async () => {
  const server = await startServer(ROOT, 9993); const browser = await launchBrowser();
  for (const [nC, nB, max] of [[4, 0, 1], [6, 0, 1], [7, 0, 1], [8, 0, 1], [8, 3, 1], [8, 4, 1], [9, 4, 1], [10, 4, 1], [11, 4, 1], [12, 4, 2], [13, 4, 2], [14, 4, 2]]) {
    const r = await pagesFor(browser, nC, nB);
    ok('표 ' + r.rows + '줄(커튼 ' + nC + '+블라인드 ' + nB + ') → A4 ' + max + '장 이내', r.pages <= max, '실제 ' + r.pages + '장');
    if (r.page2Chars !== null) ok('   └ 2장째가 빈 장이 아님(글자 ' + r.page2Chars + '자)', r.page2Chars >= 100, '빈 장');
  }
  for (const [nC, nB, want] of [[4, 0, 2], [10, 4, 2], [14, 4, 2]]) {
    const r = await pagesFor(browser, nC, nB, true);
    ok('2026-12-24 약관 켬(기본): 표 ' + r.rows + '줄 → 견적서 + 약관 1장 = ' + want + '장', r.pages === want, '실제 ' + r.pages + '장');
  }
  const L = (await pagesFor(browser, 4, 0)).look;
  ok('N-424 B: 합계·소계 왼쪽 시작선이 표와 맞음(4px 이내)', Math.abs(L.totalLeft - L.tableLeft) <= 4 && (L.sumLeft === null || Math.abs(L.sumLeft - L.tableLeft) <= 4), JSON.stringify(L));
  ok('N-424 A: 고객 이름이 크게(20px 이상)', L.nameSize >= 20, JSON.stringify(L));
  ok('N-424 D/N-427 1 → 2026-12-24 새 양식: 합계 금액은 본문 색(#2E2A26) — 흰 바탕 대비 7 이상', L.totalColor === 'rgb(46, 42, 38)', L.totalColor);
  ok('2026-12-24 새 양식: 고객 이름이 위, 회사 정보(pv-supplier-line)는 문서 맨 아래 한 줄로 왼쪽 선이 맞음', L.supTop > L.notesTop && L.recTop < L.payTop && Math.abs(L.supLeft - L.tableLeft) <= 4, JSON.stringify(L));
  ok('2026-12-24 새 양식: 계약금·잔금은 합계 아래 오른쪽 칸', L.payLeft > L.tableLeft + 100 && L.payTop < L.bankTop, JSON.stringify(L));
  ok('N-433 1: 공급자 칸에 대표번호 02-2226-7409가 있음', L.supplierText.indexOf('02-2226-7409') !== -1, L.supplierText);
  ok('N-433 2: 시공 자재·할인이 없으면 \'제품 소계\' 줄이 없음(최종 견적과 같은 금액 중복 방지)', L.hasSumTable === false, JSON.stringify({ hasSumTable: L.hasSumTable }));
  ok('N-433 4: 결제 계좌가 계약금·잔금 바로 아래, 참고사항보다 위에 있음', L.bankTop !== null && L.bankTop > L.payTop && L.bankTop < L.notesTop && !L.hasFooterAcct, JSON.stringify({ b: L.bankTop, p: L.payTop, n: L.notesTop }));
  ok('2026-12-26 진행 순서 5칸, 가견적서는 계약금이 "지금 하실 일", 참고사항 글씨 10.5px 이상', L.flowSteps === 5 && L.flowNow.indexOf('계약금') === 0 && L.notesSize >= 10.4, L.flowSteps + ' / ' + L.flowNow + ' / ' + L.notesSize);
  ok('N-433 6: 공간 칸 오른쪽 세로선이 없음', L.spaceBorder === 0, String(L.spaceBorder));
  ok('N-433 7: 유효기간이 상단 번호 줄에 있고 참고사항에는 중복되지 않음', L.metaText.indexOf('유효기간') !== -1 && L.metaText.indexOf('7일') !== -1 && L.notesText.indexOf('유효기간') === -1, L.metaText + ' | ' + L.notesText);
  await browser.close(); server.close && server.close(); console.log(failed ? '❌ 실패 ' + failed : '✅ 전부 통과'); process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
