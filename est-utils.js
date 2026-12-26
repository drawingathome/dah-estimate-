/* ══════════════════════════════════════════════════
   DAH 견적서 앱 — 유틸함수 + API 설정
   견적번호 생성, 금액 포맷, HTML 이스케이프, Supabase/구글드라이브 설정,
   구글드라이브 문서저장/고객시트 동기화.
   ══════════════════════════════════════════════════ */

var DAH_LOGO_B64 = 'https://dah-dashboard.vercel.app/logo.png?v=20261029';

function fmtPrice(inp) {
  // 2026-08-14: getPriceVal을 고쳐도 여전히 음수가 안 살아나던 진짜 원인 —
  // 이 함수가 입력 즉시(oninput) 마이너스 부호를 지우고 data-raw에 저장해서,
  // getPriceVal이 읽는 시점엔 이미 양수로 바뀌어 있었음. 부자재 단가(sprice)만
  // "이 항목만 할인" 용도로 마이너스를 실제로 쓰신다고 확인(선혜님) — sprice에만
  // 마이너스 허용, 폭/높이/커튼단가/블라인드단가 등 나머지는 기존대로 방어.
  var allowNeg = inp.classList.contains('sprice');
  var raw = inp.value.replace(allowNeg ? /[^0-9-]/g : /[^0-9]/g, '');
  if (allowNeg) {
    var isNeg = raw.charAt(0) === '-';
    raw = raw.replace(/-/g, '');
    if (isNeg && raw) raw = '-' + raw;
  }
  inp.setAttribute('data-raw', raw);
  if(document.activeElement !== inp) {
    inp.value = raw ? parseInt(raw).toLocaleString() : '';
  }
}
function fmtPriceBlur(inp) {
  var allowNeg = inp.classList.contains('sprice');
  var raw = (inp.getAttribute('data-raw') || inp.value).replace(allowNeg ? /[^0-9-]/g : /[^0-9]/g, '');
  if (allowNeg) {
    var isNeg = raw.charAt(0) === '-';
    raw = raw.replace(/-/g, '');
    if (isNeg && raw) raw = '-' + raw;
  }
  inp.setAttribute('data-raw', raw);
  inp.value = raw ? parseInt(raw).toLocaleString() : '';
}
function fmtPriceFocus(inp) {
  var raw = inp.getAttribute('data-raw') || '';
  if(raw) inp.value = raw;
}
var INP = 'width:100%;padding:2px 0;border:none;font-size:11px;font-family:inherit;outline:none;background:transparent;color:#282828';
// 2026-09-08(선혜님 지적 - "견적서를 새로 누르면 왜 자꾸 기본 세트가
// 리드밴드로 올라가지?? 양개 편개도 이제 못믿겠는데" → 실제 시험자
// 고객 견적서로 재현 확인): 서로 다른 커튼 6개 항목이 전부 개폐형/시접
// 값이 기본값(양개형/리드) 그대로 저장되어 있었음 - select 자체가
// 숨겨져 있던 건 아니었지만(재현 확인), 터치 영역이 세로 19px밖에 안
// 돼서(최소 터치 타겟 기준 32px에 크게 못 미침) 실제로 정확히 탭해서
// 바꾸기 어려웠고, 배경도 투명(transparent)이라 "여기 선택할 게
// 있다"는 시각적 신호도 약했음 - 이미 기본값이 채워져 있어 숫자
// 입력창(비어있으면 눈에 띔)과 달리 놓치기 훨씬 쉬운 구조였음.
// 터치영역 확대(패딩) + 옅은 테두리/배경으로 시각적으로 더 눈에
// 띄게 개선.
var SEL = 'width:100%;padding:8px 4px;min-height:32px;border:1px solid #EEE6DC;border-radius:6px;font-size:11px;font-family:inherit;outline:none;background:#fff;color:#282828;cursor:pointer;box-sizing:border-box';

function getPriceVal(el) {
  if(!el) return 0;
  var raw = el.getAttribute('data-raw') || el.value || '0';
  // 2026-08-14: 예전엔 [^0-9]로 숫자 아닌 문자를 다 지웠는데, 이때 마이너스
  // 부호(-)도 같이 사라져서 "-50000"이 "50000"으로 조용히 양수가 됐음
  // (불변조건 점검 중 발견, 선혜님 확인 — 부자재에 "이 항목만 할인" 용도로
  // 마이너스를 실제로 쓰신다고 하심). 앞쪽 마이너스 부호는 보존.
  // 음수를 막아야 하는 필드(폭/높이/커튼단가 등)는 각 호출부에서 이미
  // Math.max(0, ...)로 방어하고 있으므로, 여기서 값을 죽이지 않아도 안전함.
  var m = raw.match(/-?[0-9][0-9]*/);
  return m ? parseInt(m[0]) : 0;
}

const SUPABASE_URL = 'https://sradnglutbzbyyunjyah.supabase.co';
// 2026-09-10(선혜님 지시 - "쌍둥이함수찾아"로 발견): "YYYY년 M월 D일"
// 형태로 날짜를 포맷하는 지역함수 today()가 buildCustomerHTML/
// buildVendorHTML/buildRequestHTML 세 곳에 완전히 동일한 코드로 각자
// 독립 구현되어 있었음 - 날짜 형식을 바꿔야 할 때 한 곳만 고치고
// 나머지를 놓치기 쉬운 구조. 전역 헬퍼로 통일.
// calcRailJa(원단 폭 → 레일 자 수 환산)는 est-calc-rules.js로 옮김(계산 규칙은 그 파일 한 곳에만 둠)
// 2026-09-11(선혜님 지적 - "이 오류가 다음에 또 나올 수도 있니?? 이
// 오류는 심각한거야 돈을 덜 받을 수 있었어"로 재검토 중 발견): 계약금
// 입력창은 "직접 수정했다"는 표시(data-manualEdit)가 없으면 저장할
// 때마다 총액의 50%로 자동 재계산됨 - 결제탭에서 실제 입금액으로 DB만
// 동기화해봐야, 이 견적서를 나중에 다시 열어서(특히 "고객 불러오기"로,
// URL로 여는 경로엔 이미 있었지만 이 경로엔 이 안전장치가 아예 없었음)
// 뭔가 고치고 저장하면 실제 입금액이 다시 50%로 조용히 덮어써질 수
// 있었음 - 실제로 재현 확인된 진짜 재발 위험. 전역 헬퍼로 통일해서
// 앞으로 "견적서를 불러오는" 새 경로가 생겨도 이것만 호출하면 안전하게.
function applyRealDepositToForm(depositAmount) {
  if (!(Number(depositAmount) > 0)) return;
  var depInp = document.getElementById('deposit-input');
  if (!depInp) return;
  // 2026-09-22(선혜님 - "코드 다시 정리하고... 왜 같은 문제가 발생하는지
  // 파악해"로 구조 재설계): 계약금 보호 상태를 manualEdit/userTyped
  // 두 개의 독립된 불리언으로 따로 관리하다가 서로 어긋나는 문제가
  // 반복됐음(오늘 하루 4단계에 걸쳐 재발) - "이 값이 신뢰할 수 있는
  // 실제 값인지, 아직 확정 안 된 추정값인지"라는 하나의 질문으로
  // 통일함. depositSource 값: 'real'(사용자가 직접 입력했거나 실제
  // 결제된 진짜 값 - 절대 자동 재계산 대상 아님) / 'frozen'(예전 견적
  // 스냅샷을 불러온 임시 보호값 - 사용자가 진짜로 편집을 시작하면
  // (unfreezeEstimateIfEditing) 풀려도 됨) / 없음(자동 추정값 - 언제든
  // 자유롭게 재계산 가능). 이 함수가 다루는 값은 전부 "실제 진짜 값"
  // 이므로 항상 'real'로 설정.
  var existingIsReal = depInp.dataset.depositSource === 'real';
  var existingRaw = existingIsReal ? (Number(depInp.dataset.raw) || 0) : 0;
  // 여러 경로(견적서 자체값/고객레벨값/로컬캐시값)가 비동기로 서로
  // 다른 타이밍에 이 함수를 부를 수 있음 - 이미 'real'로 보호된 값보다
  // 작은 값이 나중에 도착해도 다운그레이드하지 않음(보호 안 된 추정값은
  // 언제든 교체 가능).
  if (existingIsReal && Number(depositAmount) < existingRaw) return;
  depInp.value = Number(depositAmount).toLocaleString();
  depInp.dataset.raw = String(depositAmount);
  depInp.dataset.depositSource = 'real';
  // 2026-09-21(선혜님 - "계약금은 100만원 걸었는데 왜 이게 불일치
  // 하지????이거 예전에도 같은 오류 있었잖아" - 화면 캡처로 정확히
  // 재현: 계약금 입력창은 1,000,000원인데 검은 요약박스(총액 카드
  // 안의 "계약금")는 자동계산된 50%가 그대로 남아 서로 다른 값을
  // 보여줌): 이 함수가 입력창(depInp.value)만 갱신하고 요약표시
  // (sum-deposit-disp/sum-balance-disp)는 전혀 안 건드리고 있었음 -
  // 예전엔 그 뒤에 항상 실행되던 applyFrozenBreakdown()이 매번
  // 요약표시를 강제로 다시 맞춰줘서 우연히 안 드러났는데, 오늘
  // "저장된 총액이 화면과 안 맞으면 얼림을 적용 안 함" 안전장치를
  // 추가하면서 그 강제 재적용이 건너뛰어지는 경우가 생겨 결함이
  // 그대로 드러남 - 이 함수 자체에서 요약표시도 함께 정확히 갱신해서,
  // 이후 어떤 함수가 실행되든 안 되든 항상 일치하게 함.
  var grandEl = document.getElementById('sum-total');
  var grand = parseInt((grandEl?.textContent||'0').replace(/[^0-9]/g,''))||0;
  var depDispEl = document.getElementById('sum-deposit-disp');
  if (depDispEl) depDispEl.textContent = Number(depositAmount).toLocaleString()+'원';
  var balDispEl = document.getElementById('sum-balance-disp');
  if (balDispEl) balDispEl.textContent = Math.max(0, grand-Number(depositAmount)).toLocaleString()+'원';
  var balEl2 = document.getElementById('sum-balance');
  if (balEl2) balEl2.textContent = Math.max(0, grand-Number(depositAmount)).toLocaleString()+'원';
}

