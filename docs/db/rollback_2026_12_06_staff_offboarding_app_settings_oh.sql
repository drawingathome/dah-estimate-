-- 되돌리기: 직원 목록과 이메일을 적용 전 값으로 복원. 퇴사 기록 행은 증거로 남김(analytics_events는 추가 전용).
begin;
update public.app_settings set value = '["오지은 실장"]'::jsonb, updated_at = now() where key = 'staff_list';
update public.app_settings set value = '{"오지은 실장": "dhwldms2308@naver.com"}'::jsonb, updated_at = now() where key = 'staff_emails';
commit;
