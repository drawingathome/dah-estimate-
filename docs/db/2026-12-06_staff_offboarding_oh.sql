-- N-249 오지은 실장 퇴사(2026-11-30) 인수인계 — 운영 적용용 (선혜님 승인 후에만 실행)
-- 하는 일: ①진행 중 고객(시공완료 제외) 71명과 그 견적서 72건의 담당자를 '오지은 실장' → '마스터'로 이전
--          ②이전 기록을 staff_reassign_log 표에 남김(되돌리기·인수인계 기록 겸용)
--          ③시공완료 25명과 그 견적서는 담당자 이름 그대로 둠(과거 실적·이력 보존)
-- 운영 롤백 예행(실제 변경 없이 결과만 확인): 고객 71·견적 72 변경, 그 외 항목 변동 0건 (2026-12-06)
begin;

create table if not exists public.staff_reassign_log (
  id bigserial primary key,
  moved_at timestamptz not null default now(),
  tbl text not null,
  row_id text not null,
  from_staff text not null,
  to_staff text not null,
  reason text not null
);
alter table public.staff_reassign_log enable row level security;
drop policy if exists staff_reassign_log_master_read on public.staff_reassign_log;
create policy staff_reassign_log_master_read on public.staff_reassign_log for select to authenticated
  using (exists (select 1 from public.staff_profiles sp where sp.id = auth.uid() and sp.role = 'master'));

-- 이전 대상 기록(이전하기 전에 먼저 기록)
insert into public.staff_reassign_log (tbl, row_id, from_staff, to_staff, reason)
select 'customers', c.id::text, c.staff_name, '마스터', '퇴사 인수인계 2026-11-30 오지은 실장'
from public.customers c where c.staff_name = '오지은 실장' and c.stage <> '시공완료';

insert into public.staff_reassign_log (tbl, row_id, from_staff, to_staff, reason)
select 'estimates', e.id::text, e.staff_name, '마스터', '퇴사 인수인계 2026-11-30 오지은 실장'
from public.estimates e
where e.staff_name = '오지은 실장'
  and e.client_id in (select id from public.customers where staff_name = '오지은 실장' and stage <> '시공완료');

-- 이전 실행(견적서 먼저, 고객 나중)
update public.estimates e set staff_name = '마스터'
where e.id::text in (select row_id from public.staff_reassign_log where tbl = 'estimates' and reason = '퇴사 인수인계 2026-11-30 오지은 실장');
update public.customers c set staff_name = '마스터'
where c.id::text in (select row_id from public.staff_reassign_log where tbl = 'customers' and reason = '퇴사 인수인계 2026-11-30 오지은 실장');

commit;
