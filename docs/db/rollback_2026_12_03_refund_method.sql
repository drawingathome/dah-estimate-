-- N-244 되돌리기: 새 함수 2개와 방법 칸을 없애고 10-29 운영 본문(register_refund 6개 인자)을 복원.
-- 주의: refund_method 칸을 지우면 그 사이 기록한 환불 방법이 사라짐 → 되돌리기 전에 payment_refunds 를 백업(또는 select 로 저장)할 것.
begin;
drop function if exists public.register_refund_total(uuid,numeric,text,text,text,uuid);
drop function if exists public.register_refund(uuid,text,numeric,text,text,uuid,text);
CREATE OR REPLACE FUNCTION public.register_refund(p_estimate_id uuid, p_slot text, p_amount numeric, p_refund_date text, p_reason text, p_request_id uuid DEFAULT NULL::uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare e record; v_paid_date text; v_method text; v_cur numeric; v_id uuid;
begin
  if not exists (select 1 from public.staff_profiles where id = auth.uid() and role = 'master') then
    raise exception '환불 등록은 마스터만 할 수 있습니다.' using errcode='42501'; end if;
  if p_request_id is not null then select id into v_id from public.payment_refunds where request_id = p_request_id; if found then return v_id; end if; end if;
  if p_slot not in ('deposit','balance') then raise exception '환불할 칸(선금/잔금)이 올바르지 않습니다.'; end if;
  if coalesce(p_amount,0) <= 0 then raise exception '환불 금액은 0보다 커야 합니다.'; end if;
  if p_refund_date !~ '^\d{4}-\d{2}-\d{2}$' then raise exception '환불일을 입력해 주세요.'; end if;
  if length(btrim(coalesce(p_reason,''))) = 0 then raise exception '환불 사유를 입력해 주세요.'; end if;
  select * into e from public.estimates where id = p_estimate_id for update;
  if not found then raise exception '견적서를 찾을 수 없습니다.'; end if;
  if p_slot = 'deposit' then v_cur := coalesce(e.deposit_amount,0); v_paid_date := e.deposit_date; v_method := e.deposit_method;
  else v_cur := coalesce(e.balance_amount,0); v_paid_date := e.balance_date; v_method := e.balance_method; end if;
  if p_amount > v_cur then raise exception '환불 금액(%원)이 해당 입금액(%원)보다 큽니다.', p_amount, v_cur; end if;
  if coalesce(v_paid_date,'') = '' then raise exception '입금일이 없는 입금은 환불 등록 전에 입금일부터 입력해 주세요.'; end if;
  if p_refund_date < v_paid_date then raise exception '환불일이 입금일(%)보다 빠를 수 없습니다.', v_paid_date; end if;
  insert into public.payment_refunds(entry_type, estimate_id, client_id, customer_name, staff_name, slot, amount, paid_date, pay_method, refund_date, reason, request_id)
    values ('refund', e.id, e.client_id, e.customer_name, e.staff_name, p_slot, p_amount, v_paid_date, v_method, p_refund_date, btrim(p_reason), p_request_id) returning id into v_id;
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
end $function$;
revoke execute on function public.register_refund(uuid,text,numeric,text,text,uuid) from public, anon;
grant execute on function public.register_refund(uuid,text,numeric,text,text,uuid) to authenticated;
alter table public.payment_refunds drop constraint if exists payment_refunds_refund_method_chk;
alter table public.payment_refunds drop column if exists refund_method;
commit;
