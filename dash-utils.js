/* ══════════════════════════════════════════════════
   DAH 대시보드 — 순수 유틸리티 함수 모음
   다른 함수를 호출하지 않고 입력값만으로 계산하는 "순수함수"들만 모아둠.
   (날짜/금액 포맷, 전화번호 포맷, HTML 이스케이프 등)
   dah-dashboard.html의 메인 스크립트보다 먼저 로드되어야 함.
   ══════════════════════════════════════════════════ */

// 2026-08-28(선혜님 지시 — "마스터 담당인지 오지은 실장 담당인지 확인이
// 안되는데 견적서 일정 등등 포함해서 제안해봐"): 담당자를 한눈에 구분할
// 수 있는 작은 원형 뱃지(이름 첫 글자 + 담당자별 고정 색상)를 만들어서,
// 칸반카드/견적서목록/일정 3곳에서 전부 이 함수 하나를 재사용함(각자
// 따로 비슷한 코드를 짜지 않기 위함 - 체크리스트 24번). 담당자가 늘어나도
// (마스터/오지은 실장 외에 새 실장이 추가돼도) 이름 해시 기반으로 자동으로
// 고유한 색이 배정되어 하드코딩 없이 동작함.
var STAFF_BADGE_COLORS = ['#2F6690','#C0392B','#8E6E53','#5C8A5C','#9B59B6','#D68910','#1F8A8C'];
function getStaffBadgeColor(staffName) {
  var name = staffName || '마스터';
  var hash = 0;
  for (var i = 0; i < name.length; i++) { hash = (hash * 31 + name.charCodeAt(i)) & 0xffffffff; }
  return STAFF_BADGE_COLORS[Math.abs(hash) % STAFF_BADGE_COLORS.length];
}
function renderStaffBadge(staffName, sizePx) {
  var name = staffName || '마스터';
  var size = sizePx || 18;
  var initial = name.charAt(0);
  var color = getStaffBadgeColor(name);
  return '<span class="staff-badge" title="' + escHtml(name) + '" style="' +
    'display:inline-flex;align-items:center;justify-content:center;' +
    'width:' + size + 'px;height:' + size + 'px;border-radius:50%;' +
    'background:' + color + ';color:#fff;font-size:' + Math.round(size*0.55) + 'px;' +
    'font-weight:700;flex-shrink:0;line-height:1">' + escHtml(initial) + '</span>';
}

// 2026-12-08(N-271, 선혜님 지시 — "오지은 실장 고객이 모두 마스터가 돼서 내 고객과 섞여 확인이 안 된다"):
// 퇴사 인수인계로 담당이 마스터로 바뀐 고객의 "원래 담당자"는 staff_reassign_log(tbl='customers')에 이미 남아 있음.
// 마스터만 읽을 수 있으므로(보안규칙) 실장 로그인에서는 빈 값 → 꼬리표가 안 뜸. 화면은 담당자 뱃지 옆 "원 OOO" 꼬리표로만 표시.
var _origStaffMap = {};
function setOrigStaffMapFromRows(rows) {
  var m = {};
  (rows || []).forEach(function (r) {
    if (!r || r.row_id == null || !r.from_staff) return;
    var k = String(r.row_id);
    // 같은 고객이 여러 번 옮겨졌으면 가장 처음 담당자(맨 처음 기록)를 원 담당으로 본다
    if (!m[k] || String(r.moved_at || '') < m[k].at) m[k] = { name: r.from_staff, at: String(r.moved_at || '') };
  });
  _origStaffMap = {};
  Object.keys(m).forEach(function (k) { _origStaffMap[k] = m[k].name; });
  // 고객 목록의 '원 담당' 필터 단추는 기록이 있을 때만(마스터만 읽히므로 실장에겐 안 보임) 보여 줌
  try { var b = document.getElementById('btn-filter-origstaff'); if (b) b.style.display = Object.keys(_origStaffMap).length ? '' : 'none'; } catch (eB) {}
}
function getOrigStaffName(c) {
  if (!c || c.id == null) return '';
  var from = _origStaffMap[String(c.id)];
  // 지금 담당이 원 담당과 같으면(다시 돌려놓은 경우) 없는 것으로 봄
  return (!from || from === (c.staffName || '마스터')) ? '' : from;
}
function renderOrigStaffTag(c) {
  var from = getOrigStaffName(c);
  if (!from) return '';
  var short = String(from).replace(/\s*실장$/, '');
  return '<span class="orig-staff-tag" title="원래 ' + escHtml(from) + ' 고객 (퇴사 인수인계로 담당이 바뀜)" style="' +
    'font-size:10px;font-weight:700;color:#8E6E53;background:#F3EBE3;border-radius:8px;padding:1px 6px;margin-left:4px;white-space:nowrap">원 ' + escHtml(short) + '</span>';
}

