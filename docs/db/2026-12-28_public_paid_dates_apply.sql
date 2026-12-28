-- 링크 견적서 결제 표시: 금액은 내려주지 않고 '결제 날짜'만 추가(null=안 받음, ''=받았지만 날짜 없음). 선혜님 승인 2026-12-28.
begin;
drop function public.get_public_estimate(uuid);
create function public.get_public_estimate(p_id uuid)
returns table(customer_name text, phone text, staff_name text, install_date text, estimate_status text, line_items jsonb, deposit_paid_date text, balance_paid_date text)
language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
begin
  return query
  select e.customer_name,
         case when length(regexp_replace(coalesce(e.phone,''), '\D', '', 'g')) >= 4
              then '***-****-' || right(regexp_replace(e.phone, '\D', '', 'g'), 4) else '' end,
         e.staff_name, e.install_date, e.estimate_status, e.line_items,
         case when p.got > 0 then coalesce(nullif(e.deposit_date,''), nullif(e.balance_date,''), p.last_extra, '') end,
         case when p.got > 0 and coalesce(e.price,0) > 0 and p.got >= e.price
              then coalesce(greatest(nullif(e.balance_date,''), nullif(e.deposit_date,''), p.last_extra), '') end
  from estimates e
  cross join lateral (
    select coalesce(e.deposit_amount,0) + coalesce(e.balance_amount,0) + coalesce(sum(x.amount),0) as got, max(nullif(x.paid_date,'')) as last_extra
    from estimate_extra_payments x where x.estimate_id = e.id
  ) p
  where e.id = p_id and e.is_archived = false;
end;
$$;
revoke all on function public.get_public_estimate(uuid) from public;
grant execute on function public.get_public_estimate(uuid) to anon, authenticated, service_role;
commit;
