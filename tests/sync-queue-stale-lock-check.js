// tests/sync-queue-stale-lock-check.js
// 2026-12-07 N-257: 저장 대기열에 '이 수정 시각일 때만 저장'(updated_at=eq.) 조건이 붙은 낡은 요청이 있고 서버가 이미 더 새 버전이면
// 영원히 0건으로 30초마다 반복되던 문제 → 내용은 백업에 남기고 대기열에서 빼고 알림. 조건 없는 0건(권한 문제 등)과 일시 오류는 그대로 둠.
// 한계: 가짜 서버·내 Chromium 시험(운영 화면 확인 아님).
const path = require('path');
const { launchBrowser, startServer, loginAs, blockRealNetwork } = require('./_helpers');
let fail = 0; const ok = (c, m) => { console.log((c ? '✅ ' : '❌ ') + m); if (!c) fail++; };
setTimeout(() => { console.log('❌ 시간 초과'); process.exit(1); }, 60000);
(async () => {
  const server = await startServer(path.resolve(__dirname, '..'), 27187); const browser = await launchBrowser();
  try {
    const page = await browser.newPage(); const errs = []; page.on('pageerror', e => errs.push(e.message));
    await blockRealNetwork(page);
    await page.goto('http://localhost:27187/dah-dashboard.html', { waitUntil: 'domcontentloaded', timeout: 15000 });
    await new Promise(r => setTimeout(r, 700)); await loginAs(page, 'master');
    const r = await page.evaluate(async () => {
      const out = {}; window.__toast = []; window.showToast = function (m) { window.__toast.push(m); };
      // 잠금 조건(updated_at=eq.)이 붙은 요청은 서버가 0건, 조건 없는 요청(b1)도 0건(권한), c1은 일시 오류
      window.sbXHR = function (m, p, d, cb) {
        if (/eq\.c1/.test(p)) { cb({ status: 500, text: 'boom' }, null); return; }
        cb({ status: 200, text: '0건 반영됨(권한 문제일 수 있음)', zeroRows: true }, null);
      };
      localStorage.removeItem('dah_failed_customer_saves');
      addToPendingSyncQueue('a1:fields:memo', 'PATCH', 'customers?id=eq.a1&updated_at=eq.2026-10-06T04%3A27%3A15.845701%2B00%3A00', { memo: '낡은 내용' });
      addToPendingSyncQueue('b1:fields:memo', 'PATCH', 'customers?id=eq.b1', { memo: '잠금 없음' });
      addToPendingSyncQueue('c1:fields:memo', 'PATCH', 'customers?id=eq.c1&updated_at=eq.2026-10-06T04%3A27%3A15.845701%2B00%3A00', { memo: '일시 오류' });
      out.before = getPendingSyncQueue().length;
      retryPendingSync();
      await new Promise(r => setTimeout(r, 150));
      out.left = getPendingSyncQueue().map(i => i.path.split('eq.')[1].split('&')[0]).sort().join(',');
      const fails = JSON.parse(localStorage.getItem('dah_failed_customer_saves') || '[]');
      out.backup = fails.map(f => f.customerId + ':' + (f.payload && f.payload.memo)).join('|');
      out.lockSaved = (fails[0] && fails[0].lockUpdatedAt) || '';
      out.toast = window.__toast.join('|');
      return out;
    });
    ok(r.before === 3, '대기열 3건 준비: ' + r.before);
    ok(r.left === 'b1,c1', '잠금 조건이 붙은 낡은 요청(a1)만 대기열에서 빠지고, 잠금 없는 0건(b1)·일시 오류(c1)는 남음: ' + r.left);
    ok(r.backup === 'a1:낡은 내용', '빠진 요청의 내용이 백업에 남음: ' + r.backup);
    ok(r.lockSaved === '2026-10-06T04:27:15.845701+00:00', '[N-275 2단계] 백업에 그 요청의 서버 버전 표시(lockUpdatedAt)도 함께 남음: ' + r.lockSaved);
    ok(/먼저 저장돼 보내지 않았어요/.test(r.toast), '안내 문구가 뜸: ' + r.toast.slice(0, 80));
    ok(errs.length === 0, 'JS 오류 없음 ' + errs.join('|'));
  } catch (e) { console.log('❌ 예외', e.message); fail++; }
  await browser.close(); server.kill(); process.exit(fail ? 1 : 0);
})();
