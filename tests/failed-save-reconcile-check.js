// tests/failed-save-reconcile-check.js
// 2026-12-09 N-275 3단계: 저장 실패 백업이 '이미 낡았는지' 서버와 대조해 판정(reconcileFailedSaves).
// 규칙: 서버가 확실히 더 새로움→보관함으로 옮김(지우지 않음) / 같음·조회실패·행없음·버전표시없음·새고객→그대로 둠 / 서버에는 읽기(GET)만 보냄.
// 한계: 가짜 서버·vm 시험(운영 화면 확인 아님). 옛 코드에서는 reconcileFailedSaves 가 없어 전부 실패해야 함(역검증).
const fs = require('fs'); const vm = require('vm'); const path = require('path');
let fail = 0; const ok = (c, m) => { console.log((c ? '✅ ' : '❌ ') + m); if (!c) fail++; };
function make(server, opts) {
  opts = opts || {};
  const store = {}; const calls = [];
  const ctx = {
    localStorage: { getItem: k => (k in store ? store[k] : null), removeItem: k => { delete store[k]; },
      setItem: (k, v) => { if (opts.archiveFails && /_archive$/.test(k)) throw new Error('quota'); store[k] = String(v); } },
    sbXHR: (m, p, d, cb) => { calls.push({ m, p }); const id = (/id=eq\.([^&]+)/.exec(p) || [])[1]; const r = server[decodeURIComponent(p.split('?')[0] + ':' + id)];
      if (r === 'ERR') cb({ status: 500, text: 'x' }, null); else cb(null, r === undefined ? [] : [{ id, updated_at: r }]); },
    confirm: () => true, alert() {}, showToast() {},
    document: { getElementById: () => null, createElement: () => ({ style: {}, appendChild() {}, remove() {} }), body: { appendChild() {} } },
    console, Date, JSON, Object, String, isNaN, Array
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.resolve(__dirname, '..', 'dash-failed-saves.js'), 'utf8'), ctx);
  return { ctx, store, calls };
}
function recon(t) { let res; t.ctx.reconcileFailedSaves(r => { res = r; }); return res; }
const est = (id, lock, at) => ({ savedAt: at || ('t-' + id), reason: 'r', editingEstDbId: id, lockUpdatedAt: lock, payload: { customer_name: 'n' + id } });
const cus = (id, lock, at) => ({ savedAt: at || ('c-' + id), reason: 'r', customerId: id, lockUpdatedAt: lock, payload: { client_name: 'n' + id } });
const L = '2026-12-08T04:00:00.123456+00:00';

