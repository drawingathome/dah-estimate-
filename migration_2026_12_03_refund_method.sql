-- 2026-12-03 N-244: 환불 방법(카드취소/현금/계좌이체) 저장 칸 + 합계 환불(잔금부터 자동 나눔, 한 번에 원자적) 함수.
-- 원칙: 옛 화면(방법을 안 보내는 화면)도 그대로 동작 — p_method 는 기본값 null. 옛 환불 1건은 방법 null("방법 미기록")로 남음.
begin;
alter table public.payment_refunds add column if not exists refund_method text;
alter table public.payment_refunds drop constraint if exists payment_refunds_refund_method_chk;
alter table public.payment_refunds add constraint payment_refunds_refund_method_chk check (refund_method is null or refund_method in ('카드취소','현금','계좌이체'));

drop function if exists public.register_refund(uuid,text,numeric,text,text,uuid);
create or replace function public.register_refund(p_estimate_id uuid, p_slot text, p_amount numeric, p_refund_date text, p_reason text, p_request_id uuid default null, p_method text default null)
returns uuid language plpgsql security definer set search_path to 'public','pg_temp' as $f$
declare e record; v_paid_date text; v_method text; v_cur numeric; v_id uuid;
begin
  if not exists (select 1 from public.staff_profiles where id = auth.uid() and role = 'master') then
    raise exception '환불 등록은 마스터만 할 수 있습니다.' using errcode='42501'; end if;
  if p_request_id is not null then select id into v_id from public.payment_refunds where request_id = p_request_id; if found then return v_id; end if; end if;
  if p_slot not in ('deposit','balance') then raise exception '환불할 칸(선금/잔금)이 올바르지 않습니다.'; end if;
  if coalesce(p_amount,0) <= 0 then raise exception '환불 금액은 0보다 커야 합니다.'; end if;
  if p_refund_date !~ '^\d{4}-\d{2}-\d{2}$' then raise exception '환불일을 입력해 주세요.'; end if;
  if length(btrim(coalesce(p_reason,''))) = 0 then raise exception '환불 사유를 입력해 주세요.'; end if;
  if p_method is not null and p_method not in ('카드취소','현금','계좌이체') then raise exception '환불 방법이 올바르지 않습니다.'; end if;
  select * into e from public.estimates where id = p_estimate_id for update;
  if not found then raise exception '견적서를 찾을 수 없습니다.'; end if;
  if p_slot = 'deposit' then v_cur := coalesce(e.deposit_amount,0); v_paid_date := e.deposit_date; v_method := e.deposit_method;
  else v_cur := coalesce(e.balance_amount,0); v_paid_date := e.balance_date; v_method := e.balance_method; end if;
  if p_amount > v_cur then raise exception '환불 금액(%원)이 해당 입금액(%원)보다 큽니다.', p_amount, v_cur; end if;
  if coalesce(v_paid_date,'') = '' then raise exception '입금일이 없는 입금은 환불 등록 전에 입금일부터 입력해 주세요.'; end if;
  if p_refund_date < v_paid_date then raise exception '환불일이 입금일(%)보다 빠를 수 없습니다.', v_paid_date; end if;
  insert into public.payment_refunds(entry_type, estimate_id, client_id, customer_name, staff_name, slot, amount, paid_date, pay_method, refund_method, refund_date, reason, request_id)
    values ('refund', e.id, e.client_id, e.customer_name, e.staff_name, p_slot, p_amount, v_paid_date, v_method, p_method, p_refund_date, btrim(p_reason), p_request_id) returning id into v_id;
  if p_slot = 'deposit' then
    update public.estimates set deposit_amount = v_cur - p_amount,
      deposit_date = case when v_cur - p_amount = 0 then '' else deposit_date end,
      deposit_method = case when v_cur - p_amount = 0 then '' else deposit_method end where id = e.id;
  else
    update public.estimates set balance_amount = v_cur - p_amount,
      balance_date = case when v_cur - p_amount = 0 then '' else balance_date end,
      balance_method = case when v_cur - p_amount = 0 then '' else balance_method end where id = e.id;
  end if;
  return v_id;
end $f$;

-- 합계 환불: 잔금(최근 입금)부터 먼저, 남는 만큼 선금. 두 건이 한 트랜잭션이라 중간에 실패하면 둘 다 취소됨.
create or replace function public.register_refund_total(p_estimate_id uuid, p_total numeric, p_refund_date text, p_reason text, p_method text, p_request_id uuid default null)
returns uuid language plpgsql security definer set search_path to 'public','pg_temp' as $f$
declare e record; v_dep numeric; v_bal numeric; v_from_bal numeric; v_from_dep numeric; v_id uuid; v_id2 uuid;
begin
  if not exists (select 1 from public.staff_profiles where id = auth.uid() and role = 'master') then
    raise exception '환불 등록은 마스터만 할 수 있습니다.' using errcode='42501'; end if;
  if p_request_id is not null then select id into v_id from public.payment_refunds where request_id = p_request_id; if found then return v_id; end if; end if;
  if coalesce(p_total,0) <= 0 then raise exception '환불 금액은 0보다 커야 합니다.'; end if;
  if p_method is null or p_method not in ('카드취소','현금','계좌이체') then raise exception '환불 방법(카드취소/현금/계좌이체)을 선택해 주세요.'; end if;
  select * into e from public.estimates where id = p_estimate_id for update;
  if not found then raise exception '견적서를 찾을 수 없습니다.'; end if;
  v_dep := coalesce(e.deposit_amount,0); v_bal := coalesce(e.balance_amount,0);
  if p_total > v_dep + v_bal then raise exception '환불 합계(%원)가 받은 금액 합계(%원)보다 큽니다.', p_total, v_dep + v_bal; end if;
  v_from_bal := least(p_total, v_bal); v_from_dep := p_total - v_from_bal;
  if v_from_bal > 0 then v_id := public.register_refund(p_estimate_id, 'balance', v_from_bal, p_refund_date, p_reason, p_request_id, p_method); end if;
  if v_from_dep > 0 then
    v_id2 := public.register_refund(p_estimate_id, 'deposit', v_from_dep, p_refund_date, p_reason, case when v_from_bal > 0 then null else p_request_id end, p_method);
    if v_id is null then v_id := v_id2; end if;
  end if;
  return v_id;
end $f$;

revoke execute on function public.register_refund(uuid,text,numeric,text,text,uuid,text) from public, anon;
revoke execute on function public.register_refund_total(uuid,numeric,text,text,text,uuid) from public, anon;
grant execute on function public.register_refund(uuid,text,numeric,text,text,uuid,text) to authenticated;
grant execute on function public.register_refund_total(uuid,numeric,text,text,text,uuid) to authenticated;
commit;