function formatKoreanDate(d) {
  d = d || new Date();
  return d.getFullYear()+'년 '+(d.getMonth()+1)+'월 '+d.getDate()+'일';
}
// 2026-09-10(선혜님 - "전문업체는 그롷게 안하잖아"로 에러 자동기록을
// 만들려다 발견): 처음엔 새로 만들려고 했으나, 이 파일 아래쪽(약 550번
// 줄)에 이미 reportClientError()라는 훨씬 성숙한 시스템이 있었음(build
// 번호, 로그인한 사용자 role/name까지 포함, unhandledrejection도 커버) -
// 이걸 몰라서 진짜로 쌍둥이를 만들 뻔한 사례. 아래는 그 기존 시스템을
// 그대로 재사용.

// 2026-09-15(선혜님 - "상세주소부분은 상세주소로 동일하게 옮겨져야지"):
// 대시보드(고객 정보)는 주소+상세주소(동/호수)를 항상 하나로 합쳐서
// addr 한 필드로만 저장하는데(dash-customer-add.js 참고), 견적서 앱은
// 주소/상세주소를 완전히 별개의 두 칸으로 다뤄서, 대시보드에서 넘어온
// 고객정보를 불러오면 상세주소 칸이 항상 빈칸으로 뜨는 게 진짜 문제로
// 확인됨(정보가 없어진 건 아니고 이미 주소 칸에 다 있지만, 빈칸을 보고
// 다시 입력하면 중복이 생길 위험). 주소 끝의 "OOO동 OOO호"/"OOO호"류
// 패턴을 감지해서 자동으로 분리 - 패턴이 안 맞으면(애매한 경우) 안전하게
// 원래대로 전체를 기본주소에 두고 상세주소는 비워둠(기존 동작과 동일,
// 억지로 잘못 쪼개지 않음).
// 2026-10-01(선혜님 - 시험다 고객 사례로 발견: "실제 도로명주소를 넣었는데
// 상세주소만 저렇게 보이는거야"): 이 함수("이미 합쳐진 텍스트를 정규식으로
// 추측해서 쪼갠다")는 2026-09-22에 이미 "세 번 재발한 근본 원인"으로 결론나서
// 고객 추가 화면은 다른 방식(openKakaoAddr의 포커스 자동이동)으로 바꿨는데,
// 이 함수를 호출하던 나머지 4곳(est-customer-load.js, est-survey.js,
// dah-estimate.html 2곳)이 그 옛날 방식을 그대로 쓰고 있어서 네 번째로
// 재발함 - 아파트 단지명 등 패턴에 안 맞는 주소를 만나면 도로명주소가
// 통째로 사라지는 정보손실이 있었음. 호출하던 곳 전부를 "쪼개지 않고 전체를
// 그대로 쓰는" 방식으로 고쳐서 이 함수를 호출하는 곳이 없어짐 - 완전히
// 제거함(남겨두면 나중에 또 누가 같은 함정에 가져다 쓸 위험이 있음).

// 2026-09-16(선혜님 - "링크 너가 나한테 준거잖아"): escHtml/getRegionFees는
// shared-common-utils.js로 옮김(대시보드 설명 그대로 "견적서 앱은
// dash-api.js를 안 불러오므로"가 원래 이유였는데, 그 이유 자체가
// 이제 공용파일로 해소됨) - 이 파일의 정의는 삭제.
const SUPABASE_KEY = 'sb_publishable_9nYjQBzwiyausr7-Cd-elw_S9inJlge';

function fetchRegionFeesFromCloud(callback) {
  var xhr = new XMLHttpRequest();
  xhr.open('GET', SUPABASE_URL + '/rest/v1/app_settings?key=eq.region_fees&select=value', true);
  xhr.setRequestHeader('apikey', SUPABASE_KEY);
  // 2026-08-20(선혜님 실제 확인 — 쿠폰이 아예 안 뜨던 문제로 발견): app_settings
  // 테이블의 SELECT는 RLS상 로그인된 사용자만 허용되는데(auth.uid() IS NOT NULL),
  // 이 함수는 Authorization 헤더 자체를 아예 안 보내고 있었음 — 로그인 여부와
  // 무관하게 항상 조회가 거부되고 있었음. 지역요금/거래처목록도 동일 버그.
  xhr.setRequestHeader('Authorization', 'Bearer ' + (typeof getAuthToken === 'function' ? getAuthToken() : SUPABASE_KEY));
  xhr.onload = function() {
    try {
      if (xhr.status === 200) {
        var rows = JSON.parse(xhr.responseText);
        if (rows && rows[0] && rows[0].value) {
          localStorage.setItem('dah_region_fees', JSON.stringify(rows[0].value));
        }
      }
    } catch(e) {}
    if (callback) callback();
  };
  xhr.onerror = function() { if (callback) callback(); };
  xhr.send();
}

