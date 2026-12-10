// tests/logout-backup-warning-check.js
// 2026-12-10 N-278 B안: 로그아웃 전에 확인되지 않은 저장 실패 기록이 있으면 먼저 알려 주는 확인창.
// 한계: vm 가짜 화면 시험 + 호출처 글자 확인(관찰형). 실제 브라우저·화면 눈 확인 아님. 옛 코드에서는 dahConfirmLogout이 없어 실패해야 함(역검증).
const fs = require('fs'); const vm = require('vm'); const path = require('path');
let fail = 0; const ok = (c, m) => { console.log((c ? '✅ ' : '❌ ') + m); if (!c) fail++; };
const R = f => fs.readFileSync(path.resolve(__dirname, '..', f), 'utf8');
function make(store, answer) {
  const asked = [];
  const ctx = { localStorage: { getItem: k => (k in store ? store[k] : null), setItem() {}, removeItem() {} }, document: { getElementById: () => null }, confirm: m => { asked.push(m); return answer; }, console, JSON, Object, String, Date, Array, isNaN };
  vm.createContext(ctx); vm.runInContext(R('dash-failed-saves.js'), ctx); return { ctx, asked };
}
const cust = { savedAt: 'c1', reason: 'r', customerId: 5, payload: { client_name: 'A' } };
const est = { savedAt: 'e1', reason: 'r', editingEstDbId: 'x1', payload: { customer_name: 'B' } };
// ① 기록 없음 → 예전과 같은 확인창
let t = make({}, true); let r = typeof t.ctx.dahConfirmLogout === 'function' && t.ctx.dahConfirmLogout();
ok(r === true && t.asked.length === 1 && t.asked[0] === '로그아웃 하시겠습니까?', '①기록이 없으면 예전과 똑같은 확인창');
// ② 고객 기록 → 지워진다는 경고
t = make({ dah_failed_customer_saves: JSON.stringify([cust]) }, true); t.ctx.dahConfirmLogout();
ok(/1건 있어요/.test(t.asked[0]) && /고객 기록 1건은 로그아웃하면 이 기기에서 지워지고/.test(t.asked[0]) && !/견적서 기록/.test(t.asked[0]), '②고객 기록만 있으면 지워진다는 경고만');
// ③ 견적서 기록 → 남는다는 안내
t = make({ dah_failed_saves: JSON.stringify([est]) }, true); t.ctx.dahConfirmLogout();
ok(/견적서 기록 1건은 이 기기에 남아요/.test(t.asked[0]) && !/지워지고/.test(t.asked[0]), '③견적서 기록만 있으면 남는다는 안내만');
// ④ 둘 다 → 합계와 두 줄
t = make({ dah_failed_customer_saves: JSON.stringify([cust]), dah_failed_saves: JSON.stringify([est]) }, true); t.ctx.dahConfirmLogout();
ok(/2건 있어요/.test(t.asked[0]) && /고객 기록 1건/.test(t.asked[0]) && /견적서 기록 1건/.test(t.asked[0]), '④둘 다 있으면 합계 2건과 두 줄');
// ⑤ 취소하면 false (로그아웃 안 함)
t = make({ dah_failed_saves: JSON.stringify([est]) }, false);
ok(t.ctx.dahConfirmLogout() === false, '⑤취소를 누르면 false(로그아웃하지 않음)');
// ⑥ 깨진 저장값(배열 아님)이어도 멈추지 않고 예전 확인창
t = make({ dah_failed_saves: '{"a":1}', dah_failed_customer_saves: 'null' }, true);
ok(t.ctx.dahConfirmLogout() === true && t.asked[0] === '로그아웃 하시겠습니까?', '⑥깨진 저장값이어도 멈추지 않음');
// ⑦ 보관함(서버가 더 새로워 보관)만 있는 경우는 경고하지 않음
t = make({ dah_failed_saves_archive: JSON.stringify([est]) }, true); t.ctx.dahConfirmLogout();
ok(t.asked[0] === '로그아웃 하시겠습니까?', '⑦보관함 기록만 있으면 예전 확인창');
// ⑧ [관찰형] 로그아웃 단추 3곳이 모두 새 확인창을 부름
const sets = R('dash-settings.js'), html = R('dah-dashboard.html');
ok((sets.match(/dahConfirmLogout\(\)/g) || []).length === 2 && !/if \(confirm\('로그아웃 하시겠습니까\?'\)\) logout\(\)/.test(sets), '⑧[관찰형] 설정 화면 로그아웃 단추 2곳이 새 확인창을 부름');
ok(/dahConfirmLogout\(\)/.test(html) && !/if\(confirm\('로그아웃 하시겠습니까\?'\)\) logout\(\)/.test(html), '⑨[관찰형] 상단 로그아웃 단추도 새 확인창을 부름');
console.log(fail ? '\n❌ 실패 ' + fail : '\n✅ 전부 통과'); process.exit(fail ? 1 : 0);