// 2026-08-28(선혜님 요청 — "잔금 리마인더"): 미수금(전체금액-받은금액)
// 계산을 공용함수로 분리 - 고객목록의 "미수금" 필터와 홈화면 "처리 필요"
// 알림 둘 다 이 함수 하나를 재사용함(체크리스트 24번). 결제가 실제로
// 시작된 단계(선금결제~시공완료)만 대상 - 가견적/상담처럼 아직 청구
// 전인 단계는 "미수금"이 아니라 "아직 청구 전"이므로 0을 반환.
// 계약 이후 6단계는 shared-common-utils.js의 DAH_POST_CONTRACT_STAGES 한 곳에만 있음(2026-09-30 코드정리).
// 2026-09-30: dash-utils.js가 shared-common-utils.js보다 먼저 로드돼서, 선언 시점에 곧바로
// 값을 대입하면 아직 정의 안 된 상수를 참조하게 됨(실제로 JS 에러 발생 확인) - 변수 자체를
// 없애고 사용하는 곳(아래 getUnpaidBalance 등)에서 직접 공용 상수를 참조하도록 변경(함수는
// 호출되는 시점에 실행되니 그때는 이미 모든 스크립트가 로드된 뒤라 문제 없음).
// 2026-09-21(선혜님 - "그럼 언제 하라는거지??????" → 견적서별 결제
// 관리로 구조 전환): 결제(선금/잔금)가 이제 고객이 아니라 견적서
// 각각에 저장되는데, 이 함수(및 이 함수를 안 쓰고 직접 c.depositAmount/
// c.balanceAmount를 계산하던 dash-kanban.js/dash-customer-alim.js/
// dash-render-search.js)가 전부 "고객 레벨" 필드만 보고 있었음 - 그대로
// 두면 견적서 단위로 결제를 저장하는 순간 미수금 현황판·칸반 받은금액
// 표시·잔금 리마인더가 전부 조용히 0으로 보이는 광범위한 회귀가 될
// 뻔했음(5곳에서 같은 계산이 중복 작성돼 있던 걸 전수 확인). 이 고객의
// 모든 견적서(dah_saved)를 찾아 각각의 결제 합계를 더하고, 견적서가
// 하나도 없으면(신규 고객, 아직 견적서 없음) 예전처럼 고객 레벨
// 필드로 폴백 - "받은 금액"의 유일한 진실 공급원으로 통일.
//
// 2026-09-21(선혜님 발견 - "김은 시험거 입금 확인한거 같은데 왜
// 미입금으로 뜨지??", 실제 서버 데이터로 재현 확인): 위 폴백이
// "견적서가 하나도 없을 때만" 작동하도록 짜여있었는데, 실제 결제
// 저장 화면(dash-customer-pay.js)은 여전히 견적서가 아니라 고객
// 레벨(customers.deposit_amount/balance_amount)에 그대로 쓰고 있음
// - 즉 쓰는 곳과 읽는 곳의 기준이 서로 다른 채 방치돼 있었음. 견적서가
// 1개라도 있는 고객은(거의 전부) 견적서 쪽 금액(대부분 0)만 보고
// 고객 레벨의 진짜 입금액을 완전히 무시해버려서, 실제로는 완납인
// 고객이 전액 미수금으로 잘못 표시되는 광범위한 버그였음. dash-
// customer-pay.js가 견적서 단위 저장으로 전환되기 전까지는, 두 소스
// 중 더 큰 쪽(실제로 기록된 쪽)을 받은 금액으로 인정해야 안전함.
// 2026-10-24(선혜님 - "완납인데 왜 미납으로 뜨지?" 근본 수정): 받은 금액/미수금은 이 기기에 저장된 견적서 복사본(dah_saved)이 아니라
// DB 함수 customer_money_status 값을 쓴다. 복사본은 견적서 탭·고객 상세를 열 때만 갱신돼서, 다른 기기(실장)가 넣은 잔금·추가결제가
// 빠진 채 "미수금"으로 보였음. 서버값이 없거나 2분이 지나면(오프라인 등) 예전처럼 기기 계산으로 대체.
var _srvMoney = { at: 0, map: null, sig: '' };
var SRV_MONEY_TTL = 120 * 1000;
function _srvReceivedFor(c) {
  if (!c || c.id == null || !_srvMoney.map || (Date.now() - _srvMoney.at) > SRV_MONEY_TTL) return null;
  var r = _srvMoney.map[String(c.id)];
  return r === undefined ? null : r;
}
function invalidateServerMoney() { _srvMoney.at = 0; }
function refreshServerMoney(cb) {
  sbXHR('POST', 'rpc/customer_money_status', {}, function(err, rows) {
    var changed = false;
    if (!err && Array.isArray(rows)) {
      var map = {};
      rows.forEach(function(r) { map[String(r.customer_id)] = Number(r.received) || 0; });
      var sig = JSON.stringify(rows.map(function(r) { return [r.customer_id, r.received]; }));
      changed = (_srvMoney.at === 0) || sig !== _srvMoney.sig;
      _srvMoney = { at: Date.now(), map: map, sig: sig };
      checkMoneyMismatch(map);
    }
    if (cb) cb(changed);
  });
}
function getReceivedAmount(c) {
  var _sv = _srvReceivedFor(c);
  if (_sv !== null) return _sv;
  return _localReceivedAmount(c);
}
// 재발 감시(2026-10-24): 서버값을 받을 때마다 "이 기기가 자기 복사본으로 계산한 값"과 비교해, 어긋난 고객이 있으면 기록(1시간에 한 번).
// 어긋남 = 이 기기의 견적서 복사본이 낡았다는 뜻. 화면은 서버값을 쓰므로 틀리게 보이진 않지만, 어느 기기에서 얼마나 자주 나는지 보기 위함.
var _moneyMismatchLoggedAt = 0;
function checkMoneyMismatch(serverMap) {
  try {
    if (!serverMap || typeof loadCustomers !== 'function' || typeof logEvent !== 'function') return;
    if (Date.now() - _moneyMismatchLoggedAt < 3600 * 1000) return;
    var bad = [];
    loadCustomers().forEach(function(c) {
      if (DAH_POST_CONTRACT_STAGES.indexOf(c.stage) < 0) return;
      var sv = serverMap[String(c.id)];
      if (sv === undefined) return;
      var lc = _localReceivedAmount(c);
      if (Math.abs(lc - sv) > 0.5) bad.push([c.id, lc, sv]);
    });
    if (!bad.length) return;
    _moneyMismatchLoggedAt = Date.now();
    logEvent('money_mismatch', { n: bad.length, items: bad.slice(0, 10) });
  } catch (e) { /* 감시 실패가 화면에 영향 주면 안 됨 */ }
}
function _localReceivedAmount(c) {
  // 2026-10-14(받은 돈 계산 한 곳으로): 예전엔 "견적서 합계"와 "고객칸" 중 큰 값을 따로 계산해서, 매출 계산(getAllEstPays)과
  // 서로 다른 답이 나올 수 있었음(환불로 견적서 금액을 줄이면 고객칸의 낡은 큰 값이 남는 문제 포함).
  // 이제 매출 계산과 똑같이 getAllEstPays(견적서별 결제, 견적서에 기록이 전혀 없을 때만 고객칸)의 합계를 씀.
  var sum = 0;
  getAllEstPays(c).forEach(function(p){ sum += (Number(p.depositAmount)||0) + (Number(p.balanceAmount)||0) + (Number(p.extraAmount)||0); });
  return sum;
}
// 2026-10-13(선혜님 - "선금을 안 한 고객은 계약이 안 된 건데 왜 자꾸 실측일 적은 모든 고객을 챙기니? 내가 여러 번 말했잖아"):
// "계약 됐나?"의 유일한 판정. 선금(입금)이 한 건이라도 기록돼 있으면 계약 건, 없으면 계약 전.
// 계약 전 고객의 실측일·시공일 입력은 정상 업무라 "챙길 대상"이 아니고 "미확정"으로만 표시함.
// 홈 일정·캘린더 등 모든 화면은 이 함수만 쓰고, 각자 결제 여부를 따로 계산하지 말 것
// (tests/contract-rule-single-source-check.js가 막음). 받은 금액은 getReceivedAmount(견적서 합계와 고객칸 중 큰 값)를 그대로 사용.
function isContractedCustomer(c) {
  return !!c && getReceivedAmount(c) > 0;
}
function getUnpaidAmount(c) {
  if (DAH_POST_CONTRACT_STAGES.indexOf(c.stage) < 0) return 0;
  var price = Number(c.price) || 0;
  if (price <= 0) return 0;
  var received = getReceivedAmount(c);
  return Math.max(0, price - received);
}

