-- N-249 오지은 실장 퇴사 마무리(앱의 '퇴사 처리' 기능이 남기는 상태와 맞춤) — 선혜님 승인 후에만 실행
-- 운영 롤백 예행(실제 변경 없이 결과만 확인): staff_list=[] / staff_emails={} / 월 목표 기록은 유지 / 퇴사 기록 1행, 2026-12-06
-- 효과: 직원 로그인 화면·담당자 선택 목록에서 오지은 실장이 사라짐(새 고객이 퇴사자 담당으로 등록되는 것 방지)
begin;
update public.app_settings set value = '[]'::jsonb, updated_at = now() where key = 'staff_list';
update public.app_settings set value = value - '오지은 실장', updated_at = now() where key = 'staff_emails';
insert into public.analytics_events (event_type, event_detail, staff_name)
values ('staff_offboard', jsonb_build_object(
  'from', '오지은 실장', 'to', '마스터', 'customerCount', 71, 'estimateCount', 72,
  'note', '퇴사일 2026-11-30. 로그인 정지·접속 끊기·담당자 이전(진행 중 고객 71·견적 72)은 2026-12-06 DB로 직접 처리(staff_reassign_log 참고). 시공완료 25명은 과거 실적 보존을 위해 담당자 이름 유지.'),
  '마스터');
commit;
