// N-265(2026-12-08, 선혜님 '혼자 쓰는데 다른 곳에서 저장됐다고 떠요'): 같은 PC에서 같은 견적서를 두 창으로 열어 둔 경우,
// 한 창이 저장하면 다른 창에 곧바로 '같은 PC의 다른 창에서 저장했어요' 안내가 뜨고, 저장한 창 자신에겐 안 뜬다. 다른 견적서면 안 뜬다.
const path = require('path');
const { launchBrowser, startServer } = require('./_helpers');
let fail = 0;
function ok(c, m) { console.log((c ? '✅ ' : '❌ ') + m); if (!c) fail++; }
setTimeout(() => { console.log('❌ 시간 초과'); process.exit(1); }, 90000);
(async () => {
  const dir = path.resolve(__dirname, '..');
  const server = await startServer(dir, 27163);
  const browser = await launchBrowser();
  try {
    async function open() {
      const page = await browser.newPage();
      await page.setRequestInterception(true);
      page.on('request', (req) => {
        const url = req.url();
        if (url.includes('supabase.co')) {
          const h = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET,POST,PATCH,DELETE,OPTIONS', 'Access-Control-Allow-Headers': '*' };
          if (req.method() === 'OPTIONS') { req.respond({ status: 204, headers: h }); return; }
          req.respond({ status: 200, contentType: 'application/json', headers: h, body: '[]' }); return;
        }
        if (url.startsWith('http://localhost') || url.startsWith('http://127.0.0.1')) req.continue(); else req.abort();
      });
      await page.goto('http://localhost:27163/dah-estimate.html', { waitUntil: 'domcontentloaded', timeout: 15000 });
      await new Promise(r => setTimeout(r, 800));
      return page;
    }
    const A = await open(); const B = await open(); const C = await open();
    await A.evaluate(() => { window._estEditState.editingEstDbId = 'est-1'; });
    await B.evaluate(() => { window._estEditState.editingEstDbId = 'est-1'; });
    await C.evaluate(() => { window._estEditState.editingEstDbId = 'est-OTHER'; });
    const has = (p) => p.evaluate(() => { const b = document.getElementById('est-stale-banner'); return b ? b.textContent : null; });
    ok(typeof await A.evaluate(() => typeof estPingOtherWindows) === 'string' && await A.evaluate(() => typeof estPingOtherWindows) === 'function', '신호 보내는 함수가 있음');
    await A.evaluate(() => estPingOtherWindows('est-1'));
    await new Promise(r => setTimeout(r, 700));
    const tb = await has(B);
    ok(tb && /같은 PC의 다른 창/.test(tb), '같은 견적서를 연 다른 창(B)에 곧바로 "같은 PC의 다른 창" 안내가 뜸 — ' + (tb || '없음'));
    ok((await has(A)) === null, '저장한 창(A) 자신에겐 안내가 안 뜸');
    ok((await has(C)) === null, '다른 견적서를 연 창(C)에는 안내가 안 뜸');
    const src = require('fs').readFileSync(path.join(dir, 'est-save-stages.js'), 'utf8');
    ok((src.match(/estPingOtherWindows\(window\._estEditState\.editingEstDbId\)/g) || []).length >= 2, '저장 성공·덮어쓰기 성공 뒤에 신호를 보냄(est-save-stages.js)');
  } catch (e) { console.log('❌ 오류', e.message); fail++; }
  await browser.close(); server.close && server.close();
  process.exit(fail ? 1 : 0);
})();