// 2026-10-10(선혜님 - "선금을 보내면 잔금이 얼마 남았는지 뜨고 금액이 같으면 매칭되는지 눈으로 확인돼야 한다.
// 그런 게 안 보이면 허술해 보인다"): 결제 탭에만 있던 표시를 칸반·고객목록에서도 같은 기준으로 보여주기 위한
// 공용 함수. state: 'full'(딱 맞음=완납) / 'partial'(잔금 남음) / 'over'(초과 입금) / 'none'(표시할 것 없음).
// 계약 이후 단계이고 총액이 있고 받은 돈이 있을 때만 판단(견적 단계는 아직 청구 전이라 'none').
function getPayStatus(c) {
  var price = Number(c && c.price) || 0;
  if (!c || price <= 0 || DAH_POST_CONTRACT_STAGES.indexOf(c.stage) < 0) return { state: 'none', price: price, received: 0, diff: 0 };
  var received = getReceivedAmount(c);
  if (received <= 0) return { state: 'none', price: price, received: 0, diff: price };
  var diff = price - received;
  return { state: diff === 0 ? 'full' : (diff > 0 ? 'partial' : 'over'), price: price, received: received, diff: diff };
}

// 2026-09-21: 알림톡의 "계약금 결제 안내"/"잔금 결제 안내"처럼 개별
// 선금/잔금 "금액 하나"가 필요한 곳을 위한 헬퍼 - 이 고객의 견적서가
// 있으면 최신 것의 결제 정보, 없으면 예전처럼 고객 레벨 필드로 폴백.
// 여러 견적서가 있으면 "가장 최근 것"을 대표로 삼음(완벽하진 않지만
// 최소한 0으로 보이는 회귀는 막음 - 어느 견적서인지 명확히 골라야
// 하는 경우엔 이 함수 대신 견적서를 직접 지정해서 써야 함).
// 2026-09-21: 알림톡의 "계약금 결제 안내"/"잔금 결제 안내"처럼 개별
// 선금/잔금 "금액 하나"가 필요한 곳을 위한 헬퍼 - 이 고객의 견적서가
// 있으면 최신 것의 결제 정보, 없으면 예전처럼 고객 레벨 필드로 폴백.
// 여러 견적서가 있으면 "가장 최근 것"을 대표로 삼음(완벽하진 않지만
// 최소한 0으로 보이는 회귀는 막음 - 어느 견적서인지 명확히 골라야
// 하는 경우엔 이 함수 대신 견적서를 직접 지정해서 써야 함).
// 2026-09-21(선혜님 지적 - "구조를 다 짠거 맞아?? 전문업체면 전수
// 검사해야지"로 범위를 넓혀 확인 - getReceivedAmount와 정확히 같은
// 함정이 이 함수에도 그대로 있었음): dash-customer-pay.js가 여전히
// customers 레벨에 결제를 저장하고 있는 한, "견적서가 있으면 무조건
// 견적서만 본다"는 판단은 항상 위험함 - 견적서 쪽 금액이 0인데 고객
// 레벨엔 실제 입금이 있으면, 고객 레벨 쪽을 써야 함.
function getLatestEstPay(c) {
  var estResult = null;
  try {
    var allEsts = JSON.parse(localStorage.getItem('dah_saved')||'[]');
    var myEsts = allEsts.filter(function(e){ return (c.id && e.clientId) ? e.clientId === c.id : e.clientName === c.clientName; });
    if (myEsts.length > 0) {
      myEsts.sort(function(a,b){ return (b.savedAt||b.date||'') > (a.savedAt||a.date||'') ? 1 : -1; });
      var e = myEsts[0];
      estResult = { price: Number(e.price)||0, depositAmount: Number(e.depositAmount)||0, balanceAmount: Number(e.balanceAmount)||0 };
    }
  } catch(err) {}
  var custResult = { price: Number(c.price)||0, depositAmount: Number(c.depositAmount)||0, balanceAmount: Number(c.balanceAmount)||0 };
  if (!estResult) return custResult;
  var estTotal = estResult.depositAmount + estResult.balanceAmount;
  var custTotal = custResult.depositAmount + custResult.balanceAmount;
  return custTotal > estTotal ? { price: estResult.price || custResult.price, depositAmount: custResult.depositAmount, balanceAmount: custResult.balanceAmount } : estResult;
}