// 2026-08-14: 할인 쿠폰 다중선택 기능(선혜님 확인) — 설정에서 마스터가 등록한
// 쿠폰 목록(당일결제5%/마케팅3%/입주10%/재구매5% 등)을 견적서 앱에서 체크박스로
// 보여주기 위해 클라우드에서 조회. 지역출장비/거래처목록과 동일 패턴.
function fetchDiscountCouponsFromCloud(callback) {
  var xhr = new XMLHttpRequest();
  xhr.open('GET', SUPABASE_URL + '/rest/v1/app_settings?key=eq.discount_coupons&select=value', true);
  xhr.setRequestHeader('apikey', SUPABASE_KEY);
  xhr.setRequestHeader('Authorization', 'Bearer ' + (typeof getAuthToken === 'function' ? getAuthToken() : SUPABASE_KEY));
  xhr.onload = function() {
    try {
      if (xhr.status === 200) {
        var rows = JSON.parse(xhr.responseText);
        if (rows && rows[0] && Array.isArray(rows[0].value)) {
          localStorage.setItem('dah_discount_coupons', JSON.stringify(rows[0].value));
          if (typeof renderCouponList === 'function') renderCouponList();
        }
      }
    } catch(e) {}
    if (callback) callback();
  };
  xhr.onerror = function() { if (callback) callback(); };
  xhr.send();
}
// 접힌 단추에 지금 고른 할인을 보여 줌(금액 계산은 calcTotal 이 그대로 함)
function dahUpdateCouponSummary() {
  var box = document.getElementById('coupon-box');
  var sum = document.getElementById('coupon-summary');
  if (!box || !sum) return;
  var all = document.querySelectorAll('.coupon-check');
  var checked = /** @type {HTMLInputElement[]} */ (Array.from(document.querySelectorAll('.coupon-check:checked')));
  var names = checked.map(function (cb) {
    return (cb.dataset.name || '') + ' ' + (cb.dataset.value || '') + (cb.dataset.type === 'pct' ? '%' : '원');
  });
  box.style.display = all.length ? '' : 'none';
  sum.textContent = names.length ? names.join(', ') : '할인 선택';
  sum.classList.toggle('is-on', names.length > 0);
}
document.addEventListener('click', function (e) {
  var box = document.getElementById('coupon-box');
  if (box && box.hasAttribute('open') && e.target instanceof Node && !box.contains(e.target)) box.removeAttribute('open');
});
function renderCouponList() {
  var wrap = document.getElementById('coupon-list');
  if (!wrap) return;
  // 2026-09-06(선혜님 지적 - "할인 쿠폰이 적용이 되었다가 안됐다가 하는데
  // 그때그때 달라"로 발견, 실제 재현 성공): renderCouponList가 최소 2번
  // 호출됨(로컬캐시로 즉시 1차 렌더링 → 서버에서 최신 쿠폰목록 도착 후
  // 2차 재렌더링) - 이 두 렌더링 사이의 시간(느린 네트워크일수록 길어짐)
  // 동안 사용자가 쿠폰 체크박스를 눌렀다면, 재렌더링이 체크박스를 통째로
  // 새로 만들면서 방금 체크한 상태가 조용히 사라지고 있었음. 재네더링
  // 직전에 현재 체크되어 있던 쿠폰 id들을 기억해뒀다가, 새로 그린 뒤
  // 그대로 복원함.
  var previouslyChecked = {};
  wrap.querySelectorAll('.coupon-check:checked').forEach(function(cb) { previouslyChecked[cb.dataset.id] = true; });
  var coupons = [];
  try { coupons = JSON.parse(localStorage.getItem('dah_discount_coupons') || '[]'); } catch(e) {}
  // 2026-08-14: 쿠폰 기간(시작일/종료일) 필터링 - 설정화면에서 기간만료
  // 쿠폰을 자동삭제하지만, 그 사이(마스터가 설정을 아직 안 연 시점)
  // 스태프가 견적서 앱을 먼저 열 수도 있으므로 여기서도 한 번 더 방어.
  // 아직 시작 안 됐거나(startDate가 미래) 이미 끝난(endDate가 과거) 쿠폰은
  // 체크박스 목록에서 아예 안 보이게 함.
  var todayStr = dahLocalYmd(); // 2026-11-12(N-137 ⑩)
  coupons = coupons.filter(function(c) {
    if (c.startDate && c.startDate > todayStr) return false;
    if (c.endDate && c.endDate < todayStr) return false;
    return true;
  });
  wrap.innerHTML = '';
  coupons.forEach(function(c) {
    var label = document.createElement('label');
    label.className = 'coupon-row';
    var cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.className = 'coupon-check';
    cb.dataset.id = c.id;
    cb.dataset.name = c.name;
    cb.dataset.type = c.type;
    cb.dataset.value = c.value;
    cb.checked = !!previouslyChecked[c.id];
    cb.onchange = function() {
      // 2026-08-14: 쿠폰을 해제해서 금액이 바뀌면 안내 토스트 표시(선혜님 요청).
      // 체크 해제(할인 제거) 시에만 - 체크(할인 추가)는 이미 화면 금액이
      // 바로 줄어드는 걸로 충분히 보이니 안내가 불필요.
      var wasUnchecked = !cb.checked;
      var beforeText = document.getElementById('sum-total')?.textContent || '';
      calcTotal();
      if (wasUnchecked) {
        var afterText = document.getElementById('sum-total')?.textContent || '';
        if (beforeText && afterText && beforeText !== afterText && typeof showToast === 'function') {
          showToast(cb.dataset.name + ' 쿠폰이 해제되어 금액이 ' + beforeText + ' → ' + afterText + '로 변경됐어요');
        }
      }
    };
    var span = document.createElement('span');
    span.textContent = c.name + ' ' + c.value + (c.type === 'pct' ? '%' : '원');
    label.appendChild(cb); label.appendChild(span);
    wrap.appendChild(label);
  });
  // 위에서 cb.checked를 프로그래밍적으로 설정한 건 onchange 이벤트가
  // 자동으로 발생하지 않으므로, 체크 상태를 복원한 경우 금액도 최신
  // 상태로 맞춰지도록 명시적으로 재계산.
  if (Object.keys(previouslyChecked).length > 0 && typeof calcTotal === 'function') calcTotal();
  dahUpdateCouponSummary();
}
// 2026-08-14: 불러오기(견적서앱에서열기/열어서수정/복사) 시 저장된
// applied_discounts를 정확히 복원 — 쿠폰목록이 클라우드에서 아직 로딩중일
// 수 있어(비동기) 체크박스가 없으면 잠깐 대기했다 재시도.
function restoreAppliedDiscounts(applied, attempt, onComplete) {
  // 2026-09-04(선혜님 지시 - "다시보기 속도 개선 바로 하자"): 이 함수가
  // 끝나는 시점(재시도 완료 또는 애초에 쿠폰이 없어 즉시 끝나는 경우)을
  // 호출부가 알 수 있도록 완료 콜백을 추가 - 아래 다시보기(autoDoc) 흐름이
  // 항상 최악의 경우(8초)만큼 고정으로 기다리는 대신, 실제로 끝나는
  // 즉시 다음 단계로 넘어갈 수 있게 함.
  // N-210: 끝자리 처리 복원(저장 안 된 옛 견적·새 견적은 기본 '1,000원 단위 절사')
  var truncSel = /** @type {HTMLSelectElement|null} */ (document.getElementById('trunc-mode'));
  if (truncSel) truncSel.value = (applied && (applied.truncMode === 'h' || applied.truncMode === 'none')) ? applied.truncMode : 'k';
  if (!applied) { if (typeof onComplete === 'function') onComplete(); return; }
  attempt = attempt || 0;
  var wrap = document.getElementById('coupon-list');
  var coupons = (applied.coupons || []);
  var saveBtn = document.getElementById('btn-save-estimate');
  if (coupons.length > 0 && (!wrap || wrap.children.length === 0)) {
    // 2026-08-29(선혜님 지적 - "저장을 해도 할인이 빠진다"로 재점검):
    // 기존 10회x300ms(최대 3초) 재시도는 네트워크가 느리면 부족할 수
    // 있음 - 쿠폰목록 클라우드 조회가 3초 안에 안 끝나면 복원 자체가
    // 포기되고 "쿠폰이 삭제된 것"처럼 취급돼서 직접입력으로 강제 대체
    // 되거나 경고만 뜨고 반영이 안 됨. 20회x400ms(최대 8초)로 여유를 늘림.
    if (attempt < 20) {
      // 2026-09-04(선혜님 지적 - "시험도 할인 쿠폰 또 빠지네"로 재확인,
      // 실제 DB 데이터로 재현 성공): 재시도(최대 8초)가 아직 안 끝난
      // 상태에서 사용자가 저장 버튼을 누르면, calcTotal()이 아직 "쿠폰
      // 복원 완료 후" 상태로 재실행되기 전이라 window._estEditState.lastAppliedDiscounts
      // 가 여전히 빈 상태({coupons:[]})로 남아있고, 그 빈 상태 그대로
      // 저장돼서 쿠폰 정보가 통째로 사라짐(실제 DB에서 applied_discounts
      // 가 빈 배열로 저장된 것 확인) - 복원 중엔 저장 버튼을 잠시
      // 비활성화해서 이 레이스컨디션을 원천 차단.
      if (saveBtn) { saveBtn.disabled = true; saveBtn.style.opacity = '0.5'; saveBtn.title = '쿠폰 정보를 불러오는 중이에요. 잠시만 기다려주세요.'; }
      setTimeout(function(){ restoreAppliedDiscounts(applied, attempt+1, onComplete); }, 400);
      return;
    }
  }
  if (saveBtn) { saveBtn.disabled = false; saveBtn.style.opacity = ''; saveBtn.title = ''; }
  // 2026-08-14: 저장 당시 적용됐던 쿠폰이 그 사이 설정에서 삭제되거나
  // 2026-08-14: 쿠폰이 "삭제"만이 아니라 "값만 수정"(예: 재구매 5%→7%)돼도
  // 똑같이 조용히 다른 금액으로 재계산되던 문제 확인(재현: 5%/10,000원 할인
  // 이었던 190,000원 견적서가 7%로 수정 후 열면 186,000원으로 바뀜). id만
  // 보고 매칭하면 값이 바뀐 것도 "성공"으로 오인하므로, type/value까지
  // 저장 당시와 정확히 같아야만 매칭 성공으로 보고, 하나라도 다르면
  // 삭제된 경우와 동일하게 "사라진 쿠폰"으로 취급해 저장 당시 금액을 보존.
  var missingAmount = 0;
  coupons.forEach(function(c) {
    var cb = wrap ? wrap.querySelector('.coupon-check[data-id="'+c.id+'"]') : null;
    var valueMatches = cb && cb.dataset.type === c.type && parseFloat(cb.dataset.value) === parseFloat(c.value);
    if (cb && valueMatches) {
      cb.checked = true;
    } else {
      missingAmount += (c.amount || 0);
    }
  });
  if (applied.manual) {
    var dt = document.getElementById('discount-type');
    var di = document.getElementById('discount');
    if (dt) dt.value = applied.manual.type;
    if (di) di.value = applied.manual.value;
  }
  if (missingAmount > 0) {
    var dt2 = document.getElementById('discount-type');
    var di2 = document.getElementById('discount');
    var existing = di2 ? (parseFloat(di2.value) || 0) : 0;
    if (existing === 0 && dt2 && di2) {
      // 직접입력이 비어있으면 사라진 쿠폰 금액을 그대로 채움
      dt2.value = 'won';
      di2.value = missingAmount;
      if (typeof showToast === 'function') showToast('⚠️ 저장 당시 적용됐던 쿠폰 중 일부가 삭제/변경되어, 그 금액(' + missingAmount.toLocaleString() + '원)을 직접입력으로 대신 채워뒀어요. 확인해주세요.');
    } else if (typeof showToast === 'function') {
      // 직접입력이 이미 다른 용도로 쓰이고 있으면 자동으로 합치지 않고 경고만
      showToast('⚠️ 저장 당시 적용됐던 쿠폰 중 일부(' + missingAmount.toLocaleString() + '원 상당)가 삭제/변경되어 반영이 안 됐어요. 금액을 확인해주세요.');
    }
  }
  if (typeof calcTotal === 'function') calcTotal();
  if (typeof onComplete === 'function') onComplete();
}

