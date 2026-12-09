/* ══════════════════════════════════════════════════
   DAH 대시보드 — 로그인/세션/권한 기능
   마스터/스태프 로그인, 권한별 UI 노출제어, 로그아웃,
   로그인화면 담당자 목록 표시.
   ══════════════════════════════════════════════════ */

function loginAs(who) {
  if (who === 'master') { currentUser = {name:'마스터', role:'master'}; }
  else { currentUser = {name:who, role:'staff'}; }
  try { currentUser.loginAt = Date.now(); localStorage.setItem('dah_session', JSON.stringify(currentUser)); } catch(e){}
  
  document.body.classList.remove('role-master','role-staff');
  document.body.classList.add(currentUser.role==='master'?'role-master':'role-staff');
  var loginScreen = document.getElementById('login-screen');
  if (loginScreen) loginScreen.style.display = 'none';
  var badge = document.getElementById('current-user-badge');
  if (badge) badge.textContent = currentUser.name;
  // 모바일 앱헤더/탭바/FAB — 모바일에서만 표시
  var _mobHd = document.getElementById('mob-app-header');
  if (_mobHd) {
    _mobHd.style.display = (window.innerWidth <= 640) ? 'flex' : 'none';
  }
  var _mobNav = document.getElementById('mob-bottom-nav');
  if (_mobNav) { _mobNav.style.cssText = (window.innerWidth <= 640 ? 'display:flex' : 'display:none') + ' !important; position:fixed !important; bottom:0 !important; width:100% !important; z-index:200 !important; background:#fff !important; border-top:1px solid var(--border) !important;'; }
  var _mobFab = document.querySelector('.mob-fab');
  if (_mobFab) { _mobFab.style.display = (window.innerWidth <= 640) ? 'flex' : 'none'; }
  applyPermissions();
  // 2026-08-05: loadCustomersAsync(renderHome) 직접 전달 금지 — 콜백 인자(고객배열)가
  // renderHome의 skipServerFetch 자리로 들어가는 시그니처 불일치 패턴(7-2 규칙 위반).
  // 지금까진 엄격비교(=== true)로 오작동은 막았지만, 내부에서 loadCustomersAsync를
  // 한 번 더 호출하는 redundant 구조였음. 여기서 이미 최신 데이터를 받았으니
  // skipServerFetch=true로 명시 호출해 재요청 없이 바로 렌더링.
  // 2026-10-10: 마스터는 월 마감값(monthly_close)을 먼저 불러온 뒤 홈을 그려서, 지난달 매출이 마감값으로 보이게 함(직원은 즉시 통과).
  loadCustomersAsync(function(){ loadMonthClose(function(){ renderHome(true); }); });
  // 2026-11-15(N-169 점검에서 발견): 새 기기·처음 로그인한 실장은 로그인 전에는 서버 설정을 못 읽어(로그인 필요) 달별 목표가 비어 있음 → 로그인 직후 설정을 불러온 뒤 홈을 한 번 더 그려 '목표 미설정'이 잘못 보이지 않게 함.
  if (typeof loadAppSettingsAsync === 'function') loadAppSettingsAsync(function(){ renderHome(true); });
}