// 2026-10-14(환불 기록): 견적서에 붙은 환불 기록 중 "아직 유효한" 것만 골라냄(환불 취소 기록이 붙은 환불은 제외).
// 입금칸(depositAmount/balanceAmount)은 이미 환불을 뺀 순수령액이고, 환불 행에는 "원래 입금일"과 "환불일"이 남아 있어서
// 매출 계산이 입금한 달에는 +, 환불한 달에는 -로 나눠 잡을 수 있음.
function getEffectiveRefunds(e) {
  var rows = (e && e.refundRows) || [];
  if (!rows.length) return [];
  var reversed = {};
  rows.forEach(function(r){ if (r.entry_type === 'reversal' && r.reverses_id) reversed[r.reverses_id] = true; });
  return rows.filter(function(r){ return r.entry_type === 'refund' && !reversed[r.id]; })
    .map(function(r){ return { id: r.id, slot: r.slot, amount: Number(r.amount)||0, paidDate: r.paid_date||'', refundDate: r.refund_date||'', refundMethod: r.refund_method||'' }; });
}

// 2026-09-21(선혜님 - "위 내용 코드 정리해줘 버그가 많을꺼 같은데" 요청으로
// 전수 점검 중 발견): 결제를 견적서 단위로 전환(e2c5e63)하면서, 이 고객의
// "모든" 견적서 각각의 결제 내역이 필요한 곳(매출 차트의 월별 배분, 엑셀
// 다운로드, 캘린더 표시 등)이 전부 여전히 customers 레벨 필드만 보고
// 있었음 - getReceivedAmount(합계)/getLatestEstPay(최신 하나)로는 부족한
// 이런 곳들을 위해, 이 고객의 견적서마다 결제 내역을 각각 담은 배열을
// 반환. 견적서가 없으면(신규 고객) customers 레벨 폴백 하나만 담긴
// 배열을 반환해 호출부가 항상 배열을 순회하기만 하면 되게 함.
// 2026-10-19(추가 결제): 견적서 하나의 추가 결제 줄(estimate_extra_payments)을 {id, amount, date, method, receipt, memo, createdAt} 배열로 정리(날짜순).
function getEstExtraRows(e) {
  var rows = (e && e.extraPayRows) || [];
  return rows.map(function(x){
    return { id: x.id, amount: Number(x.amount) || 0, date: x.paid_date || '', method: x.method || '', receipt: !!x.receipt, memo: x.memo || '', createdAt: x.created_at || '' };
  }).filter(function(x){ return x.amount > 0; }).sort(function(a, b){
    return a.date < b.date ? -1 : a.date > b.date ? 1 : (a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : 0);
  });
}
function getAllEstPays(c) {
  var estList = null;
  try {
    var allEsts = dahReadSavedEsts();
    var myEsts = allEsts.filter(function(e){ return (c.id && e.clientId) ? e.clientId === c.id : e.clientName === c.clientName; });
    if (myEsts.length > 0) {
      estList = myEsts.map(function(e){
        return {
          price: Number(e.price)||0,
          // 2026-10-13: 견적서마다 자기 성과매출을 매출 계산(splitCustomerPayments)에 넘김. 예전엔 이 값을 안 넘겨서
          // 매출 계산이 고객 칸의 합계를 견적서 한 건마다 똑같이 써서, 견적서가 여러 건인 고객 매출이 과다/오계산됐음.
          performanceRevenue: Number(e.performanceRevenue)||0,
          fromEstimate: true,
          refunds: getEffectiveRefunds(e),
          depositAmount: Number(e.depositAmount)||0, depositDate: e.depositDate||'',
          balanceAmount: Number(e.balanceAmount)||0, balanceDate: e.balanceDate||'',
          // 2026-10-19(추가 결제): 완납 뒤 증액 등 선금·잔금 밖의 입금. 받은 돈·매출·미수금 계산이 모두 이 값을 같이 씀.
          extraRows: getEstExtraRows(e),
          extraAmount: getEstExtraRows(e).reduce(function(s, x){ return s + x.amount; }, 0)
        };
      });
    }
  } catch(err) {}
  var custEntry = {
    price: Number(c.price)||0,
    depositAmount: Number(c.depositAmount)||0, depositDate: c.depositDate||'',
    balanceAmount: Number(c.balanceAmount)||0, balanceDate: c.balanceDate||''
  };
  if (!estList) return [custEntry];
  // 2026-09-21(getLatestEstPay와 같은 이유로 함께 발견): 견적서 목록엔
  // 결제기록이 전혀 없는데(전부 0) 고객 레벨엔 실제 입금이 있으면,
  // 그 견적서 배열 그대로 반환하는 건 "완납인데 0으로 보이는" 회귀가
  // 됨 - 이럴 때만 고객 레벨 결제를 대표 항목 하나로 대신 반환.
  var estTotalSum = estList.reduce(function(s, e){ return s + e.depositAmount + e.balanceAmount + (e.extraAmount || 0); }, 0);
  var custTotal = custEntry.depositAmount + custEntry.balanceAmount;
  if (estTotalSum === 0 && custTotal > 0) {
    var latestPrice = estList.length > 0 ? estList[estList.length - 1].price : custEntry.price;
    return [{ price: latestPrice || custEntry.price, depositAmount: custEntry.depositAmount, depositDate: custEntry.depositDate, balanceAmount: custEntry.balanceAmount, balanceDate: custEntry.balanceDate }];
  }
  return estList;
}

