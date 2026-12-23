// tests/customer-doc-print-pages-check.js
// 2026-12-23(N-423): 가견적서를 A4로 인쇄할 때 줄 수가 많아도 1장에 들어가고, 빈 장/안내문만 단독 장이 생기지 않아야 한다.
const { launchBrowser, startServer, loginAs } = require('./_helpers');
const path = require('path'), fs = require('fs');
let failed = 0;
function ok(l, c, d) { console.log((c ? '✅ ' : '❌ ') + l + (c ? '' : ' — ' + (d || ''))); if (!c) failed++; }
const ROOT = path.resolve(__dirname, '..');
const SAVE = process.env.DAH_SAVE_PDF_DIR || '';
async function pagesFor(browser, nC, nB) {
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
  await page.evaluate((nC, nB) => {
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
  }, nC, nB);
  await new Promise(r => setTimeout(r, 1200)); await page.emulateMediaType('print');
  const rows = await page.evaluate(() => document.querySelectorAll('#pv-overlay .pv-prod-table tbody tr').length);
  const look = await page.evaluate(() => { const ov = document.getElementById('pv-overlay'); const L = sel => { const e = ov.querySelector(sel); return e ? Math.round(e.getBoundingClientRect().left) : null; };
    return { tableLeft: L('.pv-prod-table'), totalLeft: L('.pv-total-block'), sumLeft: L('.pv-sum-table'), nameSize: parseFloat(getComputedStyle(ov.querySelector('.pv-recipient-name')).fontSize), totalColor: getComputedStyle(ov.querySelector('.pv-total-value')).color }; });
  const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
  if (SAVE) fs.writeFileSync(path.join(SAVE, 'doc_' + nC + '_' + nB + '.pdf'), Buffer.from(pdf));
  const pages = Math.max(0, ...(Buffer.from(pdf).toString('latin1').match(/\/Count\s+\d+/g) || []).map(x => +x.replace(/\D/g, ''))); // PDF 목차의 총 쪽수
  await page.close(); return { rows, pages, look };
}
(async () => {
  const server = await startServer(ROOT, 9993); const browser = await launchBrowser();
  for (const [nC, nB, max] of [[4, 0, 1], [6, 0, 1], [7, 0, 1], [8, 0, 1], [8, 3, 1], [9, 4, 1]]) {
    const r = await pagesFor(browser, nC, nB);
    ok('표 ' + r.rows + '줄(커튼 ' + nC + '+블라인드 ' + nB + ') → A4 ' + max + '장 이내', r.pages <= max, '실제 ' + r.pages + '장');
  }
  const L = (await pagesFor(browser, 4, 0)).look;
  ok('N-424 B: 합계·소계 왼쪽 시작선이 표와 맞음(4px 이내)', Math.abs(L.totalLeft - L.tableLeft) <= 4 && Math.abs(L.sumLeft - L.tableLeft) <= 4, JSON.stringify(L));
  ok('N-424 A: 고객 이름이 크게(20px 이상)', L.nameSize >= 20, JSON.stringify(L));
  ok('N-424 D: 합계 금액 색이 진한 주황(빨강 성분 ≤ 200)', +/\d+/.exec(L.totalColor)[0] <= 200, L.totalColor);
  await browser.close(); server.close && server.close(); console.log(failed ? '❌ 실패 ' + failed : '✅ 전부 통과'); process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