// 2026-08-10: 거래처 목록도 견적서 앱은 대시보드 설정탭에서 추가한 최신
// 목록을 전혀 못 보고 있었음 - dah-estimate.html의 <datalist id="vendor-list">가
// HTML에 하드코딩된 예전 목록만 쓰고 있어서, 설정탭에서 새 거래처를 추가해도
// 견적서 앱 자동완성엔 안 뜨는 문제 발견(선혜님 확인 요청으로 재검토 중 발견 —
// 실제로 Supabase엔 "다단다"가 있는데 견적서 앱 하드코딩 목록엔 없었음).
function fetchVendorListFromCloud(callback) {
  var xhr = new XMLHttpRequest();
  xhr.open('GET', SUPABASE_URL + '/rest/v1/app_settings?key=eq.vendor_list&select=value', true);
  xhr.setRequestHeader('apikey', SUPABASE_KEY);
  xhr.setRequestHeader('Authorization', 'Bearer ' + (typeof getAuthToken === 'function' ? getAuthToken() : SUPABASE_KEY));
  xhr.onload = function() {
    try {
      if (xhr.status === 200) {
        var rows = JSON.parse(xhr.responseText);
        if (rows && rows[0] && Array.isArray(rows[0].value)) {
          // 2026-08-26: datalist(이름 자동완성)용으로만 쓰던 걸, 카테고리/연락처까지
          // 포함한 원본 그대로도 보관 - printRequest()에서 '실측·시공' 담당 거래처의
          // 연락처를 자동으로 채우는 데 사용.
          window._dahVendorListRaw = rows[0].value;
          var dl = document.getElementById('vendor-list');
          if (dl) {
            dl.innerHTML = '';
            rows[0].value.forEach(function(v) {
              var name = (typeof v === 'string') ? v : v.name;
              if (!name) return;
              var opt = document.createElement('option');
              opt.value = name;
              dl.appendChild(opt);
            });
          }
          // 2026-12-02 N-239: 원단 전용 자동완성(fabric-vendor-list)도 DB의 '원단' 거래처로 채움(HTML 글자 목록은 DB를 못 받을 때의 예비) — 비콘·DPI처럼 HTML에 안 적힌 새 거래처가 안 뜨던 재발 방지
          try {
            var fdl = document.getElementById('fabric-vendor-list');
            var fabNames = rows[0].value.filter(function(v){ return v && typeof v === 'object' && Array.isArray(v.categories) && v.categories.indexOf('fabric') >= 0 && v.name; }).map(function(v){ return v.name; });
            if (fdl && fabNames.length) {
              fdl.innerHTML = '';
              fabNames.forEach(function(n){ var o = document.createElement('option'); o.value = n; fdl.appendChild(o); });
            }
          } catch (eFab) {}
          // 2026-09-09: 거래처 목록이 방금 로드/갱신됐으니, 블라인드
          // 거래처 필수선택 드롭다운들도 최신 목록으로 채움.
          if (typeof refreshBlindVendorOptions === 'function') refreshBlindVendorOptions();
        }
      }
    } catch(e) {}
    if (callback) callback();
  };
  xhr.onerror = function() { if (callback) callback(); };
  xhr.send();
}

// 구글드라이브 자동저장 웹훅 (배포 후 URL 채워넣을 예정)
var DRIVE_WEBHOOK_URL = 'https://script.google.com/macros/s/AKfycbyyNG-Y6sABngKqk2ttfXUK_LIrQtyqiLLaaEvUnhWs3Yn4YqFtsGTVoug7EQAbig6OgQ/exec';

// 거래처명 -> 카테고리 매핑 (발주서를 어느 폴더에 저장할지 결정)
var VENDOR_CATEGORY_MAP = {
  '캔가공소': '제작',
  '디테라': '원단', '아이엔티': '원단', '예원': '원단', '크바드라트': '원단',
  '이지패브릭': '원단', '리더스': '원단', '유니밋': '원단', '지오데코': '원단',
  '윈텍': '블라인드', '덱스터': '블라인드', '헌터더글라스': '블라인드',
  '솜피': '전동',
  '목성': '레일외 부자재'
};
function vendorCategory(vendor) {
  if (VENDOR_CATEGORY_MAP[vendor]) return VENDOR_CATEGORY_MAP[vendor];
  // 2026-12-02 N-239: 거래처 관리(DB)에서 새로 넣은 거래처(비콘·DPI 등)는 위 글자 표에 없어도 DB의 종류로 폴더를 정함(없으면 '기타')
  try {
    var raw = Array.isArray(window._dahVendorListRaw) ? window._dahVendorListRaw : [];
    var hit = raw.find(function(v){ return v && v.name === vendor && Array.isArray(v.categories); });
    if (hit) {
      if (hit.categories.indexOf('fabric') >= 0) return '원단';
      if (hit.categories.indexOf('blind') >= 0) return '블라인드';
      if (hit.categories.indexOf('production') >= 0) return '제작';
    }
  } catch (e) {}
  return '기타';
}

