#!/usr/bin/env node
// 2026-12-29 버그검사(선혜님 선택 1·2·4·5번): 옵션추가금 칸 제목, 긴 주소 한 번만 표시, 금액 0인 그래프, 거래처 안내문 우리말.
// 사용법: node tests/screen-audit-fixes-check.js [화면저장폴더]
const path = require('path'), fs = require('fs');
const { launchBrowser, startServer, loginAs } = require('./_helpers');
const ROOT = path.resolve(__dirname, '..');
const shots = process.argv[2] && !process.argv[2].endsWith('.html') ? process.argv[2] : '';
const sleep = ms => new Promise(r => setTimeout(r, ms));
let failed = 0;
const ok = (l, c, d) => { console.log((c ? '✅ ' : '❌ ') + l + (c ? '' : ' — ' + JSON.stringify(d))); if (!c) failed++; };
(async () => {
  const port = 21101 + Math.floor(Math.random() * 90);
  const server = await startServer(ROOT, port), browser = await launchBrowser();
  async function open(file, w) {
    const page = await browser.newPage();
    await page.setViewport({ width: w, height: 900 });
    page.on('dialog', async d => { try { await d.accept(); } catch (e) {} });
    await page.setRequestInterception(true);
    page.on('request', req => {
      const u = req.url();
      if (u.startsWith('http://localhost')) return req.continue();
      if (u.includes('logo.png')) return req.respond({ status: 200, contentType: 'image/png', body: fs.readFileSync(path.join(ROOT, 'logo.png')) });
      if (!u.includes('supabase.co')) return req.abort();
      const h = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' };
      if (req.method() === 'OPTIONS') return req.respond({ status: 204, headers: h });
      if (u.includes('/auth/v1/')) return req.respond({ status: 200, headers: h, contentType: 'application/json', body: JSON.stringify({ access_token: 't', refresh_token: 't', expires_in: 3600, user: { id: 'test-fake-uuid', email: 'test-master@dah-test.local' } }) });
      req.respond({ status: 200, headers: h, contentType: 'application/json', body: '[]' });
    });
    await page.goto(`http://localhost:${port}/${file}`, { waitUntil: 'domcontentloaded', timeout: 20000 });
    await sleep(900); await loginAs(page, 'master'); await sleep(900);
    return page;
  }
  for (const w of [360, 390, 820, 1440]) {
    const page = await open('dah-estimate.html', w);
    await page.evaluate(() => { const g = document.getElementById('est-auth-gate'); if (g) g.style.display = 'none'; document.getElementById('blind-body').innerHTML = ''; addBlindRow(); });
    const blind = await page.evaluate(() => {
      const tr = document.querySelector('#blind-body tr'), cap = tr.querySelector('.bx-cap'), ex = tr.querySelector('.blind-extra'), pr = tr.querySelector('.blind-price');
      if (!cap) return null;
      const c = cap.getBoundingClientRect(), e = ex.getBoundingClientRect(), p = pr.getBoundingClientRect();
      return { text: cap.textContent, dx: Math.abs(c.left - e.left), above: e.top - c.bottom, sameRow: Math.abs(e.top - p.top), cw: cap.scrollWidth - cap.clientWidth, capW: c.width };
    });
    ok(w + 'px 1번: 옵션추가금 칸 바로 위에 제목이 보이고 단가 칸과 나란함', !!blind && blind.text === '옵션추가금' && blind.capW > 40 && blind.dx < 2 && blind.above >= 0 && blind.above < 12 && blind.sameRow < 2 && blind.cw <= 0, blind);

    const measure = () => page.evaluate(() => {
      const el = document.getElementById('c-addr'), f = document.getElementById('c-addr-full'), b = document.getElementById('c-addr-manual-btn');
      const r = el.getBoundingClientRect(), q = f.getBoundingClientRect(), br = b.getBoundingClientRect();
      return { shown: getComputedStyle(f).display !== 'none', text: f.textContent, h: r.height, btnBelow: br.top - r.bottom,
        w: r.width, rowW: el.closest('.info-item').clientWidth, cover: [Math.abs(q.left - r.left), Math.abs(q.top - r.top), Math.abs(q.width - r.width), Math.abs(q.height - r.height)].every(v => v <= 2), inner: f.scrollHeight - f.clientHeight };
    });
    const long = '서울특별시 서초구 반포대로 275 래미안 원베일리 아파트 상가동 지하 1층 123동 4567호 (반포동, 래미안원베일리)';
    await page.evaluate(v => { document.getElementById('c-addr').value = v; }, long); await sleep(300);
    const a = await measure();
    ok(w + 'px 2번: 긴 주소가 칸 자리에 한 번만, 전부 보임', a.shown && a.text === long && a.cover && a.inner <= 1 && a.w > a.rowW * 0.6, a);
    await page.evaluate(() => { document.getElementById('c-addr').value = '서울 서초구'; }); await sleep(300);
    const s = await measure();
    ok(w + 'px 2번: 짧은 주소는 원래 높이', !s.shown && s.h < a.h, { s: s.h, long: a.h, shown: s.shown });
    if (shots) { await page.evaluate(v => { document.getElementById('c-addr').value = v; document.getElementById('c-name').value = '시험 고객'; }, long); await sleep(300);
      const clip = async (sel, name) => { const el = await page.$(sel); if (el) await el.screenshot({ path: path.join(shots, w + '-' + name + '.png') }); };
      await clip('.info-item:has(#c-addr)', 'addr'); await clip('#blind-body tr', 'blind'); }
    await page.evaluate(() => { openVendorInfoInputModal(); });
    await page.evaluate(() => { const g = document.getElementById('vendor-info-input-modal'); if (g) g.remove(); addCurtainRow(); window._dahVendorListRaw = []; openVendorInfoInputModal(); });
    const info = await page.evaluate(() => { const b = document.querySelector('#vendor-info-input-modal .dp-auto'); return b && b.textContent; });
    ok(w + 'px 5번: 거래처 안내문에 영어가 없음', !!info && !/production|material/i.test(info) && /제작/.test(info) && /자재/.test(info), info);
    await page.close();
  }
  for (const w of [390, 1440]) {
    const page = await open('dah-dashboard.html', w);
    const zero = await page.evaluate(async () => { goTab('chart'); await new Promise(r => setTimeout(r, 600)); renderChart(); return Array.from(document.querySelectorAll('svg text')).map(t => t.textContent); });
    ok(w + 'px 4번: 금액이 0이면 "0만원" 눈금 대신 안내 글', !zero.includes('0만원') && zero.includes('이 기간에는 들어온 금액이 없어요'), zero);
    if (shots) { const h = await page.evaluateHandle(() => document.querySelector('svg .chart-empty').ownerSVGElement); await h.screenshot({ path: path.join(shots, w + '-chart.png') }); }
    await page.close();
  }
  await browser.close(); server.kill();
  console.log(failed ? '❌ 실패 ' + failed + '건' : '✅ 전체 통과');
  process.exit(failed ? 1 : 0);
})().catch(e => { console.log('❌ 시험 오류: ' + e.stack); process.exit(1); });
