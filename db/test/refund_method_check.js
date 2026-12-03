// N-244 환불 방법·합계 환불 SQL 예행(임시 PostgreSQL, 운영과 무관). 사용: node db/test/refund_method_check.js
// 순서: 시험 DB 생성 → 운영 10-29 함수 본문 → (옛 함수 동작 확인) → N-244 migration → 시험 → rollback → 옛 함수 복원 확인.
const fs = require('fs'), path = require('path'), cp = require('child_process');
const root = path.resolve(__dirname, '../..');
const DB = 'dah_refund_method_test';
const psql = (db, args, input) => cp.execFileSync('psql', ['-v', 'ON_ERROR_STOP=1', '-q', '-X', '-At', '-P', 'pager=off', '-d', db, ...args], { input, encoding: 'utf8' });
let fail = 0; const ok = (c, m, d) => { console.log((c ? '✅ ' : '❌ ') + m + (c || d === undefined ? '' : ' — ' + d)); if (!c) fail++; };
const M = '11111111-1111-1111-1111-111111111111', S = '22222222-2222-2222-2222-222222222222', E = 'aaaaaaaa-0000-0000-0000-000000000001';
const as = (uid, sql) => `begin; select set_config('request.jwt.claim.sub','${uid}',true); ${sql}; commit;`;
const run = (uid, sql) => { try { return { out: psql(DB, [], as(uid, sql)) }; } catch (e) { return { err: String(e.stderr || e.message) }; } };
psql('postgres', ['-c', `drop database if exists ${DB}`, '-c', `create database ${DB}`]);
try {
  psql(DB, ['-f', path.join(root, 'db/test/01_schema.sql')]);
  psql(DB, ['-f', path.join(root, 'docs/db/2026-10-29_refund_functions_prod_copy.sql')]);
  psql(DB, [], `insert into auth.users(id,email) values ('${M}','m@x'),('${S}','s@x');
    insert into public.staff_profiles(id,display_name,role) values ('${M}','선혜','master'),('${S}','실장','staff');
    insert into public.customers(id, client_name) overriding system value values (257,'오다금');
    insert into public.estimates(id, client_id, customer_name, staff_name, price, deposit_amount, deposit_date, deposit_method, balance_amount, balance_date, balance_method)
      values ('${E}',257,'오다금','선혜',342000,571000,'2026-10-12','카드',611000,'2026-10-22','카드');`);
  // 0) 옛(운영 현재) 함수: 방법 인자 없음
  const old = run(M, `select public.register_refund('${E}','deposit',1000,'2026-10-25','옛 환불',null)`);
  ok(!old.err, '[옛] 6개 인자 환불 1건 동작(운영 현재 상태 재현)', old.err);
  psql(DB, ['-f', path.join(root, 'migration_2026_12_03_refund_method.sql')]);
  const cols = psql(DB, ['-c', "select column_name from information_schema.columns where table_name='payment_refunds' and column_name='refund_method'"]);
  ok(/refund_method/.test(cols), '[새] refund_method 칸이 생겼다');
  ok(psql(DB, ['-c', "select refund_method is null from payment_refunds limit 1"]).trim() === 't', '[새] 옛 환불 행은 방법 null("방법 미기록")로 그대로');
  // 1) 옛 화면 호환: 방법 없이 6개 인자
  const legacy = run(M, `select public.register_refund('${E}','deposit',2000,'2026-10-26','옛 화면 호환',null)`);
  ok(!legacy.err, '[호환] 방법 없이 6개 인자 호출도 동작(캐시된 옛 화면 보호)', legacy.err);
  // 2) 합계 환불 84만원 (선금 571,000-1,000-2,000=568,000 / 잔금 611,000 → 합계 1,179,000)
  const before = psql(DB, ['-c', `select deposit_amount||'/'||balance_amount from estimates where id='${E}'`]).trim();
  ok(before === '568000/611000', '[준비] 환불 전 선금 568,000 / 잔금 611,000', before);
  const rid = 'bbbbbbbb-0000-0000-0000-000000000001';
  const t = run(M, `select public.register_refund_total('${E}',840000,'2026-12-03','원단 품절 컴플레인','현금','${rid}')`);
  ok(!t.err, '[합계] 84만원 현금 환불 등록', t.err);
  const rows = psql(DB, ['-c', `select slot||':'||amount||':'||refund_method||':'||pay_method from payment_refunds where refund_date='2026-12-03' order by slot desc`]).trim().split('\n');
  ok(rows.length === 2 && rows[0] === 'deposit:229000:현금:카드' && rows[1] === 'balance:611000:현금:카드', '[합계] 잔금 611,000 + 선금 229,000 두 줄, 방법=현금, 원 결제=카드 별도 보존', JSON.stringify(rows));
  const after = psql(DB, ['-c', `select deposit_amount||'/'||coalesce(nullif(balance_amount,0),0)||'/'||coalesce(balance_date,'')||'/'||coalesce(balance_method,'') from estimates where id='${E}'`]).trim();
  ok(after === '339000/0//', '[합계] 견적서: 선금 339,000·잔금 0(날짜·방법 비워짐)', after);
  // 3) 같은 요청 번호 재시도 → 중복 기록 없음
  const again = run(M, `select public.register_refund_total('${E}',840000,'2026-12-03','원단 품절 컴플레인','현금','${rid}')`);
  ok(!again.err && psql(DB, ['-c', `select count(*) from payment_refunds where refund_date='2026-12-03'`]).trim() === '2', '[멱등] 같은 요청 번호 재시도는 새 행을 안 만든다', again.err);
  // 4) 거절: 방법 없음, 한도 초과, 실장 권한, 잘못된 방법, 원자성(중간 실패 시 전부 취소)
  ok(/방법/.test(run(M, `select public.register_refund_total('${E}',1000,'2026-12-04','x',null)`).err || ''), '[거절] 방법 없는 합계 환불');
  ok(/보다 큽니다/.test(run(M, `select public.register_refund_total('${E}',999999999,'2026-12-04','x','현금')`).err || ''), '[거절] 받은 금액보다 큰 합계');
  ok(/마스터만/.test(run(S, `select public.register_refund_total('${E}',1000,'2026-12-04','x','현금')`).err || ''), '[거절] 실장(비마스터)');
  ok(/올바르지/.test(run(M, `select public.register_refund('${E}','deposit',1000,'2026-12-04','x',null,'비트코인')`).err || ''), '[거절] 허용되지 않은 방법');
  // 원자성: 잔금 쪽(100,000, 입금 11-30)은 환불일 12-01로 통과, 선금 쪽(입금일 12-15)은 날짜 위반으로 실패 → 잔금 줄도 남지 않아야 함
  psql(DB, [], `update estimates set deposit_amount=300000, deposit_date='2026-12-15', deposit_method='카드', balance_amount=100000, balance_date='2026-11-30', balance_method='카드' where id='${E}'`);
  const n1 = psql(DB, ['-c', 'select count(*) from payment_refunds']).trim();
  const atom2 = run(M, `select public.register_refund_total('${E}',150000,'2026-12-01','x','현금')`);
  const n2 = psql(DB, ['-c', 'select count(*) from payment_refunds']).trim();
  const bal = psql(DB, ['-c', `select balance_amount from estimates where id='${E}'`]).trim();
  ok(/입금일/.test(atom2.err || '') && n1 === n2 && bal === '100000', '[원자성] 선금 줄에서 날짜 위반으로 실패하면 잔금 줄도 함께 취소(행 수·잔금 그대로)', (atom2.err || 'no error') + ' ' + n1 + '/' + n2 + '/' + bal);
  // 5) 되돌리기: rollback 후 옛 6개 인자만 존재, 방법 칸 없음
  psql(DB, ['-f', path.join(root, 'docs/db/rollback_2026_12_03_refund_method.sql')]);
  const fn = psql(DB, ['-c', "select count(*) from pg_proc where proname='register_refund_total'"]).trim();
  const sig = psql(DB, ['-c', "select pg_get_function_identity_arguments(oid) from pg_proc where proname='register_refund'"]).trim();
  const col = psql(DB, ['-c', "select count(*) from information_schema.columns where table_name='payment_refunds' and column_name='refund_method'"]).trim();
  ok(fn === '0' && col === '0' && !/p_method/.test(sig), '[되돌리기] 새 함수·방법 칸이 사라지고 옛 6개 인자 함수만 남는다', fn + '/' + col + '/' + sig);
  const oldAgain = run(M, `select public.register_refund('${E}','balance',1000,'2026-12-05','복원 확인',null)`);
  ok(!oldAgain.err || /입금/.test(oldAgain.err), '[되돌리기] 옛 함수가 다시 호출 가능', oldAgain.err);
} finally { psql('postgres', ['-c', `drop database if exists ${DB}`]); }
console.log(fail ? `\n❌ 실패 ${fail}건` : '\n✅ 전체 통과(임시 PostgreSQL 예행 — 운영 DB 아님)');
process.exit(fail ? 1 : 0);