// 2026-09-04(선혜님 지시 - "1번(발주서→발주현황판 자동연결) 먼저 하자"):
// 지금까지 견적서 앱에서 "발주서(거래처별)" 문서를 만드는 것과, 대시보드의
// "발주 현황판"(품목 카테고리별로 완료/거래처/날짜를 기록하는 곳)이 완전히
// 분리되어 있었음 - 발주서를 만들어 실제로 거래처에 보내도, 대시보드에 가서
// 똑같은 내용을 수동으로 또 체크해야 하는 이중 작업이었음(선혜님께 "전문업체라면
// 만족스러울까"라는 질문에 정직하게 확인해서 발견한 gap). 발주서 생성이 성공하면
// 그 안의 각 항목(orderCategory: fabric/material/blind/production)과 거래처명을
// 모아서, customers.order_status(jsonb)를 자동으로 갱신함 - 기존 다른 카테고리
// (예: install)를 실수로 지우지 않도록 먼저 현재 값을 읽어와 병합한 뒤 저장.
// 2026-09-09(선혜님 지시 - "실측/시공/발주가 다 따로 되어있다"는 지적으로
// "업무처리" 통합 탭을 만들기로 함): order_status(GET→병합→PATCH) 로직을
// 범용 헬퍼로 분리 - 발주(fabric/production/material/blind)뿐 아니라
// 실측(measure)/시공(install)도 이 하나의 함수로 기록하도록 함. 지금까지
// order_status에는 발주 카테고리만 기록되고, 실측/시공 완료 여부는 전혀
// 추적이 안 되고 있었음(printRequest 성공시 이 함수를 부르는 곳 자체가
// 없었음) - "업무처리" 탭에서 셋 다의 진행상태를 보여주려면 이 공백부터
// 메워야 함.
// 2026-09-09(선혜님 지시 - "커튼은 무조건 제작을 해애해 담만 가공소는
// 차 후에 바꿀 수 있어"로, 가공소를 항목별 체크박스 없이 자동 적용하기로
// 결정): 등록된 production(가공소) 카테고리 거래처가 정확히 1곳이면
// 자동으로 그 이름을 반환 - 이 값이 있으면 모든 커튼에 무조건 적용됨.
// 나중에 2곳 이상 등록되면(설치업체 자동선택과 같은 패턴) 빈 문자열을
// 반환해서, 그때부터는 선택 UI가 필요하다는 신호가 됨.
function getAutoProductionVendorName() {
  if (!Array.isArray(window._dahVendorListRaw)) return '';
  var prodVendors = window._dahVendorListRaw.filter(function(v) {
    return v && Array.isArray(v.categories) && v.categories.indexOf('production') >= 0;
  });
  return prodVendors.length === 1 ? (prodVendors[0].name || '') : '';
}
// 2026-09-17(GitHub Issue #5 - "다음 세션 작업" 2026-09-09 확정 설계 구현):
// 레일/부자재(예: 목성)도 가공소와 동일한 패턴으로 자동배정 - 등록된
// material 카테고리 거래처가 1곳뿐이면 자동, 2곳 이상이면 그때부터
// 선택 UI 필요(선혜님 확인).
function getAutoMaterialVendorName() {
  if (!Array.isArray(window._dahVendorListRaw)) return '';
  var materialVendors = window._dahVendorListRaw.filter(function(v) {
    return v && Array.isArray(v.categories) && v.categories.indexOf('material') >= 0;
  });
  return materialVendors.length === 1 ? (materialVendors[0].name || '') : '';
}
// 2026-09-18(선혜님 - "견적서 다 정리했는데 저장이 안되는데..."로 시작한
// 침구 관련 재점검, 그 다음 "침구 러그는 결제가 50%가 아니라 100%
// 결제로 해야하는데"로 발견): 커튼/블라인드 품목이 실제로 있는지
// 판단하는 로직이 est-save.js(실측/시공 예정일 검증)에만 있었는데,
// 계약금 자동계산(est-product-calc.js)에도 똑같이 필요해져서 공용
// 함수로 뽑음 - 기본으로 자동생성되는 빈 커튼 행(사이즈/단가가 전부
// 빈 상태)은 "진짜 품목 있음"으로 안 침. 두 파일이 각자 이 로직을
// 따로 구현하면 나중에 어긋날 위험이 있어 여기 한 곳으로 통일.
function hasCurtainOrBlindItem() {
  return Array.from(document.querySelectorAll('#curtain-body tr')).some(function(r) {
    return (r.querySelector('.mw')?.value || '').trim() !== '' || (r.querySelector('.mh')?.value || '').trim() !== '' || getPriceVal(r.querySelector('.cprice')) > 0;
  }) || Array.from(document.querySelectorAll('#blind-body tr')).some(function(r) {
    return (r.querySelector('.mw')?.value || '').trim() !== '' || (r.querySelector('.mh')?.value || '').trim() !== '' || getPriceVal(r.querySelector('.blind-price')) > 0;
  });
}
// 2026-09-11(선혜님 확인 - "우리는 거의 모든 제품이 형상가공 들어가기
// 때문에 기본이 O 야"): 캔가공소 거래처 설정에 등록해둔 기본값을 따름 -
// 명시적으로 false로 등록해두지 않았으면(대부분의 경우) 기본 O.
function getDefaultShapeProcessChecked() {
  if (Array.isArray(window._dahVendorListRaw)) {
    var prodVendors = window._dahVendorListRaw.filter(function(v) {
      return v && Array.isArray(v.categories) && v.categories.indexOf('production') >= 0;
    });
    if (prodVendors.length === 1 && prodVendors[0].defaultShapeProcess === false) return false;
  }
  return true;
}
// 2026-09-09(선혜님 지시 - "업무처리" 통합탭 마지막 단계): 현재 고객의
// order_status를 조회하는 전용 헬퍼 - 업무처리 카드가 실측/발주/시공
// 각각의 완료 여부를 보여줄 때 사용.
// 2026-09-09(업무처리 통합탭 마지막 단계): 발주/실측/시공 세 카드의
// 진행상태를 order_status 기준으로 채움. 발주는 4개 카테고리
// (fabric/production/material/blind) 중 완료된 것 개수로 표시 -
// 사용자가 커튼만 있는지 블라인드만 있는지에 따라 필요한 카테고리
// 수가 다르므로, "전부 완료"보다는 "몇 건 완료"가 더 정직한 표현.
function renderWorkStatusCards() {
  if (typeof getCustomerOrderStatus !== 'function') return;
  getCustomerOrderStatus(function(status) {
    var orderEl = document.getElementById('work-order-status');
    var measureEl = document.getElementById('work-measure-status');
    var installEl = document.getElementById('work-install-status');

    if (orderEl) {
      var orderCats = dahOrderKeys().filter(function(c){ return status[c] && status[c].done; });
      if (orderCats.length > 0) {
        orderEl.textContent = orderCats.length + '건 완료';
        orderEl.style.color = '#2F6690';
      } else {
        orderEl.textContent = '아직 없음';
      }
    }
    [['measure', measureEl], ['install', installEl]].forEach(function(pair){
      var key = pair[0], el = pair[1];
      if (!el) return;
      if (status[key] && status[key].done) {
        el.textContent = (status[key].orderDate || '완료') + ' 완료';
        el.style.color = '#2F6690';
      } else {
        el.textContent = '아직 없음';
      }
    });
  });
}

function getCustomerOrderStatus(callback) {
  // 2026-11-05(N-111②): 느린 망에서는 est-save.js(_estEditState 정의)가 이 함수보다 늦게 도착할 수 있음 → 없으면 조용히 건너뜀
  var _st = window._estEditState;
  if (!_st || !_st.estSaveCustomerId || typeof SUPABASE_URL === 'undefined') { callback({}); return; }
  try {
    var xhr = new XMLHttpRequest();
    xhr.open('GET', SUPABASE_URL + '/rest/v1/customers?id=eq.' + encodeURIComponent(window._estEditState.estSaveCustomerId) + '&select=order_status,updated_at', true);
    xhr.setRequestHeader('apikey', SUPABASE_KEY);
    xhr.setRequestHeader('Authorization', 'Bearer ' + (typeof getAuthToken === 'function' ? getAuthToken() : SUPABASE_KEY));
    xhr.onload = function() {
      try {
        var rows = JSON.parse(xhr.responseText);
        callback((rows[0] && rows[0].order_status) || {});
      } catch (e) { callback({}); }
    };
    xhr.onerror = function() { callback({}); };
    xhr.send();
  } catch (e) { callback({}); }
}