// ① 서버가 더 새로움 → 보관함으로 이동(지우지 않음)
let t = make({ 'estimates:E1': '2026-12-08T09:00:00+00:00', 'customers:5': '2026-12-08T09:00:00+00:00' });
t.store.dah_failed_saves = JSON.stringify([est('E1', L)]);
t.store.dah_failed_customer_saves = JSON.stringify([cus(5, L)]);
let r = recon(t);
ok(r.archived === 2 && JSON.parse(t.store.dah_failed_saves).length === 0 && JSON.parse(t.store.dah_failed_customer_saves).length === 0, '①서버가 더 새로우면 견적·고객 백업이 원래 목록에서 빠짐: ' + JSON.stringify(r));
const a1 = JSON.parse(t.store.dah_failed_saves_archive || '[]'), a2 = JSON.parse(t.store.dah_failed_customer_saves_archive || '[]');
ok(a1.length === 1 && a1[0].payload.customer_name === 'nE1' && a1[0].archivedAt && a1[0].serverUpdatedAt, '①견적 백업은 지워지지 않고 보관함에 내용 그대로 있음');
ok(a2.length === 1 && a2[0].payload.client_name === 'n5', '①고객 백업도 보관함에 내용 그대로 있음');
ok(t.calls.every(c => c.m === 'GET'), '①서버에는 읽기(GET)만 보냄(저장·삭제 요청 0건)');
// ② 같음 → 그대로
t = make({ 'estimates:E2': L }); t.store.dah_failed_saves = JSON.stringify([est('E2', L)]);
r = recon(t);
ok(r.pending === 1 && JSON.parse(t.store.dah_failed_saves).length === 1 && !t.store.dah_failed_saves_archive, '②서버 버전이 같으면(아직 반영 안 된 백업) 그대로 둠');
// ③ 서버 조회 실패 / 행 없음 → 그대로
t = make({ 'estimates:E3': 'ERR' }); t.store.dah_failed_saves = JSON.stringify([est('E3', L), est('E4', L)]);
r = recon(t);
ok(r.unknown === 2 && JSON.parse(t.store.dah_failed_saves).length === 2, '③조회 실패·행 없음은 판정불가로 둠(옮기지도 지우지도 않음)');
// ④ 버전 표시 없음 / 새 고객 → 요청도 안 보내고 그대로
t = make({}); t.store.dah_failed_saves = JSON.stringify([est('E5', '')]); t.store.dah_failed_customer_saves = JSON.stringify([cus(undefined, '')]);
r = recon(t);
ok(r.unknown === 2 && t.calls.length === 0 && JSON.parse(t.store.dah_failed_saves).length === 1 && JSON.parse(t.store.dah_failed_customer_saves).length === 1, '④버전 표시 없는 기록·새 고객은 요청 없이 그대로 둠');
// ⑤ 소수점 아래 미세 차이(밀리초 동일) → 안전하게 그대로
t = make({ 'estimates:E6': '2026-12-08T04:00:00.123999+00:00' }); t.store.dah_failed_saves = JSON.stringify([est('E6', L)]);
r = recon(t);
ok(r.archived === 0 && JSON.parse(t.store.dah_failed_saves).length === 1, '⑤밀리초 이하 미세 차이는 옮기지 않음(안전한 쪽)');
// ⑥ 날짜를 못 읽음 → 그대로
t = make({ 'estimates:E7': 'abc' }); t.store.dah_failed_saves = JSON.stringify([est('E7', L)]);
r = recon(t);
ok(r.unknown === 1 && JSON.parse(t.store.dah_failed_saves).length === 1, '⑥날짜를 해석할 수 없으면 판정불가로 둠');
// ⑦ 보관함 쓰기 실패 → 원본 유지
t = make({ 'estimates:E8': '2026-12-08T09:00:00+00:00' }, { archiveFails: true }); t.store.dah_failed_saves = JSON.stringify([est('E8', L)]);
r = recon(t);
ok(r.archived === 0 && JSON.parse(t.store.dah_failed_saves).length === 1, '⑦보관함 저장이 실패하면 원래 백업을 지우지 않음');
// ⑧ 섞여 있어도 건별로 정확히 판정
t = make({ 'estimates:A': '2026-12-08T09:00:00+00:00', 'estimates:B': L }); t.store.dah_failed_saves = JSON.stringify([est('A', L), est('B', L)]);
r = recon(t); const left = JSON.parse(t.store.dah_failed_saves);
ok(r.archived === 1 && left.length === 1 && left[0].editingEstDbId === 'B', '⑧낡은 건만 옮기고 아직 유효한 건은 남김');
// ⑨ 동시 실행 방지
t = make({}); t.store.dah_failed_saves = JSON.stringify([]);
let first; t.ctx.sbXHR = () => {}; t.store.dah_failed_saves = JSON.stringify([est('Z', L)]);
t.ctx.reconcileFailedSaves(() => {}); let second = 'x'; t.ctx.reconcileFailedSaves(v => { second = v; });
ok(second === null, '⑨이미 대조 중이면 두 번째 호출은 아무것도 하지 않음');
// 연결(관찰형)
const src = f => fs.readFileSync(path.resolve(__dirname, '..', f), 'utf8');
ok(/reconcileFailedSaves\(function/.test(src('dash-render.js')), '[관찰형] 홈 화면이 열릴 때 대조 함수를 부름(dash-render.js)');
ok(/removeItem\('dah_failed_customer_saves_archive'\)/.test(src('dash-auth.js')), '[관찰형] 로그아웃 때 고객 백업 보관함도 지움(dash-auth.js)');
console.log(fail ? '\n❌ 실패 ' + fail : '\n✅ 전부 통과'); process.exit(fail ? 1 : 0);