// 저장 견적 목록은 글자가 그대로면 다시 해석하지 않음(고객 등록 때 1,600번 넘게 해석해 4초 멈추던 것).
// 저장 내용이 바뀌면 글자가 달라지므로 바로 새로 읽음. 돌려준 목록은 고치지 말 것(읽기 전용).
function dahReadSavedEsts() {
  var memo = /** @type {any} */ (dahReadSavedEsts);
  var raw = localStorage.getItem('dah_saved') || '[]';
  if (raw !== memo.raw) { memo.list = JSON.parse(raw); memo.raw = raw; }
  return memo.list;
}

// 2026-09-21: 엑셀 다운로드처럼 "고객 하나당 한 줄"로 압축해야 하는 곳을
// 위한 헬퍼 - 견적서가 여러 건이면 선금/잔금 각각 합계 금액을 내고,
// 날짜는 그중 가장 최근(늦은) 날짜 하나를 대표로 보여줌(완벽하진
// 않지만, 최소한 실제 있는 결제가 0으로 보이는 회귀는 막음).
function getReceivedSummary(c) {
  var allPays = getAllEstPays(c);
  var depositAmount = 0, depositDate = '', balanceAmount = 0, balanceDate = '';
  allPays.forEach(function(p){
    depositAmount += p.depositAmount;
    if (p.depositDate && p.depositDate > depositDate) depositDate = p.depositDate;
    balanceAmount += p.balanceAmount;
    if (p.balanceDate && p.balanceDate > balanceDate) balanceDate = p.balanceDate;
  });
  return { depositAmount: depositAmount, depositDate: depositDate, balanceAmount: balanceAmount, balanceDate: balanceDate };
}