// 2026-10-25 전수표 T-01: 읽을 때 수정 시각(updated_at)도 가져와 PATCH 조건에 넣음(그 사이 다른 기기가 저장했으면 0건 → 다시 읽어 합쳐 1회 재시도).
// 예전엔 select에 updated_at이 없어 잠금값이 항상 비어 있었고, 조건 없이 덮어썼음.
// 2026-12-12 N-327(독립 검수): 저장이 서버에서 거절·실패하거나 서버 조회가 실패해도 화면에 아무 말이 없던 문제 — 이제 실패를 화면에 알리고 오류를 기록한다.
//  onDone(ok)는 서버가 저장을 받았을 때 true, 실패·건너뜀(고객 번호 없음 등)이면 false로 딱 한 번 부른다(발주완료 단추가 '완료 처리됨'을 응답 뒤에 띄우는 데 씀).
//  저장 직전 서버 조회(GET)가 정상(200대·행 1개)이 아니면 잠금 없이 덮어쓰지 않도록 저장 요청을 보내지 않는다.
function updateOrderStatus(updates, triesLeft, snapPatch, onDone) {
  if (triesLeft === undefined) triesLeft = 1;
  var _finDone = false;
  var _fin = function(ok) { if (_finDone) return; _finDone = true; try { if (typeof onDone === 'function') onDone(!!ok); } catch (eFin) {} };
  var _fail = function(msg, why) {
    try { if (typeof showToast === 'function') showToast(msg); } catch (eT) {}
    try { typeof reportClientError==='function' && reportClientError('발주 기록 저장 실패: ' + why); } catch (eR) {}
    _fin(false);
  };
  var MSG_GET = '⚠️ 서버 기록을 읽지 못해 저장하지 않았어요 — 잠시 뒤 다시 눌러 주세요(발주서 화면 값은 그대로예요)';
  var MSG_PATCH = '⚠️ 저장이 서버에 반영되지 않았어요 — 잠시 뒤 다시 눌러 주세요(발주서 화면 값은 그대로예요)';
  // 2026-11-28(N-231): 의뢰서에서 고친 내용만 저장할 땐 발주 상태(updates)가 비어 있고 snapPatch만 있음 — 그 경우도 저장함
  if (!updates || (Object.keys(updates).length === 0 && !snapPatch)) { _fin(true); return; }
  // 2026-11-15(N-159 ⑨): 고객이 아직 저장 전이라 고객 번호가 없으면 예전엔 아무 말 없이 건너뛰어, 발주서를 처리했는데 업무 현황판에는 기록이 안 남았음 → 이유를 알려 줌
  if (!window._estEditState.estSaveCustomerId) {
    if (typeof showToast === 'function') showToast('⚠️ 고객이 아직 저장되지 않아 업무 현황판에 발주 기록이 안 남았어요 — 견적서를 먼저 저장한 뒤 다시 눌러 주세요');
    _fin(false);
    return;
  }
  if (typeof SUPABASE_URL === 'undefined') { _fin(false); return; }
  try {
    var xhrGet = new XMLHttpRequest();
    xhrGet.open('GET', SUPABASE_URL + '/rest/v1/customers?id=eq.' + encodeURIComponent(window._estEditState.estSaveCustomerId) + '&select=order_status,updated_at', true);
    xhrGet.setRequestHeader('apikey', SUPABASE_KEY);
    xhrGet.setRequestHeader('Authorization', 'Bearer ' + (typeof getAuthToken === 'function' ? getAuthToken() : SUPABASE_KEY));
    xhrGet.timeout = 15000;
    xhrGet.ontimeout = function() { _fail(MSG_GET, '조회 시간 초과'); };
    xhrGet.onload = function() {
      var current = {};
      var lockBefore = null;
      var rows = null;
      try { rows = JSON.parse(xhrGet.responseText); } catch (e) { rows = null; }
      // N-327: 조회가 정상(200대·행 1개)이 아니면 잠금 없이 order_status를 통째로 덮을 수 있으므로 저장하지 않는다
      if (xhrGet.status < 200 || xhrGet.status >= 300 || !Array.isArray(rows) || rows.length !== 1) { _fail(MSG_GET, '조회 응답 이상(' + xhrGet.status + ')'); return; }
      try {
        if (rows[0] && rows[0].order_status) current = rows[0].order_status;
        if (rows[0] && rows[0].updated_at) lockBefore = rows[0].updated_at;
      } catch (e) {}
      Object.keys(updates).forEach(function(cat){
        if (current[cat] && typeof current[cat] === 'object' && current[cat].dueDate) {
          updates[cat].dueDate = current[cat].dueDate;
        }
      });
      // 2026-11-15(N-159 ⑨): 이미 '완료'로 기록된 발주를 다시 처리해도 처음 발주일을 지우지 않음(발주 경과일·시공 준비 판단이 틀어지는 것 방지). 거래처 등 나머지는 최신으로 갱신.
      var keptDates = [];
      var ORDER_CATS = dahOrderMap('statusName'); // 2026-11-15 N-165 P3
      Object.keys(updates).forEach(function(cat){
        var cur = current[cat];
        if (ORDER_CATS[cat] && cur && typeof cur === 'object' && cur.done && cur.orderDate && updates[cat] && updates[cat].done && updates[cat].orderDate && updates[cat].orderDate !== cur.orderDate) {
          keptDates.push(ORDER_CATS[cat] + ' ' + cur.orderDate);
          updates[cat].orderDate = cur.orderDate;
        }
      });
      var merged = Object.assign({}, current, updates);
      // 2026-11-28 N-223 1단계: 발주 당시 값(orderSnap)은 카테고리 객체 안이 아니라 맨 위 별도 키에 둠(카테고리 객체는 대시보드·인쇄가 통째로 덮어써서 안에 두면 사라짐).
      // 서버에서 방금 읽은 current.orderSnap에 합쳐서 다른 기기가 남긴 기록을 지우지 않음. 기록 실패는 발주 흐름을 막지 않음.
      try {
        if (snapPatch && typeof dahMergeOrderSnap === 'function') merged.orderSnap = dahMergeOrderSnap(current, snapPatch, new Date());
      } catch (eSnap) { typeof reportClientError==='function' && reportClientError('발주 당시 값 기록 실패: ' + (eSnap && eSnap.message || eSnap)); }
      try {
        var xhrPatch = new XMLHttpRequest();
        xhrPatch.open('PATCH', SUPABASE_URL + '/rest/v1/customers?id=eq.' + encodeURIComponent(window._estEditState.estSaveCustomerId) + (lockBefore ? '&updated_at=eq.' + encodeURIComponent(lockBefore) : ''), true);
        xhrPatch.setRequestHeader('apikey', SUPABASE_KEY);
        xhrPatch.setRequestHeader('Authorization', 'Bearer ' + (typeof getAuthToken === 'function' ? getAuthToken() : SUPABASE_KEY));
        xhrPatch.setRequestHeader('Content-Type', 'application/json');
        xhrPatch.setRequestHeader('Prefer', 'return=representation');
        xhrPatch.timeout = 20000;
        xhrPatch.ontimeout = function() { _fail(MSG_PATCH, '저장 시간 초과'); };
        xhrPatch.onerror = function() { _fail(MSG_PATCH, '저장 네트워크 오류'); };
        xhrPatch.onload = function() {
          if (xhrPatch.status >= 300) { _fail(MSG_PATCH, '저장 응답 ' + xhrPatch.status); return; } // N-327: 서버가 거절하면 조용히 넘어가지 않고 알린다
          // 0건 반영(그 사이 다른 기기가 먼저 저장): 다시 읽어 합쳐 1회 재시도
          try {
            if (lockBefore && xhrPatch.status < 300 && JSON.parse(xhrPatch.responseText || '[]').length === 0) {
              if (triesLeft > 0) { updateOrderStatus(updates, triesLeft - 1, snapPatch, onDone); return; }
              typeof reportClientError==='function' && reportClientError('업무현황 자동갱신 충돌(재시도 후에도 0건)');
              if (typeof showToast === 'function') showToast('⚠️ 업무 현황판 발주 기록이 다른 곳에서 동시에 바뀌어 저장되지 않았어요 — 대시보드에서 확인해주세요');
              _fin(false);
              return;
            }
          } catch (eZero) { /* 응답 해석 실패는 아래 기존 흐름으로 */ }
          // 이 갱신도 고객 수정 시각(잠금값)을 바꾸므로 공용 장부에 기록(shared-optimistic-lock.js) - 안 하면 열려 있는 대시보드가 가짜 충돌을 냄
          try {
            var patched = JSON.parse(xhrPatch.responseText);
            if (xhrPatch.status < 300 && patched && patched[0] && patched[0].updated_at && typeof recordSelfLockAdvance === 'function') {
              recordSelfLockAdvance(window._estEditState.estSaveCustomerId, lockBefore, patched[0].updated_at, null);
            }
          } catch (eLedger) { /* 기록 실패는 흐름에 영향 없게 */ }
          if (xhrPatch.status < 300 && typeof showToast === 'function') {
            showToast(keptDates.length ? ('📋 이미 발주 기록이 있어요(' + keptDates.join(', ') + ') — 발주일은 그대로 두고 거래처만 갱신했어요') : '📋 업무 현황판에도 자동으로 기록됐어요');
          }
          _fin(true);
        };
        xhrPatch.send(JSON.stringify({ order_status: merged }));
      } catch (e) { console.warn('현황 자동갱신 실패:', e); typeof reportClientError==='function' && reportClientError('업무현황 자동갱신 실패: ' + (e && e.message || e), e && e.stack); _fail(MSG_PATCH, '저장 요청 만들기 예외'); }
    };
    xhrGet.onerror = function() { console.warn('현황 자동갱신 실패(조회 실패)'); typeof reportClientError==='function' && reportClientError('업무현황 자동갱신 실패(조회)'); _fail(MSG_GET, '조회 네트워크 오류'); };
    xhrGet.send();
  } catch (e) { console.warn('현황 자동갱신 실패:', e); typeof reportClientError==='function' && reportClientError('업무현황 자동갱신 실패: ' + (e && e.message || e), e && e.stack); _fail(MSG_GET, '조회 요청 예외'); }
}
function updateOrderStatusFromVendorGroups(groups, extraSnapPatch, onDone) {
  var todayISO = dahLocalYmd(); // 2026-11-12(N-137 ⑩): 발주일이 한국시간 0~9시에 하루 전으로 저장되던 문제
  var updates = {};
  // 2026-09-10(전문업체 관점 종합 시뮬레이션으로 발견): 같은 발주
  // 종류(orderCategory)에 거래처가 여러 곳이면(예: 블라인드를 윈텍+
  // 덱스터 두 곳에 나눠 발주), 마지막 거래처가 이전 거래처 정보를
  // 그대로 덮어써서 먼저 처리된 거래처 정보가 조용히 사라지고 있었음 -
  // 실제 발주서 문서(구글드라이브)는 거래처별로 전부 정확히 저장되고
  // 있었지만, 이 요약 정보(order_status)만 부정확했음. vendor를 배열로
  // 모아서 전부 남기도록 수정.
  Object.keys(groups).forEach(function(vendor){
    // 2026-09-11(선혜님이 오늘 발주서 카테고리 전부 노출되도록 바꾸면서
    // 새로 생긴 위험 - 발견해서 미리 막음): 거래처를 아직 안 정한
    // "미지정(원단)" 같은 항목도 인쇄/PDF저장을 누르면 여기 걸려서
    // "발주 완료"로 잘못 체크될 뻔했음. 예전엔 정확히 "미지정" 문자열만
    // 걸렀는데 이제 "미지정(원단)"/"미지정(레일)" 등으로 이름이 바뀌어서
    // 이 필터를 그대로 두면 통과해버림 - 접두어로 검사하도록 수정.
    if (vendor === '미지정' || vendor.indexOf('미지정(') === 0) return;
    (groups[vendor] || []).forEach(function(item){
      var cat = item.orderCategory;
      if (!cat) return;
      if (!updates[cat]) updates[cat] = { done: true, vendors: [], orderDate: todayISO };
      if (updates[cat].vendors.indexOf(vendor) < 0) updates[cat].vendors.push(vendor);
    });
  });
  // vendor(단일, 예전 형식과의 호환) 필드도 함께 채워서 기존 코드가
  // 안 깨지게 함 - 여러 곳이면 쉼표로 이어붙임.
  Object.keys(updates).forEach(function(cat){
    updates[cat].vendor = updates[cat].vendors.join(', ');
  });
  var snapPatch = null;
  try { snapPatch = dahBuildOrderSnapPatch(groups, Object.keys(updates)); } catch (eBuild) { typeof reportClientError==='function' && reportClientError('발주 당시 값 만들기 실패: ' + (eBuild && eBuild.message || eBuild)); }
  if (extraSnapPatch && extraSnapPatch.infoCells) { // 2026-12-12 N-328 안1: 발주서에서 고친 원단정보를 발주 기록 줄(i)에 반영(맞는 줄을 확실히 알 때만)
    try { dahApplyEditedFabricInfo(snapPatch, extraSnapPatch.infoCells); } catch (eInfo) { typeof reportClientError==='function' && reportClientError('원단정보 발주 기록 반영 실패: ' + (eInfo && eInfo.message || eInfo)); }
    extraSnapPatch = Object.assign({}, extraSnapPatch); delete extraSnapPatch.infoCells;
  }
  if (extraSnapPatch) snapPatch = Object.assign({}, snapPatch || {}, extraSnapPatch); // 2026-11-28 N-236: 발주서에서 고친 칸을 발주 기록과 한 번에 저장
  updateOrderStatus(updates, undefined, snapPatch, onDone);
}

