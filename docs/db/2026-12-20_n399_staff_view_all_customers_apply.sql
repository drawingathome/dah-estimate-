-- N-399 (선혜님 12-20 21:54 결정 'B-전체'): 실장도 모든 고객을 '볼 수'만 있게 한다. 수정·삭제·등록은 지금 그대로(본인 담당·미배정만).
-- 순서가 중요함: 1) 함수 2) 발주·점검확인 규칙을 '내가 관리할 수 있는 고객'으로 교체(동작 지금과 같음) 3) 마지막에 customers 조회 규칙을 연다.
begin;

create or replace function public.dah_can_manage_customer(cid bigint)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.customers c
    where c.id = cid and (
      exists (select 1 from public.staff_profiles p where p.id = (select auth.uid()) and p.role = 'master')
      or c.staff_name = (select p2.display_name from public.staff_profiles p2 where p2.id = (select auth.uid()))
      or c.staff_name = '미배정'
    )
  );
$$;
revoke all on function public.dah_can_manage_customer(bigint) from public, anon;
grant execute on function public.dah_can_manage_customer(bigint) to authenticated;

alter policy dah_po_select on public.dah_purchase_orders using (public.dah_can_manage_customer(customer_id));
alter policy dah_po_delete on public.dah_purchase_orders using (public.dah_can_manage_customer(customer_id));
alter policy dah_po_insert on public.dah_purchase_orders with check (
  public.dah_can_manage_customer(customer_id)
  and ((created_by is null) or (created_by = (select auth.uid())))
  and ((estimate_id is null) or exists (select 1 from public.estimates e where e.id = dah_purchase_orders.estimate_id and e.client_id = dah_purchase_orders.customer_id)));
alter policy dah_po_update on public.dah_purchase_orders
  using (public.dah_can_manage_customer(customer_id))
  with check (public.dah_can_manage_customer(customer_id)
    and ((estimate_id is null) or exists (select 1 from public.estimates e where e.id = dah_purchase_orders.estimate_id and e.client_id = dah_purchase_orders.customer_id)));

alter policy integrity_acks_select on public.integrity_acks using (
  ((select auth.uid()) is not null) and (
    exists (select 1 from public.staff_profiles p where p.id = (select auth.uid()) and p.role = 'master')
    or (customer_id is not null and public.dah_can_manage_customer(customer_id))));
alter policy integrity_acks_insert on public.integrity_acks with check (
  ((select auth.uid()) is not null) and (acked_by = (select auth.uid())) and (
    exists (select 1 from public.staff_profiles p where p.id = (select auth.uid()) and p.role = 'master')
    or (customer_id is not null and public.dah_can_manage_customer(customer_id))));

-- 마지막: 직원 계정(staff_profiles에 있는 로그인 사용자)은 모든 고객을 조회할 수 있다. 수정·삭제 규칙(customers_update/delete)은 그대로.
alter policy customers_select on public.customers using (
  ((select auth.uid()) is not null) and exists (select 1 from public.staff_profiles p where p.id = (select auth.uid())));

-- 매일 06:55 실장 권한 자동시험: '실장이 마스터 고객을 보면 실패' 항목은 이제 의도한 동작이라 '실장이 마스터 견적서를 보면 실패'(견적서 규칙은 그대로)로 바꾼다. 안 바꾸면 매일 빨간 경고가 난다.
do $$
declare d text; old_l text; new_l text;
begin
  d := pg_get_functiondef('public.staff_permission_selftest()'::regprocedure);
  old_l := '[''see_master_customers'',   ''select * from public.customers where staff_name = 마스터''],';
  new_l := '[''see_master_estimates'',   ''select * from public.estimates where staff_name = 마스터''],';
  if position(old_l in d) = 0 then raise exception '자동시험 문장을 못 찾음 - 중단'; end if;
  execute replace(d, old_l, new_l);
end $$;

commit;
