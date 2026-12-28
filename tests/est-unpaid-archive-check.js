#!/usr/bin/env node
// 2026-12-28: 결제 안 한 계약 전 견적은 14일이 지났거나 고객이 '보류'면 '계약 안한 보관함'으로(선혜님 선택).
// 사용법: node tests/est-unpaid-archive-check.js dah-dashboard.html
const path = require('path');
const { launchBrowser, startServer, loginAs, blockRealNetwork } = require('./_helpers');

async function run() {
  const file = path.basename(process.argv[2] || 'dah-dashboard.html');
  const port = 20951 + Math.floor(Math.random() * 40);
  const server = await startServer(path.resolve(__dirname, '..'), port);
  const browser = await launchBrowser();
  const page = await browser.newPage();
  page.on('dialog', async d => { try { await d.accept(); } catch (e) {} });
  await blockRealNetwork(page);
  await page.setViewport({ width: 390, height: 900 });
  await page.goto(`http://localhost:${port}/${file}`, { waitUntil: 'domcontentloaded', timeout: 15000 });
  await new Promise(r => setTimeout(r, 700));
  await loginAs(page, 'master');

  const res = await page.evaluate(() => {
    const ago = d => new Date(Date.now() - d * 86400000).toISOString();
    const cases = [
      // 이름, 고객 추가값, 견적 추가값, 저장한 지(일), 있어야 할 곳
      ['최근가견적', {}, {}, 3, 'active'],
      ['열삼일', {}, {}, 13, 'active'],
      ['열다섯일', {}, {}, 15, 'rejected_archive'],
      ['보류최근', { leadParked: true }, {}, 1, 'rejected_archive'],
      ['선금낸고객', { depositAmount: 500000 }, {}, 40, 'active'],
      ['선금단계', { stage: '선금결제' }, {}, 40, 'active'],
      ['확정견적서', {}, { status: 'final' }, 40, 'active']
    ];
    saveCustomers(cases.map((c, i) => Object.assign({ id: 700 + i, clientName: c[0], phone: '0101234000' + i, stage: '가견적', staffName: '마스터', date: todayStr() }, c[1])));
    localStorage.setItem('dah_saved', JSON.stringify(cases.map((c, i) => Object.assign({ no: 'U' + i, clientId: 700 + i, clientName: c[0], price: 1000000, status: 'ga', contractStatus: 'pending', staffName: '마스터', savedAt: ago(c[3]) }, c[2]))));
    goTab('est-list');
    const text = f => { setEstArchiveFilter(f); return document.getElementById('est-list-body').textContent; };
    const active = text('active'), rejected = text('rejected_archive');
    return cases.map(c => ({ name: c[0], want: c[4], inActive: active.includes(c[0]), inRejected: rejected.includes(c[0]) }));
  });

  let failed = 0;
  res.forEach(r => {
    const good = r.want === 'active' ? (r.inActive && !r.inRejected) : (!r.inActive && r.inRejected);
    console.log((good ? '✅' : '❌') + ' ' + r.name + ' → ' + (r.want === 'active' ? '진행중' : '계약 안한 보관함'));
    if (!good) failed++;
  });
  await browser.close(); server.close();
  process.exit(failed ? 1 : 0);
}
run().catch(e => { console.error(e); process.exit(1); });
setTimeout(() => process.exit(1), 30000);
