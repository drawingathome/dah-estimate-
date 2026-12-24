// tests/customer-doc-other-row-layout-check.js
// 2026-12-21 F-65·N-413 (선혜님 캡처 '폭에 수량 1이 되어있고 사이즈·제품명이 서로 겹치네'):
// 고객용 견적서(PC·태블릿·폰) 침구 등 기타 품목 줄에서
//  ① 긴 사이즈 글자('퀸사이즈 (스커트 컬러 선택)')가 제품명 칸을 침범하지 않는다(글자 겹침 0, 칸 밖으로 안 넘침)
//  ② 수량 칸 제목이 내용과 맞다: 기타 품목만 있으면 '수량', 커튼/블라인드와 같이 있으면 '폭·수량', 기타 품목이 없으면 '폭'
//  ③ 기타 품목 수량은 'N개'로 표시('수량 N' 글자가 '폭' 칸에 들어가지 않음)
const { launchBrowser, startServer, loginAs } = require('./_helpers');
const path = require('path'), fs = require('fs');
let failed = 0;
function ok(l, c, d) { console.log((c ? '✅ ' : '❌ ') + l + (c ? '' : ' — ' + (d || ''))); if (!c) failed++; }
const ROOT = path.resolve(__dirname, '..');
const LONG = '퀸사이즈 (스커트 컬러 선택)';
async function render(browser, vp, mode) {
  const page = await browser.newPage(); await page.setViewport(vp);
  page.on('dialog', async d => { try { await d.accept(); } catch (e) {} });
  await page.setRequestInterception(true);
  page.on('request', req => {
    const u = req.url();
    if (u.startsWith('http://localhost') || u.startsWith('http://127.0.0.1')) req.continue();
    else if (u.includes('supabase.co')) { const h = { 'Access-Control-Allow-Origin': '*' }; if (req.method() === 'OPTIONS') req.respond({ status: 204, headers: { ...h, 'Access-Control-Allow-Methods': '*', 'Access-Control-Allow-Headers': '*' } }); else req.respond({ status: 200, contentType: 'application/json', headers: h, body: '[]' }); }
    else if (u.includes('logo.png')) req.respond({ status: 200, contentType: 'image/png', body: fs.readFileSync(path.join(ROOT, 'logo.png')) });
    else req.abort();
  });
  await page.goto('http://localhost:9967/dah-estimate.html', { waitUntil: 'domcontentloaded', timeout: 20000 });
  await new Promise(r => setTimeout(r, 1200)); await loginAs(page, 'master'); await new Promise(r => setTimeout(r, 1000));
  await page.evaluate((mode, LONG) => {
    document.getElementById('c-name').value = '시험가'; document.getElementById('c-phone').value = '010-9000-0001'; document.getElementById('c-addr').value = '서울 시험구 시험로 1';
    document.getElementById('curtain-body').innerHTML = ''; document.getElementById('blind-body').innerHTML = ''; document.getElementById('other-body').innerHTML = '';
    if (mode !== 'noother') {
      addOtherItemRow(); const tr = document.querySelector('#other-body tr:last-child');
      tr.querySelector('.other-name').value = '딥슬립카본이불'; tr.querySelector('.other-size').value = LONG;
      tr.querySelector('.other-price').value = 336000; tr.querySelector('.other-qty').value = '1';
      calcOtherItemRow(tr.querySelector('.other-qty'));
    }
    if (mode !== 'onlyother') {
      addCurtainRow(); const c = document.querySelector('#curtain-body tr:last-child');
      c.querySelector('.space-inp').value = '거실'; c.querySelector('.c-display-name').value = '시험커튼';
      c.querySelector('.mw').value = '300'; c.querySelector('.mh').value = '240'; c.querySelector('.pnum').value = '2';
      c.querySelector('.cprice').value = 500000;
    }
    if (typeof calcTotal === 'function') calcTotal();
    printForCustomer();
    const g = document.getElementById('est-auth-gate'); if (g) g.style.display = 'none';
  }, mode, LONG);
  await new Promise(r => setTimeout(r, 1200));
  return page;
}
(async () => {
  const server = await startServer(ROOT, 9967); const browser = await launchBrowser();
  const VPS = [['PC 1280px', { width: 1280, height: 900 }], ['태블릿 768px', { width: 768, height: 900 }], ['폰 390px', { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true }]];
  for (const [label, vp] of VPS) {
    // 기타 품목만 + 커튼과 함께
    for (const mode of ['onlyother', 'mixed']) {
      const page = await render(browser, vp, mode);
      const m = await page.evaluate((LONG) => {
        const ov = document.getElementById('pv-overlay');
        const vis = e => e && e.offsetParent !== null && getComputedStyle(e).display !== 'none';
        const rows = [...ov.querySelectorAll('.pv-prod-table tbody tr')];
        const otherTr = rows.find(r => r.textContent.indexOf('딥슬립카본이불') !== -1);
        const sz = otherTr && otherTr.querySelector('td.sz'), nm = otherTr && otherTr.querySelector('td.name');
        function textRect(td) { const rg = document.createRange(); rg.selectNodeContents(td); const rs = [...rg.getClientRects()]; return rs; }
        function inter(a, b) { const w = Math.min(a.right, b.right) - Math.max(a.left, b.left), h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top); return w > 1 && h > 1; }
        let overlap = false;
        if (sz && nm) { const A = textRect(sz), B = textRect(nm); overlap = A.some(a => B.some(b => inter(a, b))); }
        const szR = sz && sz.getBoundingClientRect(), nmR = nm && nm.getBoundingClientRect();
        const szTextRight = sz ? Math.max.apply(null, textRect(sz).map(r => r.right)) : 0;
        const heads = [...ov.querySelectorAll('.pv-prod-table thead th')].filter(vis).map(t => t.textContent.trim());
        const widthCells = [...ov.querySelectorAll('.pv-prod-table td.pv-hide-m')].filter(vis).map(e => e.textContent.trim());
        function tr0(el) { const rg = document.createRange(); rg.selectNodeContents(el); const rs = [...rg.getClientRects()]; return { l: Math.min.apply(null, rs.map(r => r.left)), r: Math.max.apply(null, rs.map(r => r.right)) }; }
        const subLbl = [...ov.querySelectorAll('.pv-sum-table td')].find(t => t.textContent.trim() === '제품 소계');
        const subVal = subLbl && subLbl.parentElement.querySelector('td.sum-val');
        const totLbl = ov.querySelector('.pv-total-label'), totVal = ov.querySelector('.pv-total-value');
        const align = (subLbl && subVal && totLbl && totVal) ? { lblDx: tr0(totLbl).l - tr0(subLbl).l, valDx: tr0(totVal).r - tr0(subVal).r } : null;
        return { align, found: !!(sz && nm), overlap, spill: sz ? szTextRight - szR.right : 0, szTextRight, nameLeft: nmR ? nmR.left : 0, heads, widthCells, hasLong: sz && sz.textContent.indexOf(LONG) !== -1 };
      }, LONG);
      ok(label + ' [' + mode + '] 긴 사이즈 글자가 표에 있다', m.found && m.hasLong, JSON.stringify(m));
      ok(label + ' [' + mode + '] 사이즈 글자와 제품명 글자가 겹치지 않는다', m.found && !m.overlap, JSON.stringify({ overlap: m.overlap }));
      ok(label + ' [' + mode + '] 사이즈 글자가 칸 밖으로 넘치지 않는다(넘침 ' + Math.round(m.spill) + 'px)', m.found && m.spill <= 1 && m.szTextRight <= m.nameLeft + 1, JSON.stringify({ spill: m.spill, szTextRight: m.szTextRight, nameLeft: m.nameLeft }));
      // N-433: 시공 자재·할인이 없으면 '제품 소계' 줄이 없어짐(최종 견적과 같은 금액 중복). 줄이 있을 때만 좌우 선 맞춤을 확인.
      if (mode === 'onlyother' && m.align) { ok(label + ' 합계 줄 \'최종 견적\' 글자·금액이 위 \'제품 소계\' 줄과 같은 좌우 선에 맞는다(왼쪽 ' + (m.align ? Math.round(m.align.lblDx) : '?') + 'px·오른쪽 ' + (m.align ? Math.round(m.align.valDx) : '?') + 'px 차이)', !!m.align && Math.abs(m.align.lblDx) <= 2 && Math.abs(m.align.valDx) <= 2, JSON.stringify(m.align)); }
      if (label.indexOf('폰') === -1) {
        const want = mode === 'onlyother' ? '수량' : '폭·수량';
        ok(label + ' [' + mode + '] 수량 칸 제목이 \'' + want + '\'', m.heads.indexOf(want) !== -1 && m.heads.indexOf('폭') === -1, JSON.stringify(m.heads));
        ok(label + ' [' + mode + '] 기타 품목 수량이 \'1개\'로 표시(\'수량 1\' 아님)', m.widthCells.indexOf('1개') !== -1 && m.widthCells.indexOf('수량 1') === -1, JSON.stringify(m.widthCells));
      }
      await page.close();
    }
    if (label.indexOf('PC') !== -1) {
      const page = await render(browser, vp, 'noother');
      const heads = await page.evaluate(() => [...document.querySelectorAll('#pv-overlay .pv-prod-table thead th')].map(t => t.textContent.trim()));
      ok(label + ' [커튼만] 칸 제목은 \'수량(폭)\'(N-433)', heads.indexOf('수량(폭)') !== -1 && heads.indexOf('폭') === -1 && heads.indexOf('수량') === -1 && heads.indexOf('폭·수량') === -1, JSON.stringify(heads));
      await page.close();
    }
  }
  await browser.close(); server.kill ? server.kill() : server.close && server.close();
  console.log(failed ? '\n❌ 실패 ' + failed + '건' : '\n✅ 전부 통과'); process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
