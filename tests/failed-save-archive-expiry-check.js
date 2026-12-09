// tests/failed-save-archive-expiry-check.js
// 2026-12-09 N-275 6단계: 보관함 정리. 지우는 조건은 ①보관 30일 이상 ②서버 행을 지금 읽는 데 성공 ③백업 내용 전부가 서버 지금 값과 같음 — 전부 충족할 때만.
// 하나라도 아니면(30일 안 됨·시각 이상·조회 실패·행 없음·내용이 다름·빈 백업) 지우지 않음. 서버에는 읽기(GET)만 보냄.
// 한계: 가짜 서버·vm 시험(운영 화면 확인 아님). 옛 코드에서는 함수가 없어 실패해야 함(역검증).
const fs = require('fs'); const vm = require('vm'); const path = require('path');
let fail = 0; const ok = (c, m) => { console.log((c ? '✅ ' : '❌ ') + m); if (!c) fail++; };
function make(store, rowsFn, opt) {
  opt = opt || {}; const reqs = []; const timers = [];
  const ctx = {
    localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } },
    document: { getElementById: () => null, createElement: () => ({ style: {}, appendChild() {}, remove() {} }), body: { appendChild() {} } },
    sbXHR: (m, p, d, cb) => { reqs.push({ m, p }); if (opt.never) return; const r = rowsFn(p); if (r === 'ERR') cb({ status: 500 }, null); else cb(null, r); },
    confirm: () => true, alert() {}, showToast() {}, console, JSON, Object, String, Date, Array, isNaN, Math,
    setTimeout: opt.fakeTimers ? ((fn) => { timers.push(fn); return timers.length; }) : undefined, clearTimeout: () => {}
  };
  if (!opt.fakeTimers) { delete ctx.setTimeout; delete ctx.clearTimeout; }
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.resolve(__dirname, '..', 'dash-failed-saves.js'), 'utf8'), ctx);
  return { ctx, reqs, timers };
}
const day = 24 * 3600 * 1000, now = Date.now();
const iso = ms => new Date(ms).toISOString();
const est = (id, ageDays, payload, extra) => Object.assign({ savedAt: 's-' + id, reason: 'r', editingEstDbId: id, lockUpdatedAt: 'L', payload, archivedAt: iso(now - ageDays * day), archiveReason: 'x', serverUpdatedAt: 'y' }, extra || {});
const run = t => { let r; t.ctx.expireArchivedFailedSaves(x => { r = x; }); return r; };
const left = st => JSON.parse(st.dah_failed_saves_archive || '[]').map(e => e.editingEstDbId);
const row = { id: 'A', customer_name: '김', total: 100, line_items: [{ n: 1, a: 'x' }] };
// ① 30일 지남 + 내용이 서버에 전부 있음 → 삭제(키 순서가 달라도 같은 내용으로 봄)
let st = { dah_failed_saves_archive: JSON.stringify([est('A', 31, { total: '100', line_items: [{ a: 'x', n: 1 }], customer_name: '김' })]) };
let t = make(st, () => [row]); let r = run(t);
ok(r.deleted === 1 && left(st).length === 0, '①30일이 지났고 내용이 서버에 그대로 있으면 보관함에서 정리');
ok(t.reqs.every(q => q.m === 'GET') && /^estimates\?id=eq\.A&select=id,total,line_items,customer_name$/.test(t.reqs[0].p), '①서버에는 읽기(GET)만, 견적서는 번호로 조회하고 필요한 열만 읽음');
// ② 30일 안 됨 → 조회도 안 함
st = { dah_failed_saves_archive: JSON.stringify([est('B', 29, { total: 100 })]) }; t = make(st, () => [row]); r = run(t);
ok(left(st).length === 1 && t.reqs.length === 0, '②30일이 안 지났으면 서버 조회도 하지 않고 그대로 둠');
// ③ 서버 내용이 다름(서버가 새로 바뀜) → 보관
st = { dah_failed_saves_archive: JSON.stringify([est('C', 90, { total: 50 })]) }; t = make(st, () => [row]); r = run(t);
ok(left(st).length === 1 && r.kept === 1, '③백업 내용이 서버 지금 값과 다르면 90일이 지나도 지우지 않음');
// ④ 일부만 같음 / line_items 다름 → 보관
st = { dah_failed_saves_archive: JSON.stringify([est('D', 90, { total: 100, line_items: [{ n: 2 }] })]) }; t = make(st, () => [row]); run(t);
ok(left(st).length === 1, '④품목(line_items)이 다르면 지우지 않음');
// ⑤ 조회 실패·행 없음 → 보관
st = { dah_failed_saves_archive: JSON.stringify([est('E', 90, { total: 100 }), est('F', 90, { total: 100 })]) }; t = make(st, p => (/id=eq\.E/.test(p) ? 'ERR' : [])); r = run(t);
ok(left(st).length === 2 && r.kept === 2, '⑤서버 조회 실패·행 없음이면 지우지 않음');
// ⑥ 빈 백업 → 보관
st = { dah_failed_saves_archive: JSON.stringify([est('G', 90, {})]) }; t = make(st, () => [row]); run(t);
ok(left(st).length === 1, '⑥내용이 비어 있는 백업은 같은지 알 수 없으므로 지우지 않음');
// ⑦ 보관 시각이 미래·이상 → 건드리지 않음
st = { dah_failed_saves_archive: JSON.stringify([est('H', -5, { total: 100 }), est('I', 4000, { total: 100 }), est('J', 90, { total: 100 }, { archivedAt: '엉터리' })]) }; t = make(st, () => [row]); run(t);
ok(left(st).length === 3 && t.reqs.length === 0, '⑦보관 시각이 미래·10년 초과·읽을 수 없으면 건드리지 않고 조회도 안 함');
// ⑧ 고객도 번호로, 한 건만 지움(다른 건 유지)
const cust = { id: 5, client_name: '박', price: 10 };
st = { dah_failed_customer_saves_archive: JSON.stringify([{ savedAt: 'c1', customerId: 5, archivedAt: iso(now - 40 * day), payload: { client_name: '박', price: '10' } }, { savedAt: 'c2', customerId: 5, archivedAt: iso(now - 40 * day), payload: { client_name: '박', price: '99' } }]) };
t = make(st, () => [cust]); r = run(t);
const cl = JSON.parse(st.dah_failed_customer_saves_archive);
ok(r.deleted === 1 && cl.length === 1 && cl[0].savedAt === 'c2' && /^customers\?id=eq\.5&/.test(t.reqs[0].p), '⑧고객 보관본도 번호(id)로 조회하고, 같은 건만 지우고 다른 건은 유지');
// ⑨ 한 번 열 때 한 번만 / 응답이 안 와도 끝남 / 깨진 값에서 멈추지 않음
t = make({ dah_failed_saves_archive: JSON.stringify([est('K', 90, { total: 100 })]) }, () => [row], { never: true, fakeTimers: true }); let d9 = null; t.ctx.expireArchivedFailedSaves(x => { d9 = x; }); t.timers.shift()();
ok(d9 && d9.kept === 1 && d9.deleted === 0, '⑨서버 응답이 안 와도 15초 뒤 보관한 채로 끝남');
ok(run(t) === null, '⑨한 번 열 때 두 번째 호출은 아무것도 하지 않음');
t = make({ dah_failed_saves_archive: '{깨짐', dah_failed_customer_saves_archive: JSON.stringify([null, 3]) }, () => [row]); let thr = false, r9; try { r9 = run(t); } catch (e) { thr = true; }
ok(!thr && r9 && r9.deleted === 0, '⑨보관함 값이 깨져 있어도 오류 없이 끝남');

