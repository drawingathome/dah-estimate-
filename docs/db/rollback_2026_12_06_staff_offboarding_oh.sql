-- N-249 되돌리기: 인수인계로 '마스터'로 옮긴 고객·견적서를 원래 담당자('오지은 실장')로 되돌림.
-- 기록 표(staff_reassign_log)는 지우지 않고 남김. 되돌린 뒤에도 기록은 증거로 유지.
begin;
update public.estimates e set staff_name = l.from_staff
from public.staff_reassign_log l
where l.tbl = 'estimates' and l.row_id = e.id::text and l.reason = '퇴사 인수인계 2026-11-30 오지은 실장' and e.staff_name = l.to_staff;
update public.customers c set staff_name = l.from_staff
from public.staff_reassign_log l
where l.tbl = 'customers' and l.row_id = c.id::text and l.reason = '퇴사 인수인계 2026-11-30 오지은 실장' and c.staff_name = l.to_staff;
commit;