// 2026-11-28 N-223 1단계(선혜님 '추천대로'): 발주를 보낸 순간의 값을 order_status.orderSnap에 남김(이후 '발주 후 바뀜' 알림의 기준).
//  남기는 것: 줄마다 공간·품명(원단코드)·색상·사이즈·수량(마수, '(금액원)' 꼬리 제거)·원단정보·손잡이·끈길이·하단바·코멘트·거래처 + 시공일·실측일.
//  남기지 않는 것: 금액·단가(돈 데이터). 옛 발주에 소급해서 만들지 않음.
function dahSnapClean(v) {
  var t = String(v == null ? '' : v).replace(/\s*\([\d,]+원\)\s*$/, '').replace(/\s+/g, ' ').trim();
  return (t === '—' || t === '-') ? '' : t;
}
// 2026-12-12 N-328 안1: infoCells = {발주처 이름표: [{b: 원래 원단정보, v: 고친 원단정보}, …(표 순서)]}.
// 그 발주처의 제작 줄 수와 칸 수가 같고 각 칸의 원래 글자가 기록 줄의 원단정보와 같을 때만 고친 글자를 i에 넣는다(하나라도 안 맞으면 그 발주처는 건드리지 않음). 돌려주는 값 = 바꾼 줄 수.
function dahApplyEditedFabricInfo(snapPatch, infoCells) {
  if (!snapPatch || !snapPatch.cats || !snapPatch.cats.production || !infoCells) return 0;
  var changed = 0;
  Object.keys(infoCells).forEach(function(vendor){
    var cells = infoCells[vendor]; if (!Array.isArray(cells)) return;
    var lines = snapPatch.cats.production.filter(function(l){ return l.v === vendor; });
    if (!lines.length || lines.length !== cells.length) return;
    for (var k = 0; k < lines.length; k++) { if (dahSnapClean(cells[k].b) !== (lines[k].i || '')) return; }
    for (var m = 0; m < lines.length; m++) {
      var nv = dahSnapClean(cells[m].v);
      if (nv === (lines[m].i || '')) continue;
      if (nv === '') delete lines[m].i; else lines[m].i = nv;
      changed++;
    }
  });
  return changed;
}
function dahBuildOrderSnapPatch(groups, cats) {
  var out = { cats: {}, dates: { install: '', measure: '' } };
  var inst = /** @type {HTMLInputElement|null} */ (document.getElementById('c-install')), meas = /** @type {HTMLInputElement|null} */ (document.getElementById('c-measure'));
  out.dates.install = inst && inst.value ? String(inst.value) : '';
  out.dates.measure = meas && meas.value ? String(meas.value) : '';
  Object.keys(groups || {}).forEach(function(vendor){
    if (vendor === '미지정' || vendor.indexOf('미지정(') === 0) return;
    (groups[vendor] || []).forEach(function(it){
      var cat = it && it.orderCategory;
      if (!cat || cats.indexOf(cat) < 0) return;
      var line = { s: dahSnapClean(it.space), p: dahSnapClean(it.product), c: dahSnapClean(it.color), sz: dahSnapClean(it.size), v: vendor };
      var q = (cat === 'fabric' && it.rawYardage != null) ? it.rawYardage : it.qty;
      line.q = dahSnapClean(q);
      if (it.fabricInfo) line.i = dahSnapClean(it.fabricInfo);
      if (it.handle) line.h = dahSnapClean(it.handle);
      if (it.cordLength) line.cd = dahSnapClean(it.cordLength);
      if (it.bottomBar) line.b = dahSnapClean(it.bottomBar);
      if (it.comment) line.cm = dahSnapClean(it.comment);
      Object.keys(line).forEach(function(k){ if (line[k] === '') delete line[k]; });
      if (!out.cats[cat]) out.cats[cat] = [];
      out.cats[cat].push(line);
    });
  });
  return out;
}
// current = 서버에서 방금 읽은 order_status. 결과 = 새 orderSnap(다른 카테고리·의뢰서 기록은 그대로 둠).
function dahMergeOrderSnap(current, patch, now) {
  var snap = Object.assign({}, (current && current.orderSnap && typeof current.orderSnap === 'object') ? current.orderSnap : {});
  var at = (typeof dahLocalYmd === 'function' ? dahLocalYmd(now) : '') + 'T' + String(now.toISOString()).slice(11, 16);
  var by = '';
  try { by = (window._estCurrentUser && window._estCurrentUser.name) || (typeof currentUser !== 'undefined' && currentUser && currentUser.name) || ''; } catch (e) {}
  if (patch && patch.cats) Object.keys(patch.cats).forEach(function(cat){
    var prev = snap[cat] && typeof snap[cat] === 'object' ? snap[cat] : null;
    var round = (prev && prev.round > 0) ? prev.round + 1 : 1;
    var cur = current && current[cat] && typeof current[cat] === 'object' ? current[cat] : {};
    var lines = patch.cats[cat].map(function(l){ var c = Object.assign({}, l); c.r = round; return c; });
    var rec = { round: round, at: at, by: by, lines: lines, installDate: (patch.dates && patch.dates.install) || '', measureDate: (patch.dates && patch.dates.measure) || '', dueDate: cur.dueDate || '', ack: null };
    snap[cat] = rec;
  });
  // 2026-11-28 N-233: 발주서 미리보기에서 직접 고친 칸(글자만) — 통째로 교체(고친 게 없으면 빈 목록으로 비움)
  if (patch && patch.docEdits) snap.docEdits = Object.assign({ at: at, by: by }, patch.docEdits);
  if (patch && patch.request) {
    snap.request = Object.assign({}, snap.request || {});
    Object.keys(patch.request).forEach(function(k){ snap.request[k] = Object.assign({ at: at }, patch.request[k]); });
  }
  return snap;
}

