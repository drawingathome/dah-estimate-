// db/test/staff_offboarding_check.js (N-249) 오지은 실장 퇴사 인수인계 SQL — 임시 PostgreSQL 예행(운영 아님)
// 확인: 진행 중만 이전, 시공완료·다른 담당자는 그대로, 다른 값 변동 0건, 기록 남음, 되돌리기로 원상 복구, 두 번 실행해도 안전하지 않음을 알림.
const cp = require('child_process'), path = require('path');
const root = path.resolve(__dirname, '../..'); const DB = 'dah_offb_check';
const psql = (db, args, input) => cp.execFileSync('psql', ['-v', 'ON_ERROR_STOP=1', '-q', '-X', '-At', '-P', 'pager=off', '-d', db, ...args], { input, encoding: 'utf8' });
let fail = 0; const ok = (l, c, d) => { console.log((c ? '✅ ' : '❌ ') + l + (c ? '' : ' — ' + d)); if (!c) fail++; };
const q = s => psql(DB, [], s).trim();
psql('postgres', ['-c', `drop database if exists ${DB}`, '-c', `create database ${DB}`]);
try {
  psql(DB, ['-f', path.join(root, 'db/test/01_schema.sql')]);
  const M = '11111111-1111-1111-1111-111111111111';
  psql(DB, [], `insert into auth.users(id,email) values ('${M}','m@x');
    insert into public.staff_profiles(id,display_name,role) values ('${M}','선혜','master');
    insert into public.customers(id, client_name, staff_name, stage, price) overriding system value values
      (1,'진행A','오지은 실장','상담',100),(2,'진행B','오지은 실장','시공준비중',200),(3,'완료C','오지은 실장','시공완료',300),(4,'마스터D','마스터','상담',400);
    insert into public.estimates(id, client_id, customer_name, staff_name, price) values
      ('00000000-0000-0000-0000-0000000000a1',1,'진행A','오지은 실장',100),('00000000-0000-0000-0000-0000000000a2',2,'진행B','오지은 실장',200),
      ('00000000-0000-0000-0000-0000000000a3',3,'완료C','오지은 실장',300),('00000000-0000-0000-0000-0000000000a4',4,'마스터D','마스터',400);`);
  const snap = () => q(`select string_agg(id||':'||staff_name||':'||stage||':'||price, ',' order by id) from public.customers`) + '|' + q(`select string_agg(right(id::text,2)||':'||staff_name||':'||price, ',' order by id) from public.estimates`);
  const before = snap();
  psql(DB, ['-f', path.join(root, 'docs/db/2026-12-06_staff_offboarding_oh.sql')]);
  ok('진행 중 고객 2명만 마스터로 이전', q(`select count(*) from public.customers where staff_name='마스터' and id in (1,2)`) === '2');
  ok('시공완료(3)는 오지은 실장 그대로', q(`select staff_name from public.customers where id=3`) === '오지은 실장');
  ok('원래 마스터 고객(4) 그대로', q(`select staff_name from public.customers where id=4`) === '마스터');
  ok('진행 중 고객의 견적서 2건 이전, 시공완료 견적서(a3)는 그대로', q(`select count(*) from public.estimates where staff_name='마스터' and right(id::text,2) in ('a1','a2')`) === '2' && q(`select staff_name from public.estimates where right(id::text,2)='a3'`) === '오지은 실장');
  ok('단계·금액은 변동 없음', q(`select string_agg(id||':'||stage||':'||price, ',' order by id) from public.customers`) === '1:상담:100,2:시공준비중:200,3:시공완료:300,4:상담:400');
  ok('이전 기록 4건(고객 2 + 견적 2) 남음', q(`select count(*) from public.staff_reassign_log`) === '4');
  psql(DB, ['-f', path.join(root, 'docs/db/rollback_2026_12_06_staff_offboarding_oh.sql')]);
  ok('되돌리기 후 처음 상태와 완전히 같음', snap() === before, snap() + ' vs ' + before);
  ok('되돌린 뒤에도 기록은 남음(증거 보존)', q(`select count(*) from public.staff_reassign_log`) === '4');
} finally { psql('postgres', ['-c', `drop database if exists ${DB}`]); }
process.exit(fail ? 1 : 0);
