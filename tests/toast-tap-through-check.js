#!/usr/bin/env node
// 2026-12-30: 안 보이는 빈 알림창(#toast)이 화면 아래 가운데의 누름을 막던 문제. 사용법: node tests/toast-tap-through-check.js
const path = require('path');
const { launchBrowser, startServer, blockRealNetwork } = require('./_helpers');
(async () => {
  const port = 21500 + Math.floor(Math.random() * 90);
  const server = await startServer(path.resolve(__dirname, '..'), port);
  const browser = await launchBrowser();
  const page = await browser.newPage();
  await blockRealNetwork(page);
  await page.setViewport({ width: 390, height: 844 });
  await page.goto(`http://localhost:${port}/dah-estimate.html`, { waitUntil: 'domcontentloaded', timeout: 15000 });
  await new Promise(r => setTimeout(r, 900));
  const blocks = await page.evaluate(() => {
    const g = document.getElementById('est-auth-gate'); if (g) g.style.display = 'none';
    const t = document.getElementById('toast'), r = t.getBoundingClientRect();
    return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) === t;
  });
  console.log((blocks ? '❌ ' : '✅ ') + '안 보이는 알림창이 누름을 막지 않음');
  await browser.close(); server.close();
  process.exit(blocks ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
setTimeout(() => process.exit(1), 60000);
