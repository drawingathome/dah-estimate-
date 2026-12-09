// tests/failed-save-archive-view-check.js
// 2026-12-09 N-275 4단계: 보관함(낡은 것으로 판정돼 옮겨진 저장 실패 백업)을 볼 수 있게 함 — 읽기 전용, 지우기 단추 없음.
// ①보관함 목록이 고객·견적 보관본을 최신순으로 이어 줌 ②이름에 들어 있는 HTML 글자를 무해하게 바꿔 보여 줌 ③확인할 것이 0건이고 보관본만 있으면 회색 안내 줄(경고 배너 아님) ④확인할 것이 있으면 기존 빨간 배너 ⑤보관본도 없으면 아무것도 안 그림.
// 한계: 가짜 화면 객체(vm) 시험이며 실제 브라우저 화면 확인이 아님. 옛 코드에서는 함수가 없어 실패해야 함(역검증).
const fs = require('fs'); const vm = require('vm'); const path = require('path');
let fail = 0; const ok = (c, m) => { console.log((c ? '✅ ' : '❌ ') + m); if (!c) fail++; };
function make(store) {
  const els = {}; const home = { id: 'home', children: [], insertBefore(n) { this.children.unshift(n); }, };
  const mk = () => ({ style: {}, appendChild() {}, remove() { }, set innerHTML(v) { this._h = v; }, get innerHTML() { return this._h; } });
  const ctx = {
    localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } },
    document: { getElementById: id => (id === 'home' ? home : null), createElement: mk, body: { appendChild() {} } },
    sbXHR() {}, confirm: () => true, alert() {}, showToast() {}, console, JSON, Object, String, Date, Array
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.resolve(__dirname, '..', 'dash-failed-saves.js'), 'utf8'), ctx);
  return { ctx, home };
}
const arch = (n, at) => ({ savedAt: 's' + n, archivedAt: at, archiveReason: '서버가 백업 이후 이미 저장됨(서버가 더 새로움)', payload: {} });
let st = {
  dah_failed_customer_saves_archive: JSON.stringify([{ ...arch(1, '2026-12-09T05:00:00Z'), customerId: 359, payload: { client_name: '<img src=x onerror=alert(1)>' } }]),
  dah_failed_saves_archive: JSON.stringify([{ ...arch(2, '2026-12-09T06:00:00Z'), editingEstDbId: 'E1', payload: { customer_name: '김혜임' } }])
};
let t = make(st);
const list = t.ctx.getArchivedFailedSaveEntries();
ok(list.length === 2 && list[0].type === 'estimate' && list[1].type === 'customer', '①고객·견적 보관본을 합쳐 최신 보관순으로 나열');
const html = t.ctx.buildFailedSaveArchiveHtml(list);
ok(html.indexOf('<img') < 0 && html.indexOf('&lt;img') >= 0, '②이름에 든 HTML 글자는 그대로 실행되지 않고 글자로만 보임');
ok(!/지우기|삭제|onclick/.test(html), '②보관함 화면에는 지우기 단추가 없음(읽기 전용)');
ok(/보관함|보관된 시각/.test(html) && html.indexOf('김혜임') >= 0, '②견적 보관본 이름이 보임');
// ③ 확인할 것 0건 + 보관본 있음 → 회색 줄
t.ctx.renderFailedSavesBanner();
ok(t.home.children.length === 1 && /보관 중/.test(t.home.children[0].innerHTML) && !/⚠️/.test(t.home.children[0].innerHTML), '③확인할 것이 없고 보관본만 있으면 회색 안내 줄만 나오고 경고(⚠️)는 없음');
// ④ 확인할 것 있음 → 빨간 배너
st.dah_failed_saves = JSON.stringify([{ savedAt: 'x', reason: 'r', editingEstDbId: 'E9', lockUpdatedAt: 'L', payload: {} }]);
t = make(st); t.ctx.renderFailedSavesBanner();
ok(t.home.children.length === 1 && /🟡 서버와 비교하지 못한 저장 실패 기록이 1건/.test(t.home.children[0].innerHTML), '④확인할 기록이 있으면 배너가 나옴(아직 서버와 비교 전이라 노랑 — 5단계 규칙)');
// ⑤ 아무것도 없음 → 안 그림
t = make({}); t.ctx.renderFailedSavesBanner();
ok(t.home.children.length === 0, '⑤기록도 보관본도 없으면 아무것도 그리지 않음');
// ⑥ 깨진 보관함 값 → 오류 없이 빈 목록
t = make({ dah_failed_saves_archive: '{깨진' });
ok(t.ctx.getArchivedFailedSaveEntries().length === 0, '⑥보관함 값이 깨져 있어도 오류 없이 빈 목록');
console.log(fail ? '\n❌ 실패 ' + fail : '\n✅ 전부 통과'); process.exit(fail ? 1 : 0);
