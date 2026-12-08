// N-271: 퇴사 인수인계로 마스터에게 넘어간 고객에 "원 오지은" 꼬리표가 붙는지(기록 표 staff_reassign_log 기준)
const fs = require('fs'), path = require('path'), vm = require('vm');
const dir = path.resolve(__dirname, '..');
const log = []; let fail = 0;
function ok(l, c, d) { log.push((c ? '✅' : '❌') + ' ' + l + (d !== undefined ? ' — ' + d : '')); if (!c) fail++; }
const src = fs.readFileSync(path.join(dir, 'dash-utils.js'), 'utf8');
const ctx = { console, escHtml: s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])), window: {}, localStorage: { getItem: () => null, setItem() {} }, document: {} };
vm.createContext(ctx);
try { vm.runInContext(src, ctx); } catch (e) { /* 다른 전역이 없어 끝까지 못 돌아도 함수 선언은 올라감 */ }
ok('1 helper 함수가 있다(옛 코드엔 없음)', typeof ctx.renderOrigStaffTag === 'function' && typeof ctx.setOrigStaffMapFromRows === 'function');
if (typeof ctx.renderOrigStaffTag === 'function') {
  ctx.setOrigStaffMapFromRows([
    { row_id: 5, from_staff: '오지은 실장', moved_at: '2026-12-06T13:57:30Z' },
    { row_id: 6, from_staff: '오지은 실장', moved_at: '2026-12-06T13:57:30Z' },
    { row_id: 6, from_staff: '마스터', moved_at: '2026-12-07T01:00:00Z' }]);
  ok('2 마스터가 된 옛 오지은 고객 → "원 오지은"', /원 오지은/.test(ctx.renderOrigStaffTag({ id: 5, staffName: '마스터' })));
  ok('3 처음부터 마스터 고객(기록 없음) → 꼬리표 없음', ctx.renderOrigStaffTag({ id: 99, staffName: '마스터' }) === '');
  ok('4 지금도 오지은 담당이면 꼬리표 없음', ctx.renderOrigStaffTag({ id: 5, staffName: '오지은 실장' }) === '');
  ok('5 여러 번 옮겨져도 맨 처음 담당(오지은) 기준', /원 오지은/.test(ctx.renderOrigStaffTag({ id: 6, staffName: '마스터' })));
  ctx.setOrigStaffMapFromRows([]);
  ok('6 기록이 비면(실장 로그인) 꼬리표 없음', ctx.renderOrigStaffTag({ id: 5, staffName: '마스터' }) === '');
}
['dash-kanban.js', 'dash-customer-detail.js', 'dash-calendar.js'].forEach(f => ok('7 ' + f + ' 에 꼬리표 연결', /renderOrigStaffTag/.test(fs.readFileSync(path.join(dir, f), 'utf8'))));
const api = fs.readFileSync(path.join(dir, 'dash-api-data.js'), 'utf8');
ok('8 고객 로드 뒤 staff_reassign_log(마스터만) 조회', /staff_reassign_log\?select=row_id,from_staff,moved_at&tbl=eq\.customers/.test(api) && /currentUser\.role !== 'staff'/.test(api));
console.log(log.join('\n')); console.log(fail ? '\n실패 ' + fail + '건' : '\n전부 통과'); process.exit(fail ? 1 : 0);
