-- N-249 오지은 실장 로그인 정지 (선혜님 승인 후에만 실행). 계정은 지우지 않음(이력 보존).
update auth.users set banned_until = '2999-12-31 00:00:00+00' where email = 'dhwldms2308@naver.com';
-- 되돌리기: update auth.users set banned_until = null where email = 'dhwldms2308@naver.com';
