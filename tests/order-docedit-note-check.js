// N-261 3단계: 발주 현황에 '발주서 직접 고친 칸' 한 줄이 나오는지 (순수 함수 시험)
const fs = require('fs'), vm = require('vm'), assert = require('assert');
const src = fs.readFileSync(require('path').join(__dirname, '..', 'dash-customer-order.js'), 'utf8');
const ctx = {}; vm.createContext(ctx); vm.runInContext(src, ctx);
const f = ctx.dahOrderDocEditNote;
assert.strictEqual(typeof f, 'function', 'dahOrderDocEditNote 함수가 있어야 함');
assert.strictEqual(f({}), null);
assert.strictEqual(f(null), null);
assert.strictEqual(f({ orderSnap: { docEdits: { items: [] } } }), null);
const s = f({ orderSnap: { docEdits: { at: '2026-12-07T06:57', by: '마스터', items: [{ i: 1 }, { i: 7 }, { i: 18 }] } } });
assert.ok(/3개/.test(s) && /마스터/.test(s) && /2026-12-07 06:57/.test(s), s);
assert.ok(src.indexOf('dahOrderDocEditNote(orderStatus)') > 0, '발주 현황 화면에서 호출해야 함');
console.log('✅ order-docedit-note-check 통과');
