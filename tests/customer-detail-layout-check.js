// 2026-12-26 고객 상세 새 디자인: 세 기기에서 (1) 가로로 넘치지 않음 (2) 머리·탭·할 일 버튼 44px 이상 (3) '○○(으)로' 조사 (4) 견적서가 없을 때 "견적과 다름"이 안 뜸
const path = require('path');
const { launchBrowser, startServer, loginAs, blockRealNetwork } = require('./_helpers');
(async () => {
  const server = await startServer(path.join(__dirname, '..'), 27231), browser = await launchBrowser(), page = await browser.newPage();
  const fails = [], errs = []; page.on('pageerror', e => errs.push(e.message));
  await blockRealNetwork(page);
  for (const [w, h] of [[390, 844], [820, 1180], [1280, 900]]) {
    await page.setViewport({ width: w, height: h });
    await page.goto('http://localhost:27231/dah-dashboard.html', { waitUntil: 'domcontentloaded' }); await new Promise(r => setTimeout(r, 900)); await loginAs(page, 'master');
    await page.evaluate(() => saveCustomers([{ id: 1, clientName: '시험고객', phone: '010-0000-0000', addr: '서울', stage: '확정견적', staffName: '장선혜', date: '2026-12-20', price: 1500000, depositAmount: 500000 }]));
    await page.evaluate(() => openDetail('시험고객', 1)); await new Promise(r => setTimeout(r, 900));
    const m = await page.evaluate(() => {
      const box = document.querySelector('#detail-overlay .modal-box'), b = box.getBoundingClientRect();
      const small = Array.from(box.querySelectorAll('.dt-head button,.dt-tabs button,.dt-dock button')).filter(e => { const r = e.getBoundingClientRect(); return r.width && r.height < 43; }).map(e => e.textContent.trim());
      return { over: box.scrollWidth - box.clientWidth, outside: b.right > innerWidth + 1, small, text: box.innerText };
    });
    if (m.over > 0 || m.outside) fails.push(w + ': 가로 넘침 ' + m.over);
    if (m.small.length) fails.push(w + ': 44px 미만 ' + m.small.join(','));
    if (m.text.indexOf('잔금결제로 진행') < 0) fails.push(w + ': "잔금결제로 진행" 문구 없음');
    if (m.text.indexOf('견적과 다름') >= 0) fails.push(w + ': 견적서가 없는데 "견적과 다름"');
    if (m.text.indexOf('남은 잔금') < 0 || m.text.indexOf('1,000,000원') < 0) fails.push(w + ': 남은 잔금 표시 없음');
  }
  if (errs.length) fails.push('화면 오류: ' + errs.join(' / '));
  console.log(fails.length ? 'FAIL\n' + fails.join('\n') : 'PASS 고객 상세 화면 배치(휴대폰·아이패드·컴퓨터)');
  await browser.close(); server.close && server.close(); process.exit(fails.length ? 1 : 0);
})();