// ⑪ [6단계 검수 반영] 보관 시각·저장 시각이 같아도 '검증한 바로 그 한 건'만 지움
const same = iso(now - 40 * day);
st = { dah_failed_saves_archive: JSON.stringify([
  { savedAt: 'z', editingEstDbId: 'A', archivedAt: same, payload: { total: 100 } },
  { savedAt: 'z', editingEstDbId: 'A', archivedAt: same, payload: { total: 999, memo: '중요' } }]) };
t = make(st, () => [row]); r = run(t);
const rest = JSON.parse(st.dah_failed_saves_archive);
ok(r.deleted === 1 && rest.length === 1 && rest[0].payload.memo === '중요', '⑪보관·저장 시각이 같은 두 건 중 서버와 같은 건만 지우고 다른 건(내용이 다름)은 남김');
st = { dah_failed_saves_archive: JSON.stringify([
  { savedAt: 'z', editingEstDbId: 'A', archivedAt: same, payload: { total: 100 } },
  { savedAt: 'z', editingEstDbId: 'A', archivedAt: same, payload: { total: 100 } }]) };
t = make(st, () => [row]); r = run(t);
ok(JSON.parse(st.dah_failed_saves_archive).length === 2 && r.deleted === 0, '⑪완전히 똑같은 두 건이라 한 건만 겨냥할 수 없으면 아무것도 지우지 않음');
// ⑫ 앞쪽 건이 계속 '다름'이어도 뒤의 건이 굶지 않음 + 24시간 안에 본 건은 건너뜀
const many = []; for (let i = 0; i < 25; i++) many.push({ savedAt: 'm' + i, editingEstDbId: 'A', archivedAt: iso(now - 50 * day), payload: { total: i < 20 ? 1 : 100 } });
st = { dah_failed_saves_archive: JSON.stringify(many) };
t = make(st, () => [row]); r = run(t);
ok(r.deleted === 0 && t.reqs.length === 20, '⑫한 번에 최대 20건만 조회(앞 20건은 서버와 달라 남음)');
t = make(st, () => [row]); r = run(t);
ok(r.deleted === 5 && t.reqs.length === 5, '⑫다음 번에는 24시간 안에 본 20건을 건너뛰고 나머지 5건을 확인해 정리함(굶지 않음)');
ok(JSON.parse(st.dah_failed_saves_archive).length === 20 && JSON.parse(st.dah_failed_saves_archive).every(e => e.expiryCheckedAt), '⑫남은 20건에는 확인한 시각이 적히고 내용은 그대로');
// ⑬ 안내 문구가 자동 정리를 사실대로 알림
ok(/30일이 넘고 내용이 이미 서버에 그대로 있는 것만 자동으로 정리/.test(t.ctx.buildFailedSaveArchiveHtml([{ type: 'estimate', label: 'x', archivedAt: '', archiveReason: '', payload: {} }])), '⑬보관함 안내문이 "지워지지 않아요"가 아니라 자동 정리 조건을 사실대로 알림');
// ⑩ 연결(관찰형)
ok(/expireArchivedFailedSaves\(function/.test(fs.readFileSync(path.resolve(__dirname, '..', 'dash-render.js'), 'utf8')), '[관찰형] 홈 화면을 열 때 보관함 정리를 부름(dash-render.js)');
console.log(fail ? '\n❌ 실패 ' + fail : '\n✅ 전부 통과'); process.exit(fail ? 1 : 0);
