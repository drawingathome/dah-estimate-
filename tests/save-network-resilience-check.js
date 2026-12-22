// tests/save-network-resilience-check.js
// 2026-12-22(N-421): 저장 연타 / 저장 중 인터넷 끊김 / 끊긴 뒤 재시도 때 견적서·고객이 중복으로 생기거나 영구히 잠기지 않는지.
// (가짜 서버 시험 — 실제 Supabase·실제 폰 망 아님)
const path = require('path');
const { launchBrowser, startServer, setupValidSession } = require('./_helpers');
const CORS = { 'Access-Control-Allow-Origin': '*' };
const sleep = ms => new Promise(r => setTimeout(r, ms));
let failed = 0;
function ok(l, c, d) { console.log((c ? '✅ ' : '❌ ') + l + (c ? '' : ' — ' + (d || ''))); if (!c) failed++; }
const FILL = `
  document.getElementById('c-name').value = '끊김시험고객'; document.getElementById('c-phone').value = '01099990001'; document.getElementById('c-addr').value = '서울 서초구';
  document.getElementById('c-measure').value = '2026-10-01'; document.getElementById('c-install').value = '2026-10-05';
  var tr = document.querySelector('.row-curtain'); tr.querySelector('.space-inp').value = '거실';
  tr.querySelector('.mw').value = 300; calcCurtainRow(tr.querySelector('.mw')); tr.querySelector('.mh').value = 240; calcCurtainRow(tr.querySelector('.mh'));
  tr.querySelector('.cprice').value = 45000; calcCurtainRow(tr.querySelector('.cprice'));`;

async function scenario(idx, name, mode) {
  const dir = path.resolve(__dirname, '..'); const port = 29700 + idx;
  const server = await startServer(dir, port); const browser = await launchBrowser(); const page = await browser.newPage();
  page.on('dialog', async d => { try { await d.accept(); } catch (e) {} });
  const jsErrors = []; page.on('pageerror', e => jsErrors.push(e.message));
  await page.setRequestInterception(true);
  const net = { estPost: 0, custPost: 0, custPatch: 0, estPatch: 0, estOk: 0, down: false, delay: 0, failEstOnce: false };
  page.on('request', async (req) => {
    const url = req.url(), method = req.method(); let host = ''; try { host = new URL(url).hostname; } catch (e) {}
    if (host === 'localhost' || host === '127.0.0.1') return req.continue();
    if (/google(usercontent)?\.com$/.test(host)) return req.respond({ status: 200, headers: CORS, contentType: 'application/json', body: '{}' });
    if (!url.includes('supabase.co')) return req.abort();
    if (method === 'OPTIONS') return req.respond({ status: 204, headers: { ...CORS, 'Access-Control-Allow-Methods': '*', 'Access-Control-Allow-Headers': '*' } });
    const p = new URL(url).pathname + new URL(url).search; const ok2 = (s, d) => req.respond({ status: s, headers: CORS, contentType: 'application/json', body: JSON.stringify(d) });
    if (p.includes('/auth/v1/token')) return ok2(200, { access_token: 'x', refresh_token: 'y', expires_in: 3600, user: { id: 'u', email: 'a@b.c' } });
    if (p.includes('/rest/v1/app_settings')) return ok2(200, []);
    const isEstPost = method === 'POST' && p.includes('/rest/v1/estimates'), isCustPost = method === 'POST' && p.includes('/rest/v1/customers');
    if (isEstPost) net.estPost++; if (isCustPost) net.custPost++;
    if (method === 'PATCH' && p.includes('/rest/v1/customers')) net.custPatch++; if (method === 'PATCH' && p.includes('/rest/v1/estimates')) net.estPatch++;
    if ((isEstPost || isCustPost || method === 'PATCH') && net.down) return req.abort('internetdisconnected');
    if (isEstPost && net.failEstOnce) { net.failEstOnce = false; return req.abort('connectionreset'); }
    if (net.delay && (isEstPost || isCustPost)) await sleep(net.delay);
    const body = (() => { try { return JSON.parse(req.postData() || 'null'); } catch (e) { return null; } })();
    if (method === 'GET' && p.includes('select=updated_at')) return ok2(200, [{ updated_at: '2026-09-28T03:00:00Z' }]);
    if (method === 'GET' && p.includes('/rest/v1/estimates')) return ok2(200, []);
    if (isCustPost) return ok2(201, [{ id: 901, ...(body || {}) }]);
    if (method === 'PATCH' && p.includes('/rest/v1/customers')) return ok2(200, [{ id: 901, ...(body || {}) }]);
    if (isEstPost) { net.estOk++; const prefer = req.headers()['prefer'] || ''; if (prefer.includes('return=minimal')) return req.respond({ status: 201, headers: CORS }); return ok2(201, [{ id: 'srv-est-' + net.estOk, ...(body || {}) }]); }
    if (method === 'PATCH') return ok2(200, [{ id: 'srv-est-1', ...(body || {}) }]);
    return ok2(200, []);
  });
  await page.setViewport({ width: 390, height: 900 });
  await page.goto(`http://localhost:${port}/dah-estimate.html`, { waitUntil: 'domcontentloaded', timeout: 15000 }); await sleep(700);
  await setupValidSession(page); await sleep(1500);
  await page.evaluate(FILL);
  const R = { net, page, jsErrors };
  await mode(R, sleep); await browser.close(); server.kill(); return jsErrors;
}
const btnDisabled = page => page.evaluate(() => (document.getElementById('save-btn') || {}).disabled === true);