// 구글드라이브에 문서 저장 (실패해도 조용히 무시 — 화면 흐름을 절대 막지 않음)
// 2026-09-12(선혜님 지적 - "오류를 너한테 줘도 니가 고칠 생각을 안하는거
// 같아서"로 실제 원인 조사): "Failed to fetch" 반복 실패의 진짜 원인 -
// 이 웹훅 호출이 단 한 번만 시도하고 실패하면 그걸로 완전히 끝이었음.
// 모바일 네트워크 순간 끊김이나 Apps Script 콜드스타트 지연 같은 일시적인
// 문제에도 재시도가 전혀 없어서 곧바로 영구 실패로 기록됐음 - 최대 2번
// (1초 간격) 재시도하는 fetchWithRetry(shared-optimistic-lock.js, 두 앱
// 공용)를 적용.
function saveDocumentToDrive(category, customerName, vendor, htmlContent, staffName) {
  if (!DRIVE_WEBHOOK_URL) return;
  try {
    var estimateNo = document.getElementById('c-no')?.value || '';
    fetchWithRetry(DRIVE_WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' }, // Apps Script는 text/plain이 CORS 프리플라이트 없이 가장 안정적
      body: JSON.stringify({ action: 'saveDocument', category: category, customerName: customerName, vendor: vendor || '', estimateNo: estimateNo, htmlContent: htmlContent, staffName: staffName || '' })
    }).catch(function(e) { console.warn('구글드라이브 저장 실패:', e); typeof reportClientError==='function' && reportClientError('구글드라이브 저장 실패(재시도 2회 후에도 실패): ' + (e && e.message || e), e && e.stack); });
  } catch (e) { console.warn('구글드라이브 저장 실패:', e); typeof reportClientError==='function' && reportClientError('구글드라이브 저장 실패: ' + (e && e.message || e), e && e.stack); }
}

// 2026-09-16(선혜님 - "링크 너가 나한테 준거잖아"): syncCustomerToSheet는
// shared-common-utils.js로 옮김 - 이 파일의 정의는 삭제.

// ══════════════════════════════════════════════════
// 2026-08-25: 자동 에러 수집 (선혜님 요청 — "대기업처럼 에러를 자동으로 받아보자")
// 화면에서 나는 JS 에러/처리안된 오류를 자동으로 Supabase에 기록.
// 캡처 없이도 Claude가 바로 정확한 원인을 조회할 수 있게 함.
// ══════════════════════════════════════════════════
(function () {
  function reportClientError(message, stack, extra) {
    try {
      var xhr = new XMLHttpRequest();
      xhr.open('POST', SUPABASE_URL + '/rest/v1/client_error_logs', true);
      xhr.setRequestHeader('apikey', SUPABASE_KEY);
      xhr.setRequestHeader('Authorization', 'Bearer ' + (typeof getAuthToken === 'function' ? getAuthToken() : SUPABASE_KEY));
      xhr.setRequestHeader('Content-Type', 'application/json');
      xhr.setRequestHeader('Prefer', 'return=minimal');
      var role = null, name = null;
      try {
        var u = (typeof currentUser !== 'undefined' && currentUser) ? currentUser : (typeof window._estCurrentUser !== 'undefined' ? window._estCurrentUser : null);
        if (u) { role = u.role || null; name = u.name || null; }
      } catch (e) {}
      xhr.send(JSON.stringify({
        app: (location.pathname.indexOf('dashboard') >= 0 ? 'dashboard' : 'estimate'),
        message: String(message || '').slice(0, 2000),
        stack: String(stack || '').slice(0, 4000),
        url: location.href,
        user_role: role,
        user_name: name,
        build: (typeof window.DAH_BUILD !== 'undefined' ? window.DAH_BUILD : null),
        extra: extra || null
      }));
    } catch (e) { /* 에러 리포팅 자체가 실패해도 화면엔 절대 영향 없게 조용히 무시 */ }
  }
  // 2026-08-31(선혜님 지적 - "복구 못하는게 말이 되니"로 실패한 저장을
  // 서버에도 백업하려다 발견): 지금까지 이 함수가 이 IIFE 안에서만
  // 정의돼있어서, window.error 리스너 자체에서만 자동으로 쓰이고 있었고
  // 다른 파일(est-save.js 등)에서 특정 상황에 맞춰 명시적으로 호출할
  // 방법이 없었음 - 전역에 노출해서 재사용 가능하게 함.
  window.reportClientError = reportClientError;

  window.addEventListener('error', function (ev) {
    reportClientError(ev.message, ev.error && ev.error.stack, { filename: ev.filename, lineno: ev.lineno, colno: ev.colno });
  });
  window.addEventListener('unhandledrejection', function (ev) {
    var reason = ev.reason;
    reportClientError(
      '(Promise rejection) ' + (reason && reason.message ? reason.message : String(reason)),
      reason && reason.stack
    );
  });
  // 2026-09-16(선혜님 - "4번 하자"로 시작한 가벼운 타입체크에서 발견):
  // window.reportClientError 대입이 이 IIFE 안에 두 번 있었음(바로 위,
  // 그리고 여기 아래) - 기능상 문제는 전혀 없었지만(같은 값을 두 번
  // 대입해도 결과는 동일) 왜 두 번 있는지 헷갈리는 죽은 중복이라 제거.
})();
