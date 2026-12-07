// tests/rail-space-rename-check.js
// 2026-12-07(N-252·N-253, 이윤정 견적서 '커튼은 3곳인데 레일·시공비는 4곳'): 커튼 줄의 '공간'을 공간 선택창(pickSpace)이나 직접 입력(pickCustomSpace)으로
// 바꿔도 이미 붙어 있던 레일·레일시공비 줄의 '위치' 칸이 그대로 옛 공간으로 남았음. 저장한 뒤 다시 열면 위치 이름으로 짝을 맞추기 때문에
// 남는 줄이 '연결 없는 수동 줄'이 되고, 그 커튼을 지워도 레일이 같이 안 지워짐.
// 고친 뒤: 공간을 바꾸면 그 커튼의 레일·레일시공비 위치도 같이 바뀜.
// 검증(고치기 전엔 1·2·3·4가 실패해야 하는 시험):
//   1 줄 복사 → 복사한 줄 공간을 선택창으로 '방2'로 바꿈: 레일·레일시공비 위치가 [거실, 방2]
//   2 같은 일을 직접 입력('드레스룸')으로: 위치가 [거실, 드레스룸]
//   3 저장 → 다시 열기: 레일 줄이 전부 커튼에 연결됨(수동 0줄), 위치 [거실, 방2]
//   4 다시 연 뒤 '방2' 커튼 줄을 지우면 '방2' 레일·레일시공비도 같이 지워져 거실 것만 남음

const path = require('path');
const { launchBrowser, startServer, loginAs } = require('./_helpers');
(async () => {
  const port = 9961;
  const server = await startServer(path.resolve(__dirname, '..'), port);
  const browser = await launchBrowser();
  const errs = [];
  const page = await browser.newPage();
  page.on('pageerror', e => errs.push(e.message));
  page.on('dialog', async d => { try { await d.accept(); } catch (e) {} });
  await page.setRequestInterception(true);
  page.on('request', req => { const u = req.url(); if (u.startsWith('http://localhost') || u.startsWith('http://127.0.0.1')) req.continue(); else if (u.includes('supabase.co')) { const h = { 'Access-Control-Allow-Origin': '*' }; if (req.method() === 'OPTIONS') req.respond({ status: 204, headers: { ...h, 'Access-Control-Allow-Methods': '*', 'Access-Control-Allow-Headers': '*' } }); else req.respond({ status: 200, contentType: 'application/json', headers: h, body: '[]' }); } else req.abort(); });
  await page.setViewport({ width: 1280, height: 1600 });
  await page.goto(`http://localhost:${port}/dah-estimate.html`, { waitUntil: 'domcontentloaded', timeout: 15000 });
  const w = ms => new Promise(r => setTimeout(r, ms));
  await w(900); await loginAs(page, 'master'); await w(800);
  let fail = 0;
  const check = (l, c, d) => { if (c) console.log('✅ ' + l); else { console.log('❌ ' + l + ' — ' + JSON.stringify(d)); fail++; } };
  const run = (mode) => page.evaluate(async (mode) => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const reg = document.getElementById('c-region');
    const rows = () => [...document.querySelectorAll('#curtain-body tr')];
    const typeW = (tr, v) => { const mw = tr.querySelector('.mw'); for (let k = 1; k <= v.length; k++) { mw.value = v.slice(0, k); mw.dispatchEvent(new Event('input', { bubbles: true })); } };
    const svc = kind => [...document.querySelectorAll('#svc-body tr')].filter(t => (t.querySelector('.svc-kind')||{}).value === kind && (t.querySelector('.svc-content')||{}).value !== undefined && (kind === '레일' || /레일 시공비/.test(t.querySelector('.svc-content').value)));
    const info = () => ({ rails: svc('레일').map(t => t.querySelector('.svc-space').value + (t.hasAttribute('data-rail-src') ? '+' : '?')), costs: svc('시공비').map(t => t.querySelector('.svc-space').value + (t.hasAttribute('data-railcost-src') ? '+' : '?')) });
    document.getElementById('curtain-body').innerHTML = ''; document.getElementById('blind-body').innerHTML = ''; document.getElementById('svc-body').innerHTML = '';
    reg.value = '서울'; reg.dispatchEvent(new Event('change', { bubbles: true }));
    addCurtainRow(); const tr0 = rows()[0]; tr0.querySelector('.space-inp').value = '거실'; tr0.querySelector('.mh').value = '234'; typeW(tr0, '271');
    tr0.querySelector('[onclick*=copyCurtainRow]').click(); await sleep(100);
    const clone = rows()[1];
    if (mode === 'pick') { window._spaceTarget = clone.querySelector('.space-inp'); const b = document.createElement('button'); b.dataset.space = '방2'; pickSpace(b); }
    else { window._spaceTarget = clone.querySelector('.space-inp'); document.getElementById('space-custom-input').value = '드레스룸'; pickCustomSpace(); }
    await sleep(100);
    const afterPick = info();
    const items = collectLineItems();
    document.getElementById('curtain-body').innerHTML = ''; document.getElementById('svc-body').innerHTML = '';
    reg.value = ''; window._estEditState.skipAutoSvc = true; window._estEditState.isRestoringEstimate = true; restoreLineItemsToForm(items); window._estEditState.isRestoringEstimate = false;
    reg.value = '서울'; reg.dispatchEvent(new Event('change', { bubbles: true })); window._estEditState.skipAutoSvc = false; await sleep(200);
    const afterReopen = info();
    const second = rows()[1]; const del = second.querySelector('[onclick*=delRow]'); if (del) del.click(); await sleep(100);
    const afterDelete = info();
    return { afterPick, afterReopen, afterDelete };
  }, mode);
  let r = await run('pick');
  check('1 공간 선택창으로 바꾸면 레일·레일시공비 위치도 [거실, 방2]', JSON.stringify(r.afterPick.rails) === '["거실+","방2+"]' && JSON.stringify(r.afterPick.costs) === '["거실+","방2+"]', r.afterPick);
  check('3 저장 → 다시 열기: 전부 커튼에 연결(수동 0줄), 위치 [거실, 방2]', JSON.stringify(r.afterReopen.rails) === '["거실+","방2+"]' && JSON.stringify(r.afterReopen.costs) === '["거실+","방2+"]', r.afterReopen);
  check('4 다시 연 뒤 방2 커튼을 지우면 방2 레일·레일시공비도 같이 지워짐', JSON.stringify(r.afterDelete.rails) === '["거실+"]' && JSON.stringify(r.afterDelete.costs) === '["거실+"]', r.afterDelete);
  r = await run('custom');
  check('2 직접 입력으로 바꾸면 위치가 [거실, 드레스룸]', JSON.stringify(r.afterPick.rails) === '["거실+","드레스룸+"]' && JSON.stringify(r.afterPick.costs) === '["거실+","드레스룸+"]', r.afterPick);
  check('페이지 오류 없음', errs.length === 0, errs);
  await browser.close(); server.close();
  console.log(fail ? '❌ 실패 ' + fail + '건' : '✅ 전부 통과'); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
