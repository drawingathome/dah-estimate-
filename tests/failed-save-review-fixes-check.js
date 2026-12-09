// tests/failed-save-review-fixes-check.js
// 2026-12-09 N-279: N-275 1~5단계 독립 검수(전문업체)에서 나온 문제 7건의 수정 확인.
// ①같은 savedAt 기록이 여럿이어도 보관 때 하나도 잃지 않음, 이미 보관된 건 또 쌓지 않음 ②보관함 상한에 닿으면 보관하지 않고 원본 유지 ③저장값이 깨져 있어도(배열 아님·null 칸) 대조가 멈추지 않음
// ④서버 응답이 안 와도(15초 타이머)·요청 함수가 예외를 던져도 대조가 끝남 ⑤60초 안 재조회 안 함 ⑥모달의 이름·사유·비교표는 HTML 이스케이프, 고객 비교는 번호(id)로 조회 ⑦보관·노랑 안내 문구가 '서버에 없을 수 있음'을 알림.
// 한계: 가짜 서버·vm 시험(운영 화면 확인 아님). 옛 코드에서는 여러 건이 실패해야 함(역검증).
const fs = require('fs'); const vm = require('vm'); const path = require('path');
let fail = 0; const ok = (c, m) => { console.log((c ? '✅ ' : '❌ ') + m); if (!c) fail++; };
function make(store, opt) {
  opt = opt || {};
  const els = []; const reqs = []; const timers = [];
  const mk = () => { const e = { style: {}, children: [], appendChild(c) { this.children.push(c); }, remove() {}, set innerHTML(v) { this._h = v; }, get innerHTML() { return this._h; }, set textContent(v) { this._t = v; }, get textContent() { return this._t; } }; els.push(e); return e; };
  const home = { insertBefore(n) { this.first = n; } };
  const ctx = {
    localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } },
    document: { getElementById: id => (id === 'home' ? home : null), createElement: mk, body: { appendChild() {} } },
    sbXHR: (m, p, d, cb) => { reqs.push(p); if (opt.throwXHR) throw new Error('boom'); if (opt.never) return; const r = opt.rows ? opt.rows(p) : []; cb(null, r); },
    confirm: () => true, alert() {}, showToast() {}, console, JSON, Object, String, Date, Array, isNaN, Math,
    setTimeout: opt.fakeTimers ? ((fn, ms) => { timers.push(fn); return timers.length; }) : undefined, clearTimeout: () => {}
  };
  if (!opt.fakeTimers) { delete ctx.setTimeout; delete ctx.clearTimeout; }
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.resolve(__dirname, '..', 'dash-failed-saves.js'), 'utf8'), ctx);
  return { ctx, els, reqs, timers, home };
}
const L = '2026-12-08T04:00:00+00:00', NEW = '2026-12-09T00:00:00+00:00';
const est = (id, at, extra) => Object.assign({ savedAt: at || ('t-' + id), reason: '동시저장충돌', editingEstDbId: id, lockUpdatedAt: L, payload: { customer_name: 'n' + id } }, extra || {});
const newer = () => [{ id: 'x', updated_at: NEW }];
const recon = t => { let r; t.ctx.reconcileFailedSaves(x => { r = x; }); return r; };
// ① 같은 savedAt 두 건 → 둘 다 보관, 원본에서도 둘 다 빠짐
let st = { dah_failed_saves: JSON.stringify([est('A', 'same'), est('B', 'same', { payload: { customer_name: 'nB' } })]) };
let t = make(st, { rows: newer }); recon(t);
ok(JSON.parse(st.dah_failed_saves_archive || '[]').length === 2 && JSON.parse(st.dah_failed_saves).length === 0, '①savedAt이 같은 두 건을 보관할 때 하나도 잃지 않음');
// ① 이미 보관된 같은 기록은 또 쌓지 않음(원본 제거 실패 상황 흉내: 보관함에 이미 같은 기록이 있음)
const e1 = est('D', 'dup'); st = { dah_failed_saves: JSON.stringify([e1]), dah_failed_saves_archive: JSON.stringify([Object.assign({}, e1, { archivedAt: 'x', archiveReason: 'y', serverUpdatedAt: 'z' })]) };
t = make(st, { rows: newer }); recon(t);
ok(JSON.parse(st.dah_failed_saves_archive).length === 1, '①이미 보관함에 있는 같은 기록은 중복으로 쌓지 않음');
// ② 보관함 상한
const full = []; for (let i = 0; i < 100; i++) full.push({ savedAt: 'o' + i, payload: {} });
st = { dah_failed_saves: JSON.stringify([est('E', 'cap')]), dah_failed_saves_archive: JSON.stringify(full) };
t = make(st, { rows: newer }); const rc = recon(t);
ok(JSON.parse(st.dah_failed_saves).length === 1 && JSON.parse(st.dah_failed_saves_archive).length === 100 && rc.archived === 0, '②보관함이 가득 차면 보관하지 않고 원본을 그대로 둠(오래된 것을 지우지 않음)');
// ③ 깨진 저장값
st = { dah_failed_saves: 'null', dah_failed_customer_saves: JSON.stringify([null, { savedAt: 'k', customerId: 3, lockUpdatedAt: L, payload: {} }, 5]) };
t = make(st, { rows: newer }); let threw = false, r3; try { r3 = recon(t); } catch (e) { threw = true; }
ok(!threw && r3 && t.ctx._failedSaveReconcileRunning === false, '③저장값이 null/배열 아님/null 칸이어도 대조가 끝나고 실행 중 표시가 풀림');
ok(t.ctx.getFailedSaveEntries().length === 0 || t.ctx.getFailedSaveEntries().every(e => e && e.type), '③목록 만들기가 깨진 칸에서 멈추지 않음');
// ④ 응답이 안 옴 → 15초 타이머로 넘어감 / 요청 함수가 예외
st = { dah_failed_saves: JSON.stringify([est('F', 'f1'), est('G', 'g1')]) };
t = make(st, { never: true, fakeTimers: true }); let done4 = null; t.ctx.reconcileFailedSaves(x => { done4 = x; });
t.timers.shift()(); t.timers.shift()();
ok(done4 && done4.unknown === 2 && t.ctx._failedSaveReconcileRunning === false, '④서버 응답이 안 와도 타이머가 지나면 판정불가로 넘어가 대조가 끝남');
st = { dah_failed_saves: JSON.stringify([est('H', 'h1')]) };
t = make(st, { throwXHR: true }); const r4 = recon(t);
ok(r4 && r4.unknown === 1 && t.ctx._failedSaveReconcileRunning === false, '④요청 함수가 예외를 던져도 대조가 끝나고 판정불가로 둠');
// ⑤ 60초 안 재조회 금지
st = { dah_failed_saves: JSON.stringify([est('I', 'i1')]) };
t = make(st, { rows: () => [{ id: 'x', updated_at: L }] }); recon(t); const n1 = t.reqs.length; const second = recon(t);
ok(second === null && t.reqs.length === n1, '⑤60초 안에 다시 부르면 서버를 또 조회하지 않음');
// ⑥ 모달 이스케이프 + 고객 비교는 id로
const evil = '<img src=x onerror=alert(1)>';
st = { dah_failed_customer_saves: JSON.stringify([{ savedAt: '2026-12-08T05:00:00Z', reason: evil, customerId: 5, lockUpdatedAt: L, payload: { client_name: evil, phone: '010', memo: evil } }]) };
t = make(st, { rows: p => [{ id: 5, client_name: evil, phone: '010', memo: '<script>1</script>' }] });
t.ctx.openFailedSavesModal();
const raw = t.els.some(e => typeof e._h === 'string' && /<img|<script/i.test(e._h));
ok(!raw && t.els.some(e => typeof e._h === 'string' && e._h.indexOf('&lt;img') >= 0), '⑥모달의 이름·사유는 글자로만 표시(HTML이 실행되지 않음)');
const cmp = t.els.find(e => e.textContent && /비교하기/.test(e.textContent)); t.els.forEach(e => { e.style.display = 'none'; }); cmp.onclick();
const diff = t.els.filter(e => typeof e._h === 'string' && /백업된 값/.test(e._h));
ok(diff.length === 1 && !/<script|<img/i.test(diff[0]._h) && /&lt;script&gt;/.test(diff[0]._h), '⑥비교표의 항목명·백업값·서버값도 글자로만 표시');
ok(t.reqs.some(p => /^customers\?id=eq\.5&/.test(p)) && !t.reqs.some(p => /phone=eq/.test(p)), '⑥고객 비교는 전화번호가 아니라 고객 번호(id)로 조회');
// ⑦ 문구
st = { dah_failed_saves: JSON.stringify([est('J', 'j1')]) }; t = make(st, { rows: newer }); recon(t);
const ar = JSON.parse(st.dah_failed_saves_archive)[0];
ok(/서버에 없을 수도/.test(ar.archiveReason) && !/이미 저장됨/.test(ar.archiveReason), '⑦보관 사유가 "서버에 없을 수도 있음"을 알림(이미 저장됐다고 단정하지 않음)');
t.ctx.renderFailedSavesBanner(); ok(t.home.first && /내용이 서버에 없을 수 있어요/.test(t.home.first.innerHTML), '⑦보관함 안내 줄이 내용이 서버에 없을 수 있다고 알림');
st = { dah_failed_saves: JSON.stringify([est('K', '')]) }; t = make(st, {}); t.ctx.renderFailedSavesBanner();
ok(/직접 확인해 주세요/.test(t.home.first.innerHTML) && !/위험 신호 아님/.test(t.home.first.innerHTML), '⑦노랑 안내가 "위험 신호 아님"이라 안심시키지 않고 직접 확인을 요청');
console.log(fail ? '\n❌ 실패 ' + fail : '\n✅ 전부 통과'); process.exit(fail ? 1 : 0);
