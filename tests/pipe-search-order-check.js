#!/usr/bin/env node
// 2026-12-30: 진행현황 검색 - 늦게 도착한 이전 글자의 답이 마지막 검색 결과를 덮지 않는지.
// 사용법: node tests/pipe-search-order-check.js
const path = require('path');
const { launchBrowser, startServer, loginAs } = require('./_helpers');
const ROOT = path.resolve(__dirname, '..');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const row = (id, name) => ({ id, client_name: name, stage: '시공완료', staff_name: '마스터', price: 1000, date: '2026-08-22', install_date: '2026-09-29', is_archived: false, lead_parked: false, created_at: '2026-08-24T00:00:00+00:00', updated_at: '2026-12-01T00:00:00+00:00', phone: '', addr: '', order_status: {} });
(async () => {
  const rows = [row(1, '시험고객'), row(2, '손현영')];
  const port = 21301 + Math.floor(Math.random() * 90);
  const server = await startServer(ROOT, port), browser = await launchBrowser();
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900 });
  page.on('dialog', async d => { try { await d.accept(); } catch (e) {} });
  let slow = false, n = 0;
  await page.setRequestInterception(true);
  page.on('request', req => {
    const u = req.url();
    if (u.startsWith('http://localhost')) return req.continue();
    if (!u.includes('supabase.co')) return req.abort();
    const h = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' };
    if (req.method() === 'OPTIONS') return req.respond({ status: 204, headers: h });
    let body = '[]';
    const isList = u.includes('/rest/v1/customers?select=*');
    if (u.includes('/auth/v1/')) body = JSON.stringify({ access_token: 't', refresh_token: 't', expires_in: 3600, user: { id: 'test-fake-uuid', email: 'test-master@dah-test.local' } });
    else if (isList) body = JSON.stringify(rows);
    const send = () => req.respond({ status: 200, headers: h, contentType: 'application/json', body }).catch(() => {});
    // 5번째 요청('손현ㅇ')의 답만 늦게 돌려줌
    if (slow && isList) { n++; setTimeout(send, n === 5 ? 1800 : 1000); } else send();
  });
  await page.goto(`http://localhost:${port}/dah-dashboard.html`, { waitUntil: 'domcontentloaded', timeout: 20000 });
  await sleep(900); await loginAs(page, 'master'); await sleep(900);
  await page.evaluate(() => goTab('pipe')); await sleep(1500);
  await sleep(8500); slow = true; // 8초 지나야 다시 서버에 물어봄
  for (const q of ['손', '손ㅎ', '손혀', '손현', '손현ㅇ', '손현여', '손현영']) {
    await page.evaluate(v => { const e = document.getElementById('pipe-search'); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); }, q);
    await sleep(100);
  }
  await sleep(3000);
  const names = await page.evaluate(() => Array.from(document.querySelectorAll('.kanban-item-name')).map(e => e.textContent.trim()));
  const pass = n >= 5 && names.length === 1 && names[0].includes('손현영');
  console.log((pass ? '✅ ' : '❌ ') + '늦게 온 이전 검색의 답이 결과를 덮지 않음' + (pass ? '' : ' — ' + JSON.stringify({ requests: n, names })));
  await browser.close(); server.kill();
  process.exit(pass ? 0 : 1);
})().catch(e => { console.log('❌ 시험 오류: ' + e.stack); process.exit(1); });
