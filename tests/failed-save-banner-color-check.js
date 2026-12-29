// tests/failed-save-banner-color-check.js
// 2026-12-09 N-275 5단계: 홈 배너의 빨강은 '서버에 아직 없음이 확인된 백업(서버 버전이 백업 때 그대로)'만. 비교 못 한 것(조회 실패·버전 표시 없음·비교 전)은 노랑.
// 한계: 가짜 화면 객체(vm) 시험, 실제 화면 확인 아님. 옛 코드에서는 모든 기록이 빨강이라 실패해야 함(역검증).
const fs = require('fs'); const vm = require('vm'); const path = require('path');
let fail = 0; const ok = (c, m) => { console.log((c ? '✅ ' : '❌ ') + m); if (!c) fail++; };
function make(store, server) {
  const home = { children: [], insertBefore(n) { this.children.unshift(n); } };
  const mk = () => ({ style: {}, appendChild() {}, remove() {}, set innerHTML(v) { this._h = v; }, get innerHTML() { return this._h; }, set textContent(v) { this._t = v; }, get textContent() { return this._t; } });
  const ctx = {
    localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } },
    document: { getElementById: id => (id === 'home' ? home : null), createElement: mk, body: { appendChild() {} } },
    sbXHR: (m, p, d, cb) => { const id = /id=eq\.([^&]+)/.exec(p)[1]; const r = server[id]; if (r === 'ERR') cb({ status: 500 }, null); else cb(null, r ? [{ id, updated_at: r }] : []); },
    confirm: () => true, alert() {}, showToast() {}, console, JSON, Object, String, Date, Array, isNaN
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.resolve(__dirname, '..', 'dash-failed-saves.js'), 'utf8'), ctx);
  return { ctx, home };
}
const L = '2026-12-08T04:00:00+00:00';
const est = (id, lock) => ({ savedAt: 't-' + id, reason: 'r', editingEstDbId: id, lockUpdatedAt: lock, payload: { customer_name: id } });
const run = (list, server) => { const t = make({ dah_failed_saves: JSON.stringify(list) }, server); let done; t.ctx.reconcileFailedSaves(r => { done = r; }); t.ctx.renderFailedSavesBanner(); return { t, html: t.home.children[0] ? t.home.children[0].innerHTML : '' }; };
// ① 서버가 그대로(=백업이 서버에 아직 없음) → 빨강
let r = run([est('A', L)], { A: L });
ok(/서버에 아직 저장되지 않은 저장 실패가 1건/.test(r.html), '①서버가 백업 때 그대로면 빨간 경고');
// ② 조회 실패 → 노랑(빨강 아님)
r = run([est('B', L)], { B: 'ERR' });
ok(/서버와 비교하지 못한/.test(r.html) && !/서버에 아직 저장되지 않은/.test(r.html), '②서버 조회 실패는 노랑이고 빨간 경고가 아님');
// ③ 버전 표시 없음 → 노랑
r = run([est('C', '')], {});
ok(/서버와 비교하지 못한/.test(r.html) && !/서버에 아직 저장되지 않은/.test(r.html), '③버전 표시 없는 옛 기록은 노랑');
// ④ 섞임 → 빨강 1건 + 노랑 1건 별도 표시
r = run([est('A', L), est('B', L)], { A: L, B: 'ERR' });
ok(/서버에 아직 저장되지 않은 저장 실패가 1건/.test(r.html) && /비교하지 못한 1건 별도/.test(r.html), '④섞여 있으면 빨강 1건에 노랑 1건을 따로 알림');
// ⑤ 서버가 더 새로움 → 보관(배너 대신 회색 보관 줄)
r = run([est('D', L)], { D: '2026-12-09T00:00:00+00:00' });
ok(/보관 중/.test(r.html) && !/서버에 아직 저장되지 않은/.test(r.html) && !/서버와 비교하지 못한/.test(r.html), '⑤서버가 더 새로우면 경고 없이 보관 줄만');
// ⑥ 비교 전(reconcile 안 돌림) → 노랑
const t = make({ dah_failed_saves: JSON.stringify([est('E', L)]) }, {}); t.ctx.renderFailedSavesBanner();
ok(/서버와 비교하지 못한/.test(t.home.children[0].innerHTML) && !/서버에 아직 저장되지 않은/.test(t.home.children[0].innerHTML), '⑥아직 서버와 비교하기 전에는 빨강을 띄우지 않음');
// ⑦ 연결(관찰형): 비교가 끝나면 항상 배너를 다시 그림
ok(/reconcileFailedSaves\(function \(r\) \{ if \(r && typeof renderFailedSavesBanner/.test(fs.readFileSync(path.resolve(__dirname, '..', 'dash-render.js'), 'utf8')), '[관찰형] 비교가 끝나면 배너를 다시 그림(dash-render.js)');
console.log(fail ? '\n❌ 실패 ' + fail : '\n✅ 전부 통과'); process.exit(fail ? 1 : 0);
