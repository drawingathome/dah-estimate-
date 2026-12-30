#!/usr/bin/env node
// 2026-12-28: AS 서류 3장(발주서 모양)과 진행 6단계. 사용법: node tests/as-doc-check.js dah-dashboard.html [화면저장폴더]
const path = require('path');
const fs = require('fs');
const { launchBrowser, startServer, loginAs, blockRealNetwork } = require('./_helpers');
(async () => {
  const file = path.basename(process.argv[2] || 'dah-dashboard.html');
  const shots = process.argv[3];
  const port = 21001 + Math.floor(Math.random() * 90);
  const server = await startServer(path.resolve(__dirname, '..'), port);
  const browser = await launchBrowser();
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('dialog', async d => { try { await d.accept(); } catch (e) {} });
  await blockRealNetwork(page);
  await page.setViewport({ width: 390, height: 900 });
  await page.goto(`http://localhost:${port}/${file}`, { waitUntil: 'domcontentloaded', timeout: 15000 });
  await new Promise(r => setTimeout(r, 700));
  await loginAs(page, 'master');
  let failed = 0;
  const ok = (label, cond, detail) => { console.log((cond ? '✅ ' : '❌ ') + label + (cond ? '' : ' — ' + JSON.stringify(detail))); if (!cond) failed++; };
  const has = await page.evaluate(() => typeof openAsDoc === 'function');
  ok('AS 서류 기능이 있음', has, has);
  if (has) {
    await page.evaluate(() => {
      localStorage.setItem('dah_vendor_list', JSON.stringify([{ name: '윈텍', categories: ['blind'] }, { name: '덱스터', categories: ['blind'] }, { name: '다단다', categories: ['install'] }]));
    });
    for (const kind of ['hq', 'visit', 'install']) {
      const r = await page.evaluate(k => {
        openAsDoc(k, { id: 1, clientName: '홍길동', phone: '010-0000-0000', addr: '서울 서초구 시험로 1', addrDetail: '101호', installDate: '2026-09-29', orderStatus: { blind: { done: true, vendor: '윈텍', vendors: ['윈텍'], orderDate: '2026-09-10' } } },
          { receipt_date: '2026-12-28', visit_date: '2026-12-30', symptom: '끈 고장', fee_type: '무상' });
        const p = document.querySelector('#asd-ov .asd-paper');
        const f = n => { const el = p.querySelector('[data-f="' + n + '"]'); return el && el.textContent; };
        return { text: p.textContent, pickup: f('pickup'), deliver: f('deliver'), vendor: f('vendor'), editable: p.querySelectorAll('[contenteditable="true"]').length,
          overflow: p.scrollWidth - p.clientWidth };
      }, kind);
      ok(kind + ': 칸을 고칠 수 있음', r.editable >= 8, r.editable);
      ok(kind + ': 휴대폰 너비에서 넘치지 않음', r.overflow <= 1, r.overflow);
      if (kind === 'hq') {
        ok('본사: 수거·납품 장소 기본값 캔가공소', r.pickup === '캔가공소' && r.deliver === '캔가공소', r);
        ok('본사: 이 고객에게 발주한 업체가 발주처', r.vendor === '윈텍', r.vendor);
        ok('본사: 발주 시기는 실제 발주일', r.text.includes('2026-09-10') && !r.text.includes('2026-09-29'), r.text);
        const none = await page.evaluate(() => { const read = c => { openAsDoc('hq', c, {}); const p = document.querySelector('#asd-ov .asd-paper'); return [p.querySelector('[data-f="vendor"]').textContent, p.textContent]; };
          const two = read({ id: 2, clientName: '둘', installDate: '2026-09-29', orderStatus: { blind: { vendors: ['윈텍', '덱스터'] } } });
          const no = read({ id: 3, clientName: '없음', installDate: '2026-09-29' });
          read({ id: 1, clientName: '홍길동', orderStatus: { blind: { vendors: ['윈텍'] } } });
          return { two: two[0], no: no[0], date: no[1].includes('2026-09') }; });
        ok('본사: 업체가 둘이거나 기록이 없으면 비움, 시공일은 발주 시기에 안 씀', none.two === '' && none.no === '' && !none.date, none);
        ok('본사: 고객 연락처·주소는 넣지 않음', !r.text.includes('010-0000-0000') && !r.text.includes('시험로'), r.text);
        const v = await page.evaluate(() => { document.querySelector('#asd-ov [data-vendor="덱스터"]').click(); return document.querySelector('#asd-ov [data-f="vendor"]').textContent; });
        ok('본사: 업체 버튼으로 바꿈', v === '덱스터', v);
        const input = await page.$('#asd-ov input[type="file"]');
        await input.uploadFile(path.resolve(__dirname, '..', 'icon-192.png'));
        await new Promise(res => setTimeout(res, 400));
        ok('본사: 고른 사진이 서류에 들어감', await page.evaluate(() => document.querySelectorAll('#asd-ov .asd-photos img').length === 1));
      } else {
        ok(kind + ': 고객·주소·기사 자동 입력', r.text.includes('010-0000-0000') && r.text.includes('101호') && r.text.includes('다단다'), r.text);
        const d = await page.evaluate(() => {
          const p = document.querySelector('#asd-ov .asd-paper'), i = p.querySelector('.asd-cal-input');
          if (!i) return null;
          let opened = 0; i.showPicker = () => { opened++; };
          p.querySelector('.when').click();
          i.value = '2027-01-05'; i.dispatchEvent(new Event('change', { bubbles: true }));
          return { opened, text: p.querySelector('.asd-date').textContent, spell: p.spellcheck, buttons: p.querySelectorAll('.when button, .asd-cal').length };
        });
        ok(kind + ': 날짜를 누르면 달력, 고르면 요일까지 적힘', !!d && d.opened === 1 && d.buttons === 0 && d.text === '1월 5일 (화)', d);
        ok(kind + ': 빨간 맞춤법 밑줄이 안 뜸', !!d && d.spell === false, d);
      }
      await page.setViewport({ width: 360, height: 900 });
      const t = await page.evaluate(() => { const h = document.querySelector('#asd-ov .asd-head'); return h.querySelector('div').getBoundingClientRect().right - h.getBoundingClientRect().right; });
      ok(kind + ': 좁은 휴대폰(360)에서 제목이 선 안', t <= 0.5, t);
      if (shots) await page.screenshot({ path: path.join(shots, 'as-' + kind + '.png') });
      const made = await page.evaluate(() => new Promise(res => {
        navigator.canShare = () => true;
        navigator.share = d => { res({ name: d.files[0].name, size: d.files[0].size }); return Promise.resolve(); };
        document.querySelector('#asd-ov .asd-make').click();
        setTimeout(() => res(null), 8000);
      }));
      ok(kind + ': 그림 파일이 만들어짐', !!made && made.size > 5000, made);
      if (shots && made) {
        const data = await page.evaluate(() => window['html2canvas'](document.querySelector('#asd-ov .asd-paper'), { scale: 1, windowWidth: 900, onclone: d => d.querySelector('.asd-paper').classList.add('is-shot') }).then(c => c.toDataURL()));
        fs.writeFileSync(path.join(shots, 'as-' + kind + '-image.png'), Buffer.from(data.split(',')[1], 'base64'));
      }
    }
  }
  ok('화면 오류 없음', errors.length === 0, errors);
  await browser.close(); server.close();
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
setTimeout(() => process.exit(1), 80000);