function applyPermissions() {
  var isMaster = isMasterUser();
  
  setTimeout(function(){
    // 2026-08-05: 매출 탭의 실제 data-tab/data-mob-tab 값은 'chart'뿐이라
    // '매출' 문자열로도 조회하던 건 존재하지 않는 셀렉터라 항상 no-op이었음(죽은 코드) — 제거
    ['chart'].forEach(function(t){
      var salesTab = document.querySelector('[data-tab="'+t+'"]');
      if (salesTab) salesTab.style.display = isMaster ? '' : 'none';
      var mobSalesTab = document.querySelector('[data-mob-tab="'+t+'"]');
      if (mobSalesTab) mobSalesTab.style.display = isMaster ? '' : 'none';
    });
    
    var perfCards = document.querySelectorAll('.perf-card, [data-perf]');
    perfCards.forEach(function(el){ el.style.display = isMaster ? '' : 'none'; });

    // 2026-08-14: 설정 화면 접근을 마스터 전용으로 제한(선혜님 지적).
    // 예전엔 스태프도 설정 탭에 들어갈 수 있어서 ①거래처 목록/지역 출장비 등
    // 가게 전체 설정을 수정할 수 있었고 ②"비밀번호 변경"이 마스터 계정 기준으로
    // 동작해서 실수로 마스터 비밀번호 재설정 메일을 발송할 수도 있었음.
    document.querySelectorAll('.settings-entry').forEach(function(el){
      el.style.display = isMaster ? '' : 'none';
    });
    // 2026-08-25: 설정 화면은 마스터 전용이지만, 로그아웃은 직원도 반드시
    // 필요한 기본 기능이라 별도 버튼으로 분리해서 직원 계정에도 보이게 함
    // (마스터는 기존 설정 화면 안 로그아웃을 그대로 쓰므로 여기선 숨김).
    document.querySelectorAll('.staff-logout-btn').forEach(function(el){
      el.style.display = isMaster ? 'none' : 'inline-flex';
    });

    // 2026-08-14: 엑셀 다운로드도 마스터 전용(선혜님 확인) — 스태프가 전체
    // 고객명단/금액 데이터를 파일로 통째로 내려받을 수 있으면 안 됨.
    document.querySelectorAll('.master-only-btn').forEach(function(el){
      el.style.display = isMaster ? '' : 'none';
    });
  }, 300);
}

// 2026-09-11(선혜님 지적 — "로그아웃해도 고객데이터 캐시가 남는 거 아니냐"):
// 세션만 지우고 고객 개인정보 캐시는 그대로 남아있던 보안 구멍. 공용기기나
// 퇴사자 기기에 이전 로그인의 고객명/연락처/결제내역이 남아있으면 안 되므로,
// 로그아웃 시 개인정보를 담는 캐시를 전부 지움. 앱 설정류(dah_settings,
// dah_staff_list, dah_webhook_url 등)는 기기 자체의 설정이라 남겨둠(다음
// 로그인 때 다시 설정할 필요 없게).
function clearCustomerDataCache() {
  try {
    localStorage.removeItem('dah_customers');
    localStorage.removeItem('dah_kakao_log');
    localStorage.removeItem('dah_failed_customer_saves');
    localStorage.removeItem('dah_failed_customer_saves_archive'); // N-275 3단계: 고객 백업 보관함도 로그아웃 때 같이 지움(고객 개인정보)
    var toRemove = [];
    for (var i = 0; i < localStorage.length; i++) {
      var k = localStorage.key(i);
      if (k && k.indexOf('dah_pay_') === 0) toRemove.push(k);
    }
    toRemove.forEach(function(k) { localStorage.removeItem(k); });
  } catch(e) {}
}

function logout() {
  currentUser = null;
  try { localStorage.removeItem('dah_session'); } catch(e){}
  clearCustomerDataCache();
  if (typeof clearAuthSession === 'function') clearAuthSession();
  var ls = document.getElementById('login-screen');
  if(ls) ls.style.display = 'flex';
  var pw = document.getElementById('master-pw-wrap');
  if(pw) pw.style.display = 'none';
  var staffPw = document.getElementById('staff-pw-wrap');
  if(staffPw) staffPw.style.display = 'none';
  renderStaffLoginList();
}

function renderStaffLoginList() {
  var list = document.getElementById('staff-login-list');
  if (!list) return;
  var staffs = getStaffList();
  list.innerHTML = '';
  var filtered = [];
  for (var i = 0; i < staffs.length; i++) {
    if (staffs[i] && staffs[i] !== '마스터') filtered.push(staffs[i]);
  }
  for (var j = 0; j < filtered.length; j++) {
    var name = filtered[j];
    var btn = document.createElement('button');
    btn.className = 'staff-grid-btn';
    btn.type = 'button';
    btn.innerHTML = '<div class="staff-avatar-sm">'+escHtml(name.charAt(0))+'</div><span>'+escHtml(name)+'</span>';
    (function(n){ btn.onclick = function(){
      if (typeof window.selectStaffForLogin === 'function') window.selectStaffForLogin(n);
    }; })(name);
    list.appendChild(btn);
  }
  if (filtered.length === 0) {
    list.innerHTML = '<div style="grid-column:1/-1;text-align:center;font-size:13px;color:var(--sub);padding:8px 0">설정에서 담당자를 추가해주세요</div>';
  }
}