function isArchived(c) {
  if (c.stage !== '시공완료') return false;
  var refDate = c.installDate || c.date || c.createdAt;
  if (!refDate) return false;
  return Math.floor((new Date() - new Date(refDate)) / 86400000) >= 14;
}

// "삭제"(소프트 삭제, 보관 처리)된 고객인지 판단.
// 위 isArchived()와는 완전히 다른 개념(완료 후 14일 경과시 자동 보관)이므로 이름을 분리함.
function isSoftDeleted(c) {
  return c.is_archived === true;
}

// 2026-09-15(선혜님 지시 - 침구/카펫/쿠션처럼 시공 없이 배송만 하는
// 주문이 늘어날 수 있어서, 그 판단 기준을 "품목 종류"가 아니라 이미
// 있던 "시공 지역: 시공 안함(배송)" 선택(c.region === '')으로 통일하기로
// 결정): 내부 저장값(단계 이름 자체)은 절대 안 건드림 - 알림톡/칸반/
// 결제자동전환 등 8개 파일의 자동화가 이 정확한 문자열에 의존하고
// 있어서, 값을 바꾸면 그 자동화를 전부 다시 만들어야 함. 대신 "화면에
// 보여주는 글자"만 바꿔주는 함수 하나를 만들어서, 단계 이름이 뜨는
// 모든 화면이 이 함수를 거치게 함. region이 늦은 단계(실측/시공 관련)
// 까지 비어있다는 건 그 시점엔 이미 지역선택을 거쳤을 가능성이 높아
// "명시적으로 배송 선택함"으로 봐도 안전함(초기 단계는 애초에 이 3개
// 단계에 해당 안 되므로 영향 없음).
var DELIVERY_STAGE_LABELS = { '실측준비중': '제작준비중', '시공준비중': '발송준비중', '시공완료': '발송완료' };
// 2026-10-23(선혜님 - 시험노·시험어이 "제작준비중"으로 보임, 실제 단계는 실측준비중): 위 판단 기준(c.region)은
// 고객 정보 표에 존재하지 않는 값이라(시공 지역은 견적서에만 있음) 모든 고객이 "배송 주문"으로 오판돼 왔음.
// → 이제는 그 고객의 "가장 최근 견적서"에 "시공 안함(배송)"이 명시적으로 선택돼 있을 때만(deliveryOnly) 배송 이름을 보여줌.
//   견적서가 없거나, 지역이 정해졌거나, 예전 견적서(지역 값이 아예 없음)면 원래 단계 이름.
var _dslCache = { raw: null, map: null };
function _deliveryOnlyMapFromEstimates() {
  var raw = null;
  try { raw = localStorage.getItem('dah_saved'); } catch (e) {}
  if (raw === _dslCache.raw && _dslCache.map) return _dslCache.map;
  var map = {}, latest = {};
  try {
    (JSON.parse(raw || '[]') || []).forEach(function(e) {
      if (!e || e.isArchived || !e.clientId) return;
      var at = String(e.savedAt || e.date || '');
      if (latest[e.clientId] === undefined || at >= latest[e.clientId]) { latest[e.clientId] = at; map[e.clientId] = (e.deliveryOnly === true); }
    });
  } catch (e) {}
  _dslCache = { raw: raw, map: map };
  return map;
}
// 2026-12-20(N-389~395 배송 전용 정리): '배송 전용 고객(실측·시공 없음)' 판정을 한 곳에 둔다 — 단계 이름(getDisplayStageLabel)·홈 안내·발송 대기 문구·알림톡이 모두 이 함수 하나를 쓴다.
function isDeliveryOnlyCustomer(customer) {
  if (!customer) return false;
  return customer.deliveryOnly === true || (customer.id != null && _deliveryOnlyMapFromEstimates()[customer.id] === true);
}
function getDisplayStageLabel(customer, stageOverride) {
  if (!customer) return '';
  var stage = stageOverride || customer.stage;
  if (!DELIVERY_STAGE_LABELS[stage]) return stage;
  return isDeliveryOnlyCustomer(customer) ? DELIVERY_STAGE_LABELS[stage] : stage;
}

