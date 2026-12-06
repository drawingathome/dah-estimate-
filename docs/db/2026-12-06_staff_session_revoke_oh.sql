-- N-249 오지은 실장 로그인 정지(banned_until) 적용 '뒤에' 실행하는 선택 단계 (선혜님 승인 후에만).
-- 이미 로그인된 모든 기기의 접속 상태(세션)를 끊음. 세션은 로그인할 때마다 새로 생기는 임시 기록이라 고객·업무 데이터는 지워지지 않음.
-- 되돌리기: 필요 없음(정지를 풀고 본인이 다시 로그인하면 새 세션이 생김).
delete from auth.sessions where user_id = (select id from auth.users where email = 'dhwldms2308@naver.com');
