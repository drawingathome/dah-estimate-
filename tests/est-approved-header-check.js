#!/usr/bin/env node
// tests/est-approved-header-check.js
// 2026-12-25 승인 견본대로 작성 화면 윗부분·메인 한 줄 목록을 맞춤. 견본과 다시 어긋나지 않게 확인.
//  1) '견적서 작성' 제목 보임 2) 위 메뉴 '진단' 누르면 진단 창 3) 휴대폰 '메뉴' 누르면 대시보드 보임
//  4) 마우스 기기 좁은 화면: 아래 띠의 '저장'이 저장 단추를 누름 5) 버튼에 그림 문자 없음
const { launchBrowser, startServer, loginAs, blockRealNetwork } = require('./_helpers');
const path = require('path');
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
let failed = 0;
function ok(l, c, d) { console.log((c ? '✅ ' : '❌ ') + l + (c ? '' : ' — ' + (d || ''))); if (!c) failed++; }
(async () => {
  const port = 26000 + Math.floor(Math.random() * 500);
  const server = await startServer(path.resolve(__dirname, '..'), port), browser = await launchBrowser();
  try {
    for (const w of [1280, 390]) {
      const page = await browser.newPage(); page.on('dialog', d => d.dismiss());
      await page.setViewport({ width: w, height: 860 }); await blockRealNetwork(page);
      await page.goto(`http://localhost:${port}/dah-estimate.html`, { waitUntil: 'domcontentloaded' }); await sleep(1500);
      await loginAs(page, 'master'); await sleep(600);
      const r = await page.evaluate(() => {
        const g = document.getElementById('est-auth-gate'); if (g) g.remove();
        const vis = e => !!e && e.getClientRects().length > 0;
        const h = document.querySelector('.est-page-title');
        const emoji = [...document.querySelectorAll('.container button, #est-side button')].filter(b => /[\u{1F50D}\u{1F4CB}\u{1F4BE}\u{1F5A8}]/u.test(b.textContent)).length;
        const out = { title: vis(h) && h.textContent, emoji };
        const menu = document.getElementById('est-menu-btn');
        const dash = [...document.querySelectorAll('.est-menu button')].find(b => b.textContent.trim() === '대시보드');
        if (vis(menu)) { out.before = vis(dash); menu.click(); out.after = vis(dash); menu.click(); }
        else { const d = document.getElementById('est-diag-btn'); if (d) d.click(); out.diag = !!document.getElementById('self-diag-modal'); }
        let saved = 0; const s = document.getElementById('btn-save-estimate');
        s.addEventListener('click', e => { saved++; e.stopImmediatePropagation(); e.preventDefault(); }, true); s.removeAttribute('onclick');
        const sb = document.getElementById('sticky-save-btn'); if (sb) sb.click(); out.saved = saved;
        return out;
      });
      ok(w + ': 제목 "견적서 작성" 보임', r.title === '견적서 작성', JSON.stringify(r));
      ok(w + ': 버튼에 예전 그림 문자 없음', r.emoji === 0, JSON.stringify(r));
      if (w === 390) ok('390: 메뉴를 눌러야 대시보드가 보임', r.before === false && r.after === true, JSON.stringify(r));
      else ok('1280: 위 메뉴 진단 → 진단 창', r.diag === true, JSON.stringify(r));
      ok(w + ': 아래 띠 저장 → 저장 단추', r.saved === 1, JSON.stringify(r));
      await page.close();
    }
  } catch (e) { console.log('❌ 시험 오류: ' + e.message); failed++; }
  await browser.close(); server.kill ? server.kill() : server.close();
  console.log(failed ? `\n❌ 실패 ${failed}건` : '\n✅ 전부 통과');
  process.exit(failed ? 1 : 0);
})();