// 2026-09-15(선혜님 - "쌍둥이함수까지 다 본거야??"로 점검 중 발견): 미배정
// 고객을 직원 권한 필터의 예외로 통과시키는 한 줄짜리 필터가 홈화면/검색/
// 캘린더/칸반보드 4곳에 각각 따로 복사돼 있었음 - 오늘 claimCustomer를
// 공용함수로 합쳤던 것과 같은 이유로 여기도 합침. 나중에 5번째 화면이
// 필요해지거나 "미배정" 문자열 자체가 바뀔 때, 한 곳만 고치면 되게 함.
// 2026-12-20(N-399~401, 선혜님 'B-전체' 결정): 실장은 DB에서 다른 담당자 고객까지 '읽을' 수 있게 되지만, 화면·매출·알림은 지금처럼 본인 담당+미배정만 쓴다.
// 이 판정 한 곳으로 고객 목록 받아오기(loadCustomersAsync)와 실시간 반영(dash-realtime)이 '내 범위'와 '볼 수만 있는 고객'을 나눈다.
function isCustomerInMyScope(c, user) {
  user = user || (typeof currentUser !== 'undefined' ? currentUser : null);
  if (!user || user.role !== 'staff') return true;
  var s = (c && c.staffName) || '마스터';
  return s === user.name || s === '미배정';
}
// 실장이 '볼 수만' 있는 다른 담당자 고객 목록 — 메모리에만 두고(저장 안 함) 화면 목록·매출·알림 계산에는 절대 섞지 않으며 검색의 읽기 전용 줄에만 쓴다.
// 전역 변수를 늘리지 않으려고(no-new-debt) 함수 속성에 보관한다. setOtherStaffCustomers(배열)로 교체, getOtherStaffCustomers()로 읽기.
function setOtherStaffCustomers(arr) { /** @type {any} */ (getOtherStaffCustomers).list = Array.isArray(arr) ? arr : []; }
function getOtherStaffCustomers() { return /** @type {any} */ (getOtherStaffCustomers).list || []; }
function filterForStaffWithUnassigned(allCustomers, currentUser) {
  if (!currentUser || currentUser.role !== 'staff') return allCustomers;
  var unassignedPool = allCustomers.filter(function(c) { return c.staffName === '미배정'; });
  return allCustomers.filter(function(c) { return (c.staffName||'마스터') === currentUser.name; }).concat(unassignedPool);
}

