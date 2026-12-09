// tests/failed-save-retry-lock-check.js
// 2026-12-09 N-275 1단계: '이 내용 그대로 다시 저장'이 서버의 확정·잔금을 낡은 백업으로 덮어쓰지 않게 함.
// ①서버 버전 표시(lockUpdatedAt)가 없는 기록은 저장 요청 자체를 보내지 않고 막음 ②있는 기록은 updated_at=eq.<버전> 조건을 붙여 보냄
// ③서버가 0건(그 사이 먼저 저장됨)이면 기록을 지우지 않고 안내 ④새 고객 등록(POST, 고객 번호 없음)은 막지 않음.
// 한계: 가짜 서버·vm 시험(운영 화면 확인 아님). 옛 코드에서는 ①②가 실패해야 함(역검증).
const fs = require('fs'); const vm = require('vm'); const path = require('path');
let fail = 0; const ok = (c, m) => { console.log((c ? '✅ ' : '❌ ') + m); if (!c) fail++; };
function load(calls, opts) {
  const store = {};
  const ctx = {
    localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } },
    sbXHR: (m, p, d, cb) => { calls.push({ m, p, d }); if (opts.zero) cb({ status: 200, text: '0건', zeroRows: true }, null); else cb(null, [{}]); },
    confirm: () => true, alert: msg => { calls.alerts.push(msg); }, showToast: () => {},
    document: { getElementById: () => null, createElement: () => ({ style: {}, appendChild() {}, remove() {} }), body: { appendChild() {} } },
    console
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.resolve(__dirname, '..', 'dash-failed-saves.js'), 'utf8'), ctx);
  return { ctx, store };
}
function run(entry, opts) {
  const calls = []; calls.alerts = [];
  const { ctx, store } = load(calls, opts || {});
  store.dah_failed_saves = JSON.stringify([{ savedAt: '2026-12-08T05:14:00Z', reason: '동시저장충돌', editingEstDbId: 'E1', lockUpdatedAt: entry.lock, payload: { a: 1 } }]);
  const e = entry.type === 'customer'
    ? { type: 'customer', savedAt: 's', customerId: entry.customerId, lockUpdatedAt: entry.lock, payload: { client_name: 'x' } }
    : { type: 'estimate', savedAt: '2026-12-08T05:14:00Z', estDbId: 'E1', lockUpdatedAt: entry.lock, payload: { a: 1 } };
  ctx.retryFailedSave(e);
  return { calls, store, ctx };
}
// ① 서버 버전 표시 없음 → 요청 0건
let r = run({ type: 'estimate', lock: '' });
ok(r.calls.length === 0, '①버전 표시 없는 견적서 기록은 저장 요청을 보내지 않음: 요청 ' + r.calls.length + '건');
ok(r.calls.alerts.length === 1 && /덮어쓸 수 있어요/.test(r.calls.alerts[0]), '①막은 이유를 안내함');
r = run({ type: 'customer', customerId: 359, lock: '' });
ok(r.calls.length === 0, '①버전 표시 없는 고객 기록도 요청 0건: ' + r.calls.length);
// ② 버전 표시 있음 → 조건 붙임
r = run({ type: 'estimate', lock: '2026-12-08T04:00:00.123+00:00' });
ok(r.calls.length === 1 && /estimates\?id=eq\.E1&updated_at=eq\.2026-12-08T04%3A00%3A00\.123%2B00%3A00$/.test(r.calls[0].p), '②견적서: updated_at=eq.<버전> 조건이 붙어 나감: ' + (r.calls[0] && r.calls[0].p));
r = run({ type: 'customer', customerId: 359, lock: '2026-12-08T04:00:00+00:00' });
ok(r.calls.length === 1 && /customers\?id=eq\.359&updated_at=eq\./.test(r.calls[0].p), '②고객도 조건이 붙어 나감: ' + (r.calls[0] && r.calls[0].p));
// ③ 0건 → 기록 유지 + 안내
r = run({ type: 'estimate', lock: '2026-12-08T04:00:00+00:00' }, { zero: true });
ok(JSON.parse(r.store.dah_failed_saves || '[]').length === 1, '③서버가 0건이면 백업 기록을 지우지 않음');
ok(r.calls.alerts.some(a => /덮어쓰지 않게 막았어요/.test(a)), '③덮어쓰기를 막았다고 안내함');
// ④ 새 고객 등록은 막지 않음
r = run({ type: 'customer', customerId: undefined, lock: '' });
ok(r.calls.length === 1 && r.calls[0].m === 'POST' && r.calls[0].p === 'customers', '④고객 번호 없는 새 고객 등록(POST)은 그대로 저장됨: ' + (r.calls[0] && r.calls[0].m));
// 기록 목록이 버전 표시를 버리지 않고 이어 줌
const calls2 = []; calls2.alerts = []; const l2 = load(calls2, {});
l2.store.dah_failed_saves = JSON.stringify([{ savedAt: 'z', reason: 'r', editingEstDbId: 'E9', lockUpdatedAt: 'L1', payload: {} }]);
l2.store.dah_failed_customer_saves = JSON.stringify([{ savedAt: 'y', reason: 'r', customerId: 5, lockUpdatedAt: 'L2', payload: {} }]);
const es = l2.ctx.getFailedSaveEntries();
ok(es.length === 2 && es.every(e => e.lockUpdatedAt), '목록 만들 때 버전 표시(lockUpdatedAt)를 버리지 않음');
// [N-275 2단계] 백업을 남기는 4개 파일 5곳이 서버 버전 표시(lockUpdatedAt)를 같이 적는지(관찰형: 소스 글자 확인, 실제 실패 상황 재현은 아님 - 대기열 쪽은 sync-queue-stale-lock-check.js가 실제로 확인)
const src = f => fs.readFileSync(path.resolve(__dirname, '..', f), 'utf8');
const hasLock = (f, startMarker) => { const t = src(f); const i = t.indexOf(startMarker); return i >= 0 && t.slice(i, i + 700).indexOf('lockUpdatedAt:') >= 0; };
ok(hasLock('est-save-stages.js', "failedSaves.push({"), '[관찰형] 견적서 저장 실패 백업(est-save-stages)에 서버 버전 표시가 들어감');
ok(hasLock('est-sync-queue.js', "failedSaves.push({"), '[관찰형] 견적서 재시도 큐 백업(est-sync-queue)에 서버 버전 표시가 들어감');
ok(hasLock('dash-api-writes.js', "failedCustSaves.push({"), '[관찰형] 고객 저장 실패 백업(dash-api-writes 동시저장충돌)에 서버 버전 표시가 들어감');
ok(hasLock('dash-api-writes.js', "fails.push({"), '[관찰형] 고객 서버 확정 거절 백업(dash-api-writes)에 서버 버전 표시가 들어감');
console.log(fail ? '\n❌ 실패 ' + fail : '\n✅ 전부 통과'); process.exit(fail ? 1 : 0);