(async () => {
  // ① 저장 연타 — 서버가 느릴 때(2초) 3번 연속 누르기
  let errs = await scenario(1, '연타', async ({ net, page }) => {
    net.delay = 2000;
    await page.evaluate(() => { saveEstimate(); saveEstimate(); saveEstimate(); });
    await sleep(9000);
    ok('① 저장을 3번 연타해도 견적서가 서버에 1건만 생김', net.estPost === 1, 'estPost=' + net.estPost);
    ok('① 저장을 3번 연타해도 고객 신규 등록이 1건만 생김', net.custPost + net.custPatch <= 1, 'custPost=' + net.custPost + ' custPatch=' + net.custPatch);
    ok('① 끝난 뒤 저장 버튼이 다시 눌리는 상태', !(await btnDisabled(page)));
  });
  // ② 저장 중 인터넷 끊김(고객 저장부터 실패) → 버튼 복구 → 인터넷 복구 후 재시도 1번에 정상 저장
  errs = errs.concat(await scenario(2, '끊김', async ({ net, page }) => {
    net.down = true; await page.evaluate(() => { saveEstimate(); }); await sleep(7000);
    ok('② 끊긴 채 저장해도 저장 버튼이 영구히 잠기지 않음', !(await btnDisabled(page)), '버튼 잠김');
    ok('② 끊긴 채로는 견적서가 서버에 저장되지 않음(거짓 성공 없음)', net.estOk === 0, 'estOk=' + net.estOk);
    const toast = await page.evaluate(() => (document.getElementById('toast') || {}).textContent || '');
    ok('② 끊긴 채 저장하면 안내 문구가 보임(성공 문구가 아님)', toast.length > 0 && !/저장 완료|저장완료|저장되었/.test(toast), 'toast=' + toast);
    net.down = false; await page.evaluate(() => { saveEstimate(); }); await sleep(7000);
    ok('② 인터넷 복구 후 다시 저장하면 견적서 1건 저장됨', net.estOk === 1, 'estOk=' + net.estOk);
  }));
  // ③ 고객 저장은 됐는데 견적서 저장 요청만 한 번 끊김 → 재시도했을 때 고객이 중복 생기지 않음
  errs = errs.concat(await scenario(3, '견적만끊김', async ({ net, page }) => {
    net.failEstOnce = true; await page.evaluate(() => { saveEstimate(); }); await sleep(9000);
    const custAfterFirst = net.custPost;
    ok('③ 견적서 요청이 끊기면 저장 버튼이 다시 풀림', !(await btnDisabled(page)));
    await page.evaluate(() => { saveEstimate(); }); await sleep(8000);
    ok('③ 재시도 후 견적서가 1건만 저장됨', net.estOk === 1, 'estOk=' + net.estOk + ' estPost=' + net.estPost);
    ok('③ 재시도해도 고객이 중복 등록되지 않음(고객 신규등록 1회 이하)', net.custPost <= 1, 'custPost=' + net.custPost + ' (첫 시도 후 ' + custAfterFirst + ')');
  }));
  ok('JS 오류 없음', errs.length === 0, errs.join(' | '));
  console.log(failed ? '\n❌ 실패 ' + failed + '건' : '\n✅ 전부 통과'); process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