// 2026-09-16(선혜님 - "링크 너가 나한테 준거잖아"): escHtml/fmtPhone은
// shared-common-utils.js로 옮김(두 앱이 동일 파일을 그대로 로드) -
// 이 파일에 있던 정의는 삭제. fmtPhone(v)은 공용 핵심로직
// formatPhoneDigits()를 그대로 감싸는 얇은 래퍼로 유지(대시보드는
// "값 받아서 반환" 방식을 그대로 씀).

function pad2(n) { return n < 10 ? '0' + n : '' + n; }
function fmt(n) { return (Number(n) || 0).toLocaleString() + '원'; }
// 2026-08-29(선혜님 지시 - "코드정리 누락없이 다했니" 재점검으로 발견):
// fmtMan(만원단위 포맷 헬퍼)도 어디서도 안 불리고 있었음 - 오늘 만든
// KPI 카드들(현재매출/이번달매출)이 이 함수를 쓰지 않고 각자 직접
// Math.round(n/10000).toLocaleString()으로 계산하고 있어서 제거함.

function todayStr() { var d = new Date(); return d.getFullYear() + '-' + pad2(d.getMonth()+1) + '-' + pad2(d.getDate()); }
function thisMonthStr() { var d = new Date(); return d.getFullYear() + '-' + pad2(d.getMonth()+1); }
function daysDiff(dateStr) { return Math.floor((new Date() - new Date(dateStr)) / 86400000); }
function fmtPhone(v) {
  return formatPhoneDigits(v.replace(/[^0-9]/g, ''));
}

/**
 * 2026-10-15(2-7 권한 판정 한 곳으로): 지금 로그인한 사람이 마스터인지. 이 함수만 "마스터 여부"를 판단함.
 * 로그인 정보가 없거나 확인이 안 되면 항상 false(권한을 낮추는 쪽으로만 실패 — 2026-08-28 fail-open 사고 재발 방지).
 * 화면 숨김용일 뿐이고, 진짜 차단은 DB 권한(RLS)이 함. 이 함수 밖에서 role === 'master' 를 직접 비교하지 말 것(테스트가 막음).
 * @returns {boolean}
 */
function isMasterUser() {
  return typeof currentUser !== 'undefined' && !!currentUser && currentUser.role === 'master';
}

// 2026-10-16(시험라 재결제 사례): 선금이 견적금액의 50%가 아니면 "이대로 저장할까요?" 확인을 띄우되, 견적금액 전액(완납 한 번에)은 정상 입력이라 묻지 않음.
// 입금 합계가 견적금액을 넘는 경우는 별도 초과 경고가 처리하므로 여기선 제외(depOver).
function depositRatioNeedsConfirm(inputAmt, basisPrice, depOver) {
  var amt = Number(inputAmt) || 0, base = Number(basisPrice) || 0;
  if (depOver || base <= 0 || amt <= 0) return false;
  if (amt === base) return false;
  return amt !== Math.round(base * 0.5);
}
