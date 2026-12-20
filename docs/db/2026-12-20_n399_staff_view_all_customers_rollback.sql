-- N-399 되돌리기: 12-20 읽어 둔 원래 규칙으로 복구하고 함수를 지운다.
begin;

alter policy customers_select on public.customers using (
  (((select auth.uid()) is not null) and (
    exists (select 1 from public.staff_profiles where staff_profiles.id = (select auth.uid()) and staff_profiles.role = 'master')
    or staff_name = (select staff_profiles.display_name from public.staff_profiles where staff_profiles.id = (select auth.uid()))
    or staff_name = '미배정')));

alter policy dah_po_select on public.dah_purchase_orders using (exists (select 1 from public.customers c where c.id = dah_purchase_orders.customer_id));
alter policy dah_po_delete on public.dah_purchase_orders using (exists (select 1 from public.customers c where c.id = dah_purchase_orders.customer_id));
alter policy dah_po_insert on public.dah_purchase_orders with check (
  exists (select 1 from public.customers c where c.id = dah_purchase_orders.customer_id)
  and ((created_by is null) or (created_by = (select auth.uid())))
  and ((estimate_id is null) or exists (select 1 from public.estimates e where e.id = dah_purchase_orders.estimate_id and e.client_id = dah_purchase_orders.customer_id)));
alter policy dah_po_update on public.dah_purchase_orders
  using (exists (select 1 from public.customers c where c.id = dah_purchase_orders.customer_id))
  with check (exists (select 1 from public.customers c where c.id = dah_purchase_orders.customer_id)
    and ((estimate_id is null) or exists (select 1 from public.estimates e where e.id = dah_purchase_orders.estimate_id and e.client_id = dah_purchase_orders.customer_id)));

alter policy integrity_acks_select on public.integrity_acks using (
  ((select auth.uid()) is not null) and (
    exists (select 1 from public.staff_profiles p where p.id = (select auth.uid()) and p.role = 'master')
    or ((customer_id is not null) and exists (select 1 from public.customers c where c.id = integrity_acks.customer_id))));
alter policy integrity_acks_insert on public.integrity_acks with check (
  ((select auth.uid()) is not null) and (acked_by = (select auth.uid())) and (
    exists (select 1 from public.staff_profiles p where p.id = (select auth.uid()) and p.role = 'master')
    or ((customer_id is not null) and exists (select 1 from public.customers c where c.id = integrity_acks.customer_id))));

do $$
declare d text; old_l text; new_l text;
begin
  d := pg_get_functiondef('public.staff_permission_selftest()'::regprocedure);
  new_l := '[''see_master_customers'',   ''select * from public.customers where staff_name = 마스터''],';
  old_l := '[''see_master_estimates'',   ''select * from public.estimates where staff_name = 마스터''],';
  execute replace(d, old_l, new_l);
end $$;

drop function if exists public.dah_can_manage_customer(bigint);

commit;
