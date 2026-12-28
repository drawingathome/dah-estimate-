-- 되돌리기: 지금 운영과 같은 함수로 복구
begin;
drop function public.get_public_estimate(uuid);
create function public.get_public_estimate(p_id uuid)
returns table(customer_name text, phone text, staff_name text, install_date text, estimate_status text, line_items jsonb)
language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
begin
  return query
  select e.customer_name,
         case when length(regexp_replace(coalesce(e.phone,''), '\D', '', 'g')) >= 4
              then '***-****-' || right(regexp_replace(e.phone, '\D', '', 'g'), 4) else '' end,
         e.staff_name, e.install_date, e.estimate_status, e.line_items
  from estimates e
  where e.id = p_id and e.is_archived = false;
end;
$$;
revoke all on function public.get_public_estimate(uuid) from public;
grant execute on function public.get_public_estimate(uuid) to anon, authenticated, service_role;
commit;
