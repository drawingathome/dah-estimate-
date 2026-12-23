/* ══════════════════════════════════════════════════
   DAH 대시보드 — 홈/견적목록/고객검색 화면 렌더링
   ══════════════════════════════════════════════════ */

function renderGoalProgress(currentAmount) {
  var s = getSettings ? getSettings() : {};
  var goalStr = (s.monthlyGoal || '5000').replace(/[^0-9]/g, '');
  var goal = parseInt(goalStr) * (s.monthlyGoal && s.monthlyGoal.includes('만') ? 10000 : 1);
  if (!goal) goal = 50000000; // 기본 5,000만원

  var pct = goal > 0 ? Math.min(Math.round(currentAmount / goal * 100), 999) : 0;
  var isOver = pct >= 100;

  var bar = document.getElementById('goal-progress-bar');
  var pctEl = document.getElementById('goal-pct');
  if (bar) {
    bar.style.width = Math.min(pct, 100) + '%';
    bar.className = 'goal-progress-bar' + (isOver ? ' over' : '');
  }
  if (pctEl) {
    pctEl.textContent = pct + '%';
    pctEl.className = 'goal-pct' + (isOver ? ' over' : '');
  }
}


// 홈 화면 "처리 필요" 목록에서 오래된 리드를 "대기 중인 리드"로 보관 처리
// (2026-08-02 신규) — 삭제가 아니라, 목록만 정리하고 고객목록에서는 계속 찾을 수 있음.
// 2026-09-11: 신규리드 선착순 배정 — "내가 담당할게요" 클릭 시 서버에
// staff_name=eq.미배정 조건을 그대로 걸어서 PATCH. 이미 다른 실장이
// 먼저 가져갔으면(그 사이 staff_name이 바뀌어 조건 불일치) sbXHR가
// 0건 반영을 실패로 처리하는 기존 안전장치에 그대로 걸림 — 이 함수는
// 그 실패를 "이미 배정됨" 안내로 바꿔서 보여주기만 하면 됨.
// 2026-09-15(선혜님 - "전문업체면 어떻게 하는게 나을까"): 고객상세
// 화면의 "본인 지정" 버튼과 안전장치가 서로 다르게 따로 구현돼 있던 걸
// 발견해서 공용 함수(claimCustomer, dash-api.js)로 통합 - 이 함수는
// 이제 그 공용 함수를 부르기만 함.
function claimUnassignedCustomer(btnEl) {
  var cid = btnEl.getAttribute('data-cid');
  var cname = btnEl.getAttribute('data-cname');
  if (!cid) return;
  var myName = (currentUser && currentUser.role === 'staff') ? currentUser.name : '마스터';
  if (!confirm(cname + ' 고객을 담당하시겠어요?')) return;
  btnEl.disabled = true; btnEl.textContent = '처리 중...';
  claimCustomer(cid, '미배정', myName, function(err) {
    if (err) {
      showToast(err.zeroRows ? (cname + ' 님은 이미 다른 담당자가 가져갔어요') : '처리 중 오류가 발생했어요');
      renderHome();
      return;
    }
    showToast(cname + ' 님 담당이 확정됐어요');
    renderHome();
  });
}

function parkLeadFromHome(btnEl) {
  var cname = btnEl.getAttribute('data-cname');
  var cid = btnEl.getAttribute('data-cid');
  var all = loadCustomers();
  var target = cid ? all.find(function(c){ return String(c.id) === cid; }) : all.find(function(c){ return c.clientName === cname; });
  if (!target) return;
  if (!confirm(cname + ' 고객을 "대기 중인 리드"로 보관할까요? (고객목록에서는 계속 찾아볼 수 있어요)')) return;
  target.leadParked = true;
  saveCustomers(all);
  parkLead(target, function() {
    renderHome();
    showToast(cname + ' 님을 대기 중인 리드로 보관했어요');
  });
}

/** 홈 화면 렌더링 — 오늘 배너, 처리 필요, 일정 */
// 2026-11-03 N-85: 오래된 리드(마지막 활동 기준) 서버 계산값 받기. 받으면 { 고객id: 활동 없는 일수 } 를 보관하고,
// 이전 값과 달라졌을 때만 콜백(true)으로 화면을 한 번 더 그리게 함. 실패하면 아무것도 안 바꿈(예전 방식으로 대신 표시).
function refreshStaleLeadMap(cb) {
  var days = (typeof getLeadStaleDays === 'function') ? getLeadStaleDays() : 14;
  sbXHR('POST', 'rpc/dah_stale_lead_candidates', { p_days: days }, function(err, rows) {
    if (err || !Array.isArray(rows)) return;
    var m = {};
    rows.forEach(function(r) { m[r.customer_id] = r.idle_days; });
    var w = /** @type {any} */ (window);
    var changed = JSON.stringify(m) !== JSON.stringify(w._staleLeadMap);
    w._staleLeadMap = m;
    if (cb) cb(changed);
  });
}

function renderHome(skipServerFetch) {
  var wrap = document.getElementById('home');
  if (!wrap) return;

  var _today = new Date();
  var _dowKo = ['일','월','화','수','목','금','토'][_today.getDay()]+'요일';
  var _month = _today.getMonth() + 1;
  var _date  = _today.getDate();
  var _year  = _today.getFullYear();

  // 2026-10-23(근본 수정): 이번달·지난달 매출은 DB 계산값(month_revenue_detail)을 쓴다.
  // 화면을 다시 그릴 때마다 서버값을 비우고 새로 받아오며(고객/입금이 바뀐 직후엔 옛 값 금지),
  // 받아온 값이 달라졌을 때만 한 번 더 그린다(_srvFromRefresh로 무한 반복 방지).
  if (typeof refreshServerMonthDetail === 'function' && !/** @type {any} */ (window)._srvFromRefresh) {
    invalidateServerMonthDetail();
    var _mk0 = _year + '-' + String(_month).padStart(2, '0');
    var _pd = new Date(_year, _today.getMonth() - 1, 1);
    var _mk1 = _pd.getFullYear() + '-' + String(_pd.getMonth() + 1).padStart(2, '0');
    var _redraw = function(changed) {
      if (!changed) return;
      var _w = /** @type {any} */ (window);
      _w._srvFromRefresh = true;
      try { renderHome(true); } finally { _w._srvFromRefresh = false; }
    };
    refreshServerMonthDetail([_mk0, _mk1], _redraw);
    if (typeof refreshServerMoney === 'function') refreshServerMoney(_redraw);
    if (typeof refreshStaleLeadMap === 'function') refreshStaleLeadMap(_redraw);
    setTimeout(function() { refreshServerMonthDetail([_mk0, _mk1], _redraw); if (typeof refreshServerMoney === 'function') refreshServerMoney(_redraw); }, 2500);
  }

  // skipServerFetch=true: 방금 로컬(localStorage)을 이미 최신으로 갱신한 직후 호출되는 경우
  // (고객 등록/수정/삭제 직후). 이때 서버 재조회를 하면, 저장 요청(POST/PATCH)이 아직
  // 서버에 반영되기 전에 조회 응답이 먼저 와서 "방금 한 작업이 없던 옛날 상태"로
  // 로컬을 덮어써버리는 경쟁조건이 생길 수 있어 방지함. 이미 로컬이 최신이므로 그대로 사용.
  var doRender = function(customers) {
    if (!customers) customers = [];
    // 스태프 권한 필터 (2026-08-04 추가) — 고객목록/매출탭엔 있는데 홈 화면만
    // 빠져있어서, 스태프 계정에도 전체(다른 담당자 포함) 통계가 보이던 권한 누락
    // 2026-09-15("코드 검사 꼼꼼하게 하자"로 발견 - 진짜 심각한 버그였음):
    // 이 필터가 "미배정" 고객까지 전부 걸러버려서, 2026-09-11에 만든 "신규리드
    // 선착순 배정"(직원이 미배정 리드를 보고 먼저 담당으로 가져가는 기능)이
    // 정작 직원 계정으로는 미배정 섹션 자체가 안 보여서 완전히 무용지물이었음
    // (마스터로만 보임 - "전체 실장에게 노출"이라는 원래 목적과 정반대).
    // 매출/진행현황/처리필요 등 다른 모든 계산은 원래대로 "본인 담당 고객만"
    // 기준으로 두되(미배정을 섞으면 그 통계들이 왜곡됨), "미배정 섹션" 렌더링
    // 에만 쓸 별도 목록(unassignedPool)을 필터 전에 따로 빼둠.
    var unassignedPool = customers.filter(function(c) { return c.staffName === '미배정' && !isSoftDeleted(c); });
    if (currentUser && currentUser.role === 'staff') {
      customers = customers.filter(function(c) { return (c.staffName||'마스터') === currentUser.name; });
    }
    customers = customers.filter(function(c){ return !isSoftDeleted(c); });

    // ── 이달 매출 계산 ──────────────────────────────
    // 목표 달성률은 순수 실적매출(제품가격만, 실측비/시공비/레일비 등 제외) 기준으로 계산.
    // 선금/잔금이 서로 다른 달에 입금되면 각각의 입금월에 비율대로 반영됨(2026-07-20 통일).
    var _thisMonthKey = _year + '-' + String(_today.getMonth()+1).padStart(2,'0');
    var thisMonthRev = typeof getMonthPerformanceRevenue === 'function'
      ? getMonthPerformanceRevenue(customers, _thisMonthKey)
      : 0;
    // 2026-08-28(선혜님 지시 — "이번달 매출은 실장님의 인센매출_제품매출만
    // 되어야 해, 오늘이 8월 28일이라면 이번달 매출은 7월 31일까지의
    // 제품매출이 되어야 하고 현재 매출은 8월 28일까지의 제품매출이 되어야
    // 해 이거는 마스터도 동일해"): 용어를 명확히 나눔 —
    //   "현재 매출" = 이번달(진행중인 달) 1일부터 오늘까지 누적(위 thisMonthRev,
    //                기존 "이달 매출"과 같은 계산, 이름만 명확히 함)
    //   "이번달 매출" = 직전에 마감된 달(예: 오늘이 8/28이면 7월 전체) 확정
    //                  실적 - 아직 진행 중인 이번달과 섞이지 않는 "마감된
    //                  지난달 총 제품매출"
    // 둘 다 제품매출(perf)만 집계하는 getMonthPerformanceRevenue를 그대로
    // 재사용 - 마스터/스태프 모두 이 화면 자체가 이미 스태프면 본인담당만
    // 필터링된 customers를 쓰므로 자동으로 동일 기준 적용됨.
    var _prevMonthDate = new Date(_year, _today.getMonth()-1, 1);
    var _prevMonthKey = _prevMonthDate.getFullYear() + '-' + String(_prevMonthDate.getMonth()+1).padStart(2,'0');
    // 2026-09-01(선혜님 지적 — "반올림 하면 안돼 정확한 금액이 찍혀야지"):
    // 어제 "만원 단위로 반올림하는 시점 차이" 때문에 카드 총액과 담당자별
    // 합계가 어긋나던 걸 "담당자별 반올림값의 합으로 재정의"하는 방식으로
    // 우회했었는데 — 이건 애초에 "반올림 자체를 없애면" 근본적으로
    // 해결되는 문제였음. 원단위 정확한 값을 그대로 쓰면 반올림 시점
    // 차이가 생길 여지 자체가 없어짐. 원래 방식(정확한 전체 합계)으로
    // 되돌리고, 아래 화면 표시 부분에서 반올림 없이 원단위 그대로 출력.
    var lastMonthRev = typeof getMonthPerformanceRevenue === 'function'
      ? getMonthPerformanceRevenue(customers, _prevMonthKey)
      : 0;
    // 2026-11-07(선혜님: '지금 진행 중' 카드는 없어도 됨) — 카드와 계산 삭제. 상담건수·계약건수만 월 이름과 함께 표시.
    // 2026-08-28(선혜님 지시 - "3번만 지우고 나머지는 살려보자"):
    // getMonthContractCount(이번달 계약일 기준 신규 건수)가 계산은 되는데
    // 화면 어디에도 안 보이던 걸 되살림 - "진행 건수"(현재 스냅샷)와는
    // 다른 개념(이번달 신규 계약)이라 카드를 새로 안 늘리고 그 아래
    // 작은 글씨로 곁들임.
    // 2026-11-06 N-133(선혜님 - "11월 상담건수 / 11월 계약건수를 따로, 라벨에 월을 넣어 보여 주기"): 상담건수 = 그달에 등록(방문 예정일)한 고객 수.
    var _kpiScope = (typeof isMasterUser === 'function' && isMasterUser()) ? '전체' : '내 담당'; // N-134⑤: 마스터=전체(미배정 포함), 실장=본인 담당만이라 숫자 범위가 다름을 표시
    // 2026-11-15(N-172 ④) → 2026-11-19(선혜님 '보류를 한 것도 상담을 한 거면 쳐야지', F-19로 변경): 월별 영업표와 같은 기준 — 방문 예정일이 이번 달인 고객(보류 포함)
    var thisMonthConsults = customers.filter(function(c) { return c.date && String(c.date).slice(0,7) === _thisMonthKey; }).length;
    var thisMonthNewContracts = typeof getMonthContractCount === 'function'
      ? getMonthContractCount(customers, _thisMonthKey)
      : 0;

    // ── 목표 설정 ────────────────────────────────────
    var s = typeof getSettings === 'function' ? getSettings() : {};
    var goalWan = parseInt((s.monthlyGoal || '5000').replace(/[^0-9]/g,'')) || 5000;
    var goalAmt = goalWan * 10000;
    // 2026-11-15(N-169): 실장은 본인 그 달 목표(없으면 미설정), 마스터는 전체 월 목표 그대로
    var _goalSet = true;
    if (typeof getMonthGoalAmount === 'function') { var _g = getMonthGoalAmount(_thisMonthKey); if (_g === null) { _goalSet = false; goalAmt = 0; goalWan = 0; } else { goalAmt = _g; goalWan = Math.round(_g / 10000); } }
    var pct = goalAmt > 0 ? Math.min(Math.round(thisMonthRev / goalAmt * 100), 100) : 0;
    var remain = Math.max(0, goalAmt - thisMonthRev);
    var isOver = thisMonthRev >= goalAmt && goalAmt > 0;

    // ── 스테이지별 카운트 ────────────────────────────
    var stageCounts = {};
    DAH_STAGE_ORDER.forEach(function(s) { stageCounts[s] = 0; });
    customers.forEach(function(c) { if (stageCounts[c.stage] !== undefined) stageCounts[c.stage]++; });

    // ── 처리 필요 항목 ───────────────────────────────
    // "계약금/잔금 단계" 조건과 "발주 시작 안 됨" 조건을 하나의 목록으로 통합.
    // (선혜님 피드백으로 별도 카드를 만들었다가, 두 조건이 겹치는 고객이 화면에
    // 중복으로 나타나는 문제를 발견해 하나로 병합함 — 각 항목에 이유를 표시)
    // 2026-07-20 추가: "상담" 단계에서 오래 진행 없는 고객(놓친 리드)도 여기 포함.
    // 기준은 7일로 우선 정함 — 필요하면 조정 가능.
    var LEAD_STALE_DAYS = (typeof getLeadStaleDays === 'function') ? getLeadStaleDays() : 7;
    // 2026-08-06 수정: 발주는 실측이 끝나고 사이즈가 확정된 뒤(확정견적~)에나 의미가
    // 있음 — 선금결제/실측준비중 단계는 아직 실측 전이라 뭘 발주할지 알 수도 없는데
    // "발주 필요"가 뜨던 버그(선혜님이 실제로 발견: "실측만 해야 하는데 발주만 뜬다").
    var ORDER_STAGES_FOR_ACTION = ['확정견적', '잔금결제', '시공준비중'];
    var needActionMap = {};
    customers.forEach(function(c) {
      var reasons = [];
      // 2026-08-06 수정: "선금결제 단계에 있으면 무조건 결제처리 필요"가 아니라
      // "실제로 입금이 안 됐을 때만" 뜨도록 변경 — 이미 입금 다 받고 실측 일정까지
      // 잡아놨는데도(선혜님 실데이터로 확인: 시험퍼/시험도/시험포 전부 입금액 있음)
      // 계속 "결제처리 필요"로 잘못 뜨던 버그.
      // 2026-09-21(선혜님 - "위 내용 코드 정리해줘 버그가 많을꺼 같은데"
      // 요청으로 전수 점검 중 발견): 결제를 견적서 단위로 전환한 뒤,
      // 이 두 줄이 여전히 customers 레벨 c.depositAmount/balanceAmount만
      // 봐서, 견적서 쪽에 결제가 저장된 고객은 실제로 입금을 다 받았어도
      // 여기서 계속 "결제처리 필요"로 잘못 뜨는 회귀가 될 뻔했음(바로
      // 위 2026-08-06 코멘트에서 고쳤던 것과 똑같은 유형의 버그가 오늘
      // 구조 전환으로 재발할 뻔함) - 견적서 합산 기준 getReceivedAmount로 교체.
      if (c.stage === '선금결제' && !isContractedCustomer(c)) reasons.push('선금결제 처리');
      if (c.stage === '잔금결제' && !isContractedCustomer(c)) reasons.push('잔금결제 처리');
      // 2026-08-28(선혜님 요청 - "잔금 리마인더", "다음단계 하자"): 위
      // 두 줄은 딱 그 단계에 있을 때만 걸림 - 그 단계를 지나쳐서
      // 실측준비중/확정견적/시공준비중/시공완료까지 진행됐는데도 여전히
      // 다 못 받은 경우는 못 잡고 있었음. getUnpaidAmount 공용함수로
      // "결제가 진행된 어느 단계든 아직 미수금이 있으면" 놓치지 않게 함.
      // 위 두 항목과 중복돼도 무방(reasons는 Set이 아니라 배열이라
      // 그대로 두 줄 다 뜰 수 있음 - 어차피 아래에서 "결제 처리" 카테고리로
      // 하나로 묶여 표시되므로 사용자에게 중복으로 안 보임).
      var unpaidHere = (typeof getUnpaidAmount === 'function') ? getUnpaidAmount(c) : 0;
      if (unpaidHere > 0 && c.stage !== '선금결제' && c.stage !== '잔금결제') {
        reasons.push('미수금 ' + unpaidHere.toLocaleString() + '원');
      }
      // 2026-10-24: 단계-입금 불일치 안전망. 전액(이상) 입금됐는데 단계가 아직 선금결제/실측준비중/확정견적에 머물면 "단계 확인"으로 알린다.
      // 규칙(DB)이 꺼져 있거나 못 움직인 경우에도 사람이 놓치지 않게 하는 용도(돈 판정은 getPayStatus 한 곳).
      if (['선금결제','실측준비중','확정견적'].indexOf(c.stage) >= 0 && typeof getPayStatus === 'function') {
        var _ps = getPayStatus(c);
        if (_ps && (_ps.state === 'full' || _ps.state === 'over')) reasons.push('완납 단계 확인(현재 ' + getDisplayStageLabel(c) + ' → 다음 단계 잔금결제로 옮겨 주세요)'); // 2026-10-30(N-62): 지금 단계와 다음 단계를 같이 알려 줌(자동 이동 규칙이 보는 다음 단계 = 완납 후 잔금결제)
      }
      // 2026-12-20(N-391 배송 전용): 배송 전용(실측·시공 없음)은 입금이 끝나도 DB 규칙이 시공일 없이는 '잔금결제'에서 안 움직임(시공준비중은 시공일 필요) → 담당자가 직접 옮겨야 하는데 알려 주는 곳이 없었음.
      if (c.stage === '잔금결제' && typeof isDeliveryOnlyCustomer === 'function' && isDeliveryOnlyCustomer(c) && typeof getPayStatus === 'function') {
        var _dps = getPayStatus(c);
        if (_dps && (_dps.state === 'full' || _dps.state === 'over')) reasons.push('발송 처리 필요(입금 완료 · ' + getDisplayStageLabel(c, '시공준비중') + '으로 옮겨 주세요)');
      }
      if (ORDER_STAGES_FOR_ACTION.indexOf(c.stage) >= 0) {
        // 2026-07-21 수정: 예전엔 "5개 항목 전부 미체크"일 때만 발주필요로 떴는데,
        // 하나라도 체크하면 나머지를 깜빡해도 목록에서 사라지는 심각한 버그였음.
        // 이제 "관련 있는 항목 중 하나라도 안 끝난 게 있으면" 정확히 감지함.
        if (typeof hasIncompleteOrder === 'function' && hasIncompleteOrder(c)) reasons.push('발주 필요');
        // 2026-08-06: 견적서는 있는데 품목데이터가 비어서(시험터님 케이스) 조용히
        // "발주할 거 없음"으로 판단돼 처리필요에서 사라지던 문제 — 선혜님이 실제로
        // 발견함("처리필요가 다시 입력해야 뜬다는 게 이상하다"). 데이터가 없어서
        // 판단 자체가 불가능한 경우는 별도 이유로 계속 표시해서 놓치지 않게 함.
        else if (typeof hasOrderDataGap === 'function' && hasOrderDataGap(c)) reasons.push('발주정보 확인 필요(견적서 재입력 필요)');
      }
      // 2026-11-15 N-165 P2: 시공 7일 안인데 발주 미기록이면 '발주 필요'보다 눈에 띄는 문구를 추가(같은 '발주 필요' 묶음에 표시).
      if (typeof getUrgentOrderInfo === 'function') {
        var _urgentYmd = _today.getFullYear() + '-' + String(_today.getMonth() + 1).padStart(2, '0') + '-' + String(_today.getDate()).padStart(2, '0');
        var _urgent = getUrgentOrderInfo(c, _urgentYmd);
        if (_urgent) reasons.push('시공 ' + (_urgent.days === 0 ? '오늘' : 'D-' + _urgent.days + '일') + ' · 발주 미기록: ' + _urgent.missing.join(', '));
      }
      var _todayYmd = _today.getFullYear() + '-' + String(_today.getMonth() + 1).padStart(2, '0') + '-' + String(_today.getDate()).padStart(2, '0'); // (이 함수 안에 todayStr 이름의 지역 변수가 있어 공용 함수를 못 씀)
      // 2026-11-09(N-148): 시공일이 지났는데 아직 '시공준비중'이면 시공완료 처리를 놓쳤을 수 있다(규칙은 시공완료로 자동 이동하지 않음 — 시공 여부는 담당자만 안다).
      // 시공일이 '미정'이거나 오늘 이후면 안 띄운다.
      // 2026-12-23 N-426: 시공 완료 기록(order_status.fieldDone.install)이 있으면 더는 띄우지 않는다
      if (c.stage === '시공준비중' && typeof isInstallDateSet === 'function' && isInstallDateSet(c) && String(c.installDate) < _todayYmd && !(typeof getFieldDone === 'function' && getFieldDone(c, 'install'))) {
        reasons.push('시공일(' + c.installDate + ') 지남 — 시공이 끝났으면 시공완료로 옮겨 주세요');
      }
      if (DAH_PRE_CONTRACT_STAGES.indexOf(c.stage) >= 0 && !c.leadParked) {
        // 2026-11-03 N-85: 알림 기준을 '등록일'이 아니라 서버가 계산한 '마지막 활동(견적서 수정)'으로 통일
        // (대기 리드 자동 이동과 같은 기준). 서버값을 못 받았을 때만 예전 방식(등록일)으로 대신함.
        var _sm = /** @type {any} */ (window)._staleLeadMap;
        if (_sm) {
          if (_sm[c.id] != null) reasons.push(getDisplayStageLabel(c) + ' 후 ' + _sm[c.id] + '일째 진행없음');
        } else if (c.date) {
          var daysSince = Math.floor((_today - new Date(c.date)) / (1000*60*60*24));
          if (daysSince >= LEAD_STALE_DAYS) reasons.push(getDisplayStageLabel(c) + ' 후 ' + daysSince + '일째 진행없음');
        }
      }
      // 2026-12-06 N-248: 같은 이름 고객 2명이 한 칸을 덮어써 한 명의 처리 필요가 사라지던 문제 — 고객 번호(없으면 이름)로 구분
      if (reasons.length > 0) needActionMap[(c.id != null && c.id !== '') ? 'id:' + c.id : 'name:' + c.clientName] = { customer: c, reasons: reasons };
    });
    var needAction = Object.keys(needActionMap).map(function(k) { return needActionMap[k]; });

    // ── 오늘/내일 일정 ───────────────────────────────
    var tomorrow = new Date(_today); tomorrow.setDate(_today.getDate()+1);
    var fmt = function(d) { return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); };
    var todayStr = fmt(_today), tomorrowStr = fmt(tomorrow);
    // 2026-11-04(선혜님 - "돈을 안 주고 견적만 받은 단계를 왜 실측에 올리니, 말이 되니?"): 선금 전(계약 전) 고객의
    // 실측·시공 일정은 홈 일정에 아예 올리지 않음(날짜 데이터는 그대로 두고 화면에서만 뺌). 판정은 isContractedCustomer 한 곳.
    // 상담 방문(c.date)은 계약 전에도 정상 일정이라 그대로 표시.
    var _schedType = function(c, dayStr) {
      var paid = typeof isContractedCustomer === 'function' ? isContractedCustomer(c) : true;
      if (paid && c.measureDate === dayStr) return '실측';
      if (paid && c.installDate === dayStr) return '시공';
      // 2026-11-06 N-132(선혜님 - "결제 안 한 고객이 계속 오늘의 할일에 뜬다"): 새 고객을 등록하면 '방문 예정일'이 오늘로
      // 자동 입력돼 상담 단계 고객이 그날 '방문'으로 떴음. 계약 전 고객은 '방문예약' 단계(실제 예약)일 때만 방문 일정으로 올림.
      if (c.date === dayStr && c.stage === '방문예약') return '방문'; // N-134: 이미 계약한 고객은 실측·시공만, 방문은 계약 전 '방문예약'만
      return '';
    };
    var todaySchedule = customers.filter(function(c) { return _schedType(c, todayStr) !== ''; });
    var tomorrowSchedule = customers.filter(function(c) { return _schedType(c, tomorrowStr) !== ''; });

    // ── HTML 조립 ────────────────────────────────────
    wrap.innerHTML = [

      // 1. 날짜 헤더
      '<div id="sec-hero" style="padding:16px 20px 12px;border-bottom:1px solid var(--border);background:#fff">',
        '<div style="font-size:11px;color:var(--sub);font-weight:700;text-transform:uppercase;letter-spacing:0.04em;letter-spacing:0.06em;margin-bottom:var(--sp-1)">',
          _year + '. ' + _month + '. ' + _date + ' ' + _dowKo,
        '</div>',
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:12px">',
          '<div style="font-size:36px;font-weight:700;color:var(--dark);min-width:0;flex:1">',
            !_goalSet
              ? _month + '월 목표가 아직 설정되지 않았어요'
              : isOver
              ? '🎉 ' + _month + '월 목표 달성!'
              : _month + '월, 목표까지 <span style="color:var(--terra)">' + Math.round(remain/10000).toLocaleString() + '만원</span> 남았어요',
          '</div>',
          '<button onclick="openAdd()" style="height:36px;padding:0 16px;background:var(--orange);color:#fff;border:none;border-radius:var(--r-btn);font-size:12px;font-weight:700;cursor:pointer;font-family:inherit;flex-shrink:0">+ 고객 추가</button>',
        '</div>',
      '</div>',

      // 2. 목표 및 이달 현황 (목표달성률 + KPI 3분할을 하나의 섹션으로 병합)
      '<div id="sec-goal" style="background:#fff;border-bottom:1px solid var(--border)">',
        '<div style="padding:12px 20px">',
          '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px">',
            '<span style="font-size:12px;font-weight:600;color:var(--sub)">이달 목표 달성률</span>',
            '<span style="font-size:12px;font-weight:700;color:' + (isOver ? '#2F6690' : 'var(--terra)') + '">' + (_goalSet ? pct + '% <span style="font-size:12px;font-weight:400;color:var(--sub)">/ ' + goalWan.toLocaleString() + '만원</span>' : '<span style="font-weight:400;color:var(--sub)">이번 달 목표 미설정 (마스터가 설정에서 입력)</span>') + '</span>',
          '</div>',
          '<div style="background:var(--ivory2);border-radius:6px;height:8px;overflow:hidden">',
            '<div style="height:100%;border-radius:6px;width:' + pct + '%;background:' + (isOver ? 'linear-gradient(90deg,#2F6690,#4A85AC)' : 'linear-gradient(90deg,var(--terra),var(--orange))') + ';transition:width 0.8s cubic-bezier(0.4,0,0.2,1)"></div>',
          '</div>',
        '</div>',
        '<div id="sec-kpi" style="display:grid;grid-template-columns:1fr 1fr;gap:1px;background:var(--border);border-top:1px solid var(--border)">',
          '<div style="background:#fff;padding:14px 20px">',
            // 2026-09-01(선혜님 지적 — "이번달 매출(전월마감)이면서 왜 이번달이야??
            // 표현이 명확하지 않은데"): "이번달"이라는 단어가 두 카드 모두에
            // 애매하게 쓰이고 있었음(왼쪽="9월 현재까지", 오른쪽="8월 최종"인데
            // 둘 다 "이번달"로만 표현됨) - 실제 월 숫자를 라벨에 직접 넣어서
            // 모호함 자체를 없앰.
            '<div style="font-size:11px;font-weight:700;color:var(--sub);letter-spacing:0.08em;margin-bottom:6px;text-transform:uppercase">' + _month + '월 매출(진행중)</div>',
            '<div style="font-size:26px;font-weight:700;color:var(--dark);line-height:1">' + Math.round(thisMonthRev).toLocaleString() + '<span style="font-size:12px;font-weight:400;color:var(--sub)">원</span></div>',
          '</div>',
          '<div style="background:#fff;padding:14px 20px">',
            '<div style="font-size:11px;font-weight:700;color:var(--sub);letter-spacing:0.08em;margin-bottom:6px;text-transform:uppercase">' + (_prevMonthDate.getMonth()+1) + '월 매출(마감)</div>',
            '<div style="font-size:26px;font-weight:700;color:var(--dark);line-height:1">' + Math.round(lastMonthRev).toLocaleString() + '<span style="font-size:12px;font-weight:400;color:var(--sub)">원</span></div>',
          '</div>',
          '<div style="background:#fff;padding:14px 20px">',
            '<div id="kpi-consult" style="font-size:11px;font-weight:700;color:var(--sub);letter-spacing:0.08em;margin-bottom:6px;text-transform:uppercase">' + _month + '월 상담건수</div>',
            '<div style="font-size:26px;font-weight:700;color:var(--dark);line-height:1">' + thisMonthConsults + '<span style="font-size:12px;font-weight:400;color:var(--sub)">건</span></div>',
            '<div style="font-size:10px;color:var(--sub);margin-top:2px">' + _month + '월에 방문(등록) 예정일이 든 고객 · ' + _kpiScope + '</div>',
          '</div>',
          '<div style="background:#fff;padding:14px 20px">',
            '<div id="kpi-newcontract" style="font-size:11px;font-weight:700;color:var(--sub);letter-spacing:0.08em;margin-bottom:6px;text-transform:uppercase">' + _month + '월 계약건수</div>',
            '<div style="font-size:26px;font-weight:700;color:var(--dark);line-height:1">' + thisMonthNewContracts + '<span style="font-size:12px;font-weight:400;color:var(--sub)">건</span></div>',
            '<div style="font-size:10px;color:var(--sub);margin-top:2px">' + _month + '월에 선금이 처음 들어온 고객 · ' + _kpiScope + '</div>',
          '</div>',
          '<div style="background:#fff;padding:14px 20px">',
            '<div style="font-size:11px;font-weight:700;color:var(--sub);letter-spacing:0.08em;margin-bottom:6px;text-transform:uppercase">전체 고객</div>',
            '<div style="font-size:26px;font-weight:700;color:var(--dark);line-height:1">' + customers.length + '<span style="font-size:12px;font-weight:400;color:var(--sub)">명</span></div>',
          '</div>',
        '</div>',
      '</div>',

      // 3. 스테이지 현황 칩
      '<div id="sec-stage" style="background:#fff;padding:14px 20px 12px;border-bottom:1px solid var(--border)">',
        '<div style="font-size:11px;font-weight:700;color:var(--sub);letter-spacing:0.08em;margin-bottom:10px;text-transform:uppercase">진행 현황</div>',
        '<div style="display:flex;gap:6px;flex-wrap:wrap">',
          DAH_STAGE_ORDER.map(function(stage) {
            var cnt = stageCounts[stage] || 0;
            var isGray = DAH_PRE_CONTRACT_STAGES.indexOf(stage) >= 0;
            var isGreen = stage === '시공완료';
            var bg    = isGray ? '#F0EFEC' : isGreen ? '#EAF3F0' : 'var(--bg-org)';
            var color = isGray ? '#8A8378' : isGreen ? '#2F6690' : 'var(--terra)';
            var bdr   = isGray ? '#8A8378' : isGreen ? '#2F6690' : 'var(--terra)';
            return '<div style="display:flex;align-items:center;gap:6px;padding:6px 12px;border-radius:var(--r-btn);border:1.5px solid ' + bdr + ';background:' + bg + '">' +
              '<span style="font-size:11px;font-weight:800;color:' + color + ';line-height:1">' + cnt + '</span>' +
              '<span style="font-size:12px;font-weight:600;color:' + color + '">' + stage + '</span>' +
            '</div>';
          }).join(''),
        '</div>',
      '</div>',

      // 2026-08-31(선혜님 지적 - "보기 편한 구도인거 같니??"로 발견):
      // sec-todo/sec-staff-perf 각각에 grid-row를 지정하니, 왼쪽 컬럼
      // (3개 행)과 grid 행을 공유하게 되어 서로의 높이에 영향을 줌 -
      // 오른쪽 두 섹션을 wrapper 하나로 감싸서, 이 wrapper 자체만
      // grid 2열에 배치하고 내부는 일반 흐름(세로로 자연스럽게 쌓임)을
      // 쓰게 함 - 왼쪽 컬럼과 완전히 독립적으로 높이가 정해짐.
      '<div id="home-right-col">',

      // 2026-09-11(선혜님 지시 — 신규리드 선착순 배정): staff_name이
      // '미배정'인 고객을 전체 실장에게 노출하고, 먼저 "내가 담당할게요"를
      // 누른 사람이 담당자가 됨(RLS: 미배정 상태는 전체 조회/수정 허용하도록
      // 정책 변경 완료). PATCH 시 staff_name=eq.미배정 조건을 그대로 걸어서,
      // 두 사람이 거의 동시에 눌러도 먼저 반영된 한 명만 성공(낙관적 락 —
      // optimistic-lock-check.js와 같은 원리). 아직 실제 알림(웹훅/알림톡)
      // 채널이 없어서 "30분 경과"는 카톡 알림 대신 화면에서 빨간 강조로 대체.
      (function() {
        var unassigned = unassignedPool;
        if (unassigned.length === 0) return '';
        var nowTs = Date.now();
        var rows = unassigned.map(function(c) {
          var createdTs = c.createdAt ? new Date(c.createdAt).getTime() : null;
          var overdue = createdTs && (nowTs - createdTs) > 30 * 60 * 1000;
          return '<div style="display:flex;align-items:center;justify-content:space-between;padding:10px 20px;border-bottom:1px solid var(--border)' + (overdue ? ';background:#FFF3F0' : '') + '">' +
            '<div style="min-width:0">' +
              '<div style="font-size:12px;font-weight:700;color:var(--dark)">' + escHtml(c.clientName||'') + (overdue ? ' <span style="color:#E4483A;font-size:10px;font-weight:700">30분 경과</span>' : '') + '</div>' +
              '<div style="font-size:11px;color:var(--sub)">' + escHtml(c.phone||'') + '</div>' +
            '</div>' +
            '<button data-cid="' + escHtml(c.id||'') + '" data-cname="' + escHtml((c.clientName||'').replace(/"/g,'')) + '" onclick="claimUnassignedCustomer(this)" ' +
              'style="flex-shrink:0;padding:7px 12px;min-height:32px;background:var(--dark);color:#fff;border:none;border-radius:10px;font-size:11px;font-weight:700;cursor:pointer;font-family:inherit">내가 담당할게요</button>' +
          '</div>';
        }).join('');
        return '<div id="sec-unassigned" style="background:#fff;border-bottom:1px solid var(--border)">' +
          '<div style="padding:14px 20px 10px;display:flex;align-items:center;justify-content:space-between">' +
            '<span style="font-size:11px;font-weight:700;color:var(--sub);letter-spacing:0.08em;text-transform:uppercase">미배정 고객</span>' +
            '<span style="font-size:12px;font-weight:700;color:var(--terra);background:var(--bg-org);padding:2px 8px;border-radius:10px">' + unassigned.length + '명</span>' +
          '</div>' + rows +
        '</div>';
      })(),

      // 4. 지금 챙길 것 (처리필요 + 오늘/내일 일정을 하나로 병합)
      '<div id="sec-todo" style="background:#fff;border-bottom:1px solid var(--border)">',
        '<div style="padding:14px 20px 10px;display:flex;align-items:center;justify-content:space-between">',
          '<span style="font-size:11px;font-weight:700;color:var(--sub);letter-spacing:0.08em;text-transform:uppercase">처리 필요</span>',
          needAction.length > 0 ? '<span style="font-size:12px;font-weight:700;color:var(--terra);background:var(--bg-org);padding:2px 8px;border-radius:10px">' + needAction.length + '명</span>' : '',
        '</div>',
        needAction.length === 0
          ? '<div class="empty-inline">처리 필요한 항목이 없습니다 <svg width="13" height="13" viewBox="0 0 20 20" style="vertical-align:-2px"><circle cx="10" cy="10" r="10" fill="#2F6690"/><path d="M6 10l3 3 5-6" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg></div>'
          : (function(){
              // 2026-08-06: 사유별로 그룹화(결제처리/발주필요/리드팔로업) — 선혜님 요청.
              // 예전엔 다 섞인 flat 목록이라 "지금 결제처리부터 몰아서 하고 싶다" 같은
              // 작업이 어려웠음. 한 고객이 여러 사유에 해당하면(예: 선금결제 처리 +
              // 발주 필요 둘 다) 해당하는 그룹에 각각 나타남 — 그룹별로 그 사유만 표시.
              function renderRow(c, reasonText, targetTab, showParkBtn) {
                var isLongReason = String(reasonText||'').length > 16;
                var stageColor = (DAH_PRE_CONTRACT_STAGES.indexOf(c.stage) >= 0) ? '#8A8378' : (c.stage === '시공완료') ? '#2F6690' : 'var(--terra)';
                // 2026-08-28(선혜님 지시 - "3번만 지우고 나머지는 살려보자"):
                // parkLeadFromHome(홈화면에서 바로 리드를 "대기중"으로 보관
                // 처리하는 기능, 2026-08-02 신규)이 UI 연결이 끊겨서 죽은
                // 코드로 남아있던 걸 되살림 - 리드 팔로업 항목에만 "보관"
                // 버튼을 추가.
                var parkBtnHtml = showParkBtn
                  ? '<button data-cname="' + escHtml((c.clientName||'').replace(/"/g,'')) + '" data-cid="' + escHtml(c.id||'') + '" onclick="event.stopPropagation();parkLeadFromHome(this)" ' +
                    'style="flex-shrink:0;padding:5px 10px;min-height:28px;background:#fff;border:1px solid var(--border);border-radius:8px;font-size:10px;font-weight:700;color:var(--sub);cursor:pointer;font-family:inherit">보관</button>'
                  : '';
                return '<div data-cname="' + escHtml((c.clientName||'').replace(/"/g,'')) + '" data-cid="' + escHtml(c.id||'') + '" data-tab="' + targetTab + '" onclick="openDetail(this.getAttribute(\'data-cname\'),this.getAttribute(\'data-cid\')||undefined,this.getAttribute(\'data-tab\'))" ' +
                  'style="padding:10px 20px;border-top:1px solid var(--ivory2);display:flex;align-items:center;gap:var(--sp-3);cursor:pointer"><div style="width:6px;height:6px;border-radius:50%;background:' + stageColor + ';flex-shrink:0"></div>' +
                  '<div style="flex:1;min-width:0">' +
                    '<div style="display:flex;align-items:center;gap:6px">' +
                      '<span style="font-size:12px;font-weight:700;color:var(--dark);overflow:hidden;white-space:nowrap;text-overflow:ellipsis">' + escHtml(c.clientName||'') + '</span>' +
                      '<span style="font-size:10px;font-weight:700;color:' + stageColor + ';background:' + (stageColor==='var(--terra)'?'var(--bg-org)':'#F0F0F0') + ';padding:1px 6px;border-radius:6px;flex-shrink:0">' + escHtml(getDisplayStageLabel(c)||'') + '</span>' +
                    '</div>' +
                    '<div style="font-size:11px;color:var(--sub);margin-top:2px">' + escHtml(c.phone||'') + '</div>' +
                    // 2026-11-09: 긴 사유(시공일 지남 안내 등)는 오른쪽 칸에 넣으면 이름 칸이 0폭으로 눌려
                    // 이름이 사라지고 글자가 겹쳤음(선혜님 화면 캡처) → 이름 아래 줄로 내려 줄바꿈 허용.
                    (isLongReason ? '<div style="font-size:11px;font-weight:700;color:' + stageColor + ';margin-top:3px;line-height:1.4;word-break:keep-all">' + escHtml(reasonText) + '</div>' : '') +
                  '</div>' +
                  (isLongReason ? '' : '<span style="font-size:11px;font-weight:700;color:' + stageColor + ';flex-shrink:0;text-align:right">' + escHtml(reasonText) + '</span>') +
                  parkBtnHtml +
                  '<span style="color:var(--sub);font-size:14px;flex-shrink:0">›</span>' +
                '</div>';
              }
              var groups = [
                { title: '결제 처리', test: function(r){ return r.indexOf('선금결제 처리')>=0 || r.indexOf('잔금결제 처리')>=0 || r.indexOf('미수금')>=0 || r.indexOf('완납 단계 확인')>=0 || r.indexOf('발송 처리 필요')>=0; }, tab: 'pay' },
                { title: '발주 필요', test: function(r){ return r.indexOf('발주 필요')>=0 || r.indexOf('발주정보 확인 필요')>=0 || r.indexOf('발주 미기록')>=0; }, tab: 'order' },
                { title: '시공 확인', test: function(r){ return r.indexOf('시공일(')>=0 && r.indexOf('지남')>=0; }, tab: 'info' },
                { title: '리드 팔로업', test: function(r){ return r.indexOf('진행없음')>=0; }, tab: 'info', park: true }
              ];
              // 2026-11-12(N-150 안전망): 새 사유를 추가하고 그룹을 깜빡하면 '건수만 잡히고 화면엔 안 보이는' 일이 있었음(11-09 시공 확인).
              // 위 어느 그룹에도 안 맞는 사유는 마지막 '기타 확인' 그룹으로 반드시 보여 준다.
              var _mainGroups = groups.slice();
              groups.push({ title: '기타 확인', test: function(r){ return !_mainGroups.some(function(g){ return g.test(r); }); }, tab: 'info' });
              // 2026-12-05 N-247 홈개선 1번: 한 고객 = 한 줄(사유는 줄마다), 급한 순, 5건만 보이고 나머지는 '더 보기', 리드 팔로업은 접힘.
              function groupOf(r) { for (var gi = 0; gi < groups.length; gi++) { if (groups[gi].test(r)) return groups[gi]; } return groups[groups.length - 1]; }
              function reasonUrgency(r) {
                if (r.indexOf('시공일(') >= 0 && r.indexOf('지남') >= 0) return 0;
                if (r.indexOf('발주 미기록') >= 0) { var m = r.match(/D-(\d+)/); return 2 + (m ? Number(m[1]) : (r.indexOf('오늘') >= 0 ? 0 : 7)) / 100; }
                if (r.indexOf('선금결제 처리') >= 0 || r.indexOf('잔금결제 처리') >= 0 || r.indexOf('미수금') >= 0 || r.indexOf('완납 단계 확인') >= 0 || r.indexOf('발송 처리 필요') >= 0) return 1;
                if (r.indexOf('발주 필요') >= 0 || r.indexOf('발주정보 확인 필요') >= 0) return 3;
                return 4;
              }
              // 2026-12-23 N-426: 빨강은 '오늘 안 하면 문제'만. 시공일 지남은 주황(확인 필요), 진행 중인 정상 미수금은 회색(참고).
              function reasonColor(u, text, c) {
                var t = String(text || '');
                if (t.indexOf('시공일(') >= 0 && t.indexOf('지남') >= 0) return '#D9822B';
                if (t.indexOf('미수금') === 0 && c && c.stage !== '시공완료') return '#8A8378';
                return u < 3 ? '#C0392B' : (u < 4 ? 'var(--terra)' : '#8A8378');
              }
              var mergedItems = [], leadItems = [];
              needAction.forEach(function(item){
                var main = item.reasons.filter(function(r){ return !groupOf(r).park; });
                if (main.length === 0) { leadItems.push(item); return; }
                // N-212: 급한 '발주 미기록'이 있으면 일반 '발주 필요'는 숨김(한 사유로)
                if (main.some(function(r){ return r.indexOf('발주 미기록') >= 0; })) main = main.filter(function(r){ return !(r.indexOf('발주 필요') >= 0 && r.indexOf('발주 미기록') < 0); });
                var rs = main.map(function(r){ return { text: r, g: groupOf(r), u: reasonUrgency(r) }; }).sort(function(x, y){ return x.u - y.u; });
                mergedItems.push({ customer: item.customer, rs: rs, u: rs[0].u });
              });
              mergedItems.sort(function(x, y){ return x.u - y.u || String(x.customer.clientName).localeCompare(String(y.customer.clientName), 'ko'); });
              function renderMerged(it) {
                var c = it.customer, top = it.rs[0];
                var lines = it.rs.map(function(x){
                  var col = reasonColor(x.u, x.text, c);
                  var _fdBtn = (String(x.text).indexOf('시공일(') >= 0 && String(x.text).indexOf('지남') >= 0 && typeof dahFieldDoneCanAct === 'function' && dahFieldDoneCanAct(c))
                    ? '<button type="button" data-fd-act="do" data-fd-kind="install" data-fd-home="1" data-fd-id="' + escHtml(c.id || '') + '" style="margin-left:6px;padding:3px 9px;min-height:24px;border-radius:8px;border:1px solid #D9822B;background:#fff;color:#D9822B;font-size:10px;font-weight:700;font-family:inherit;cursor:pointer">시공 완료</button>' : '';
                  return '<div style="font-size:11px;font-weight:700;color:' + col + ';margin-top:3px;line-height:1.4;word-break:keep-all">' + (String(x.text).indexOf(x.g.title) === 0 ? '' : '<span style="font-size:10px;background:#F0F0F0;color:var(--sub);padding:0 5px;border-radius:5px;margin-right:5px">' + x.g.title + '</span>') + escHtml(x.text) + _fdBtn + '</div>';
                }).join('');
                return '<div data-cname="' + escHtml((c.clientName||'').replace(/"/g,'')) + '" data-cid="' + escHtml(c.id||'') + '" data-tab="' + top.g.tab + '" onclick="openDetail(this.getAttribute(\'data-cname\'),this.getAttribute(\'data-cid\')||undefined,this.getAttribute(\'data-tab\'))" ' +
                  'style="padding:10px 20px;border-top:1px solid var(--ivory2);display:flex;align-items:center;gap:var(--sp-3);cursor:pointer"><div style="width:6px;height:6px;border-radius:50%;background:' + reasonColor(it.u, top.text, c) + ';flex-shrink:0"></div>' +
                  '<div style="flex:1;min-width:0"><div style="display:flex;align-items:center;gap:6px">' +
                    '<span style="font-size:12px;font-weight:700;color:var(--dark);overflow:hidden;white-space:nowrap;text-overflow:ellipsis">' + escHtml(c.clientName||'') + '</span>' +
                    '<span style="font-size:10px;font-weight:700;color:var(--sub);background:#F0F0F0;padding:1px 6px;border-radius:6px;flex-shrink:0">' + escHtml(getDisplayStageLabel(c)||'') + '</span>' +
                    '</div><div style="font-size:11px;color:var(--sub);margin-top:2px">' + escHtml(c.phone||'') + '</div>' + lines + '</div><span style="color:var(--sub);font-size:14px;flex-shrink:0">›</span></div>';
              }
              var LIMIT = 5, html = '';
              var _tw = /** @type {any} */ (window);
              var moreOpen = !!_tw._todoMoreOpen, leadOpen = !!_tw._todoLeadsOpen;
              var shown = mergedItems.slice(0, LIMIT), hidden = mergedItems.slice(LIMIT);
              html += '<div style="padding:8px 20px 2px;background:var(--ivory1);display:flex;flex-wrap:wrap;justify-content:space-between;gap:4px"><span style="font-size:11px;font-weight:700;color:var(--sub)">고객 ' + mergedItems.length + '명</span><span style="font-size:10px;color:var(--sub)"><span style="color:#C0392B">●</span> 빨강 지금 처리 · <span style="color:var(--terra)">●</span> 주황 곧 처리 · <span style="color:#8A8378">●</span> 회색 참고</span></div>';
              html += shown.map(renderMerged).join('');
              if (hidden.length) {
                html += '<div id="todo-more-rows" style="display:' + (moreOpen ? 'block' : 'none') + '">' + hidden.map(renderMerged).join('') + '</div>';
                html += '<div onclick="window._todoMoreOpen=!window._todoMoreOpen;renderHome(true)" style="padding:10px 20px;border-top:1px solid var(--ivory2);font-size:12px;font-weight:700;color:var(--terra);cursor:pointer;text-align:center">' + (moreOpen ? '접기 ▴' : '나머지 ' + hidden.length + '명 더 보기 ▾') + '</div>';
              }
              if (leadItems.length) {
                var leadG = groups.filter(function(g){ return g.park; })[0];
                html += '<div onclick="window._todoLeadsOpen=!window._todoLeadsOpen;renderHome(true)" style="padding:8px 20px;background:var(--ivory1);cursor:pointer;display:flex;justify-content:space-between"><span style="font-size:11px;font-weight:700;color:var(--sub)">리드 팔로업 ' + leadItems.length + '명</span><span style="font-size:11px;color:var(--sub)">' + (leadOpen ? '접기 ▴' : '펼치기 ▾') + '</span></div>';
                html += '<div id="todo-lead-rows" style="display:' + (leadOpen ? 'block' : 'none') + '">' + leadItems.map(function(item){
                  return item.reasons.map(function(r){ return renderRow(item.customer, r, leadG.tab, true); }).join('');
                }).join('') + '</div>';
              }
              return html;
            })(),
        '<div style="padding:12px 20px 10px;border-top:1px solid var(--border);margin-top:2px">',
          '<span style="font-size:11px;font-weight:700;color:var(--sub);letter-spacing:0.08em;text-transform:uppercase">오늘/내일 일정</span>',
        '</div>',
        (todaySchedule.length === 0 && tomorrowSchedule.length === 0)
          ? '<div class="empty-inline">예정된 일정이 없습니다</div>'
          : [].concat(
              todaySchedule.map(function(c) {
                var type = _schedType(c, todayStr);
                var targetTab2 = (type === '실측' || type === '시공') ? 'order' : 'info';
                return '<div data-cname="' + escHtml((c.clientName||'').replace(/"/g,'')) + '" data-cid="' + escHtml(c.id||'') + '" data-tab="' + targetTab2 + '" onclick="openDetail(this.getAttribute(\'data-cname\'),this.getAttribute(\'data-cid\')||undefined,this.getAttribute(\'data-tab\'))" ' +
                  'style="padding:12px 20px;border-top:1px solid var(--ivory2);display:flex;align-items:center;gap:var(--sp-3);cursor:pointer">' +
                  '<div style="width:34px;height:34px;border-radius:50%;background:var(--bg-org);display:flex;align-items:center;justify-content:center;flex-shrink:0">' +
                    '<span style="font-size:12px;font-weight:700;color:var(--terra)">오늘</span>' +
                  '</div>' +
                  '<div style="flex:1">' +
                    '<div style="font-size:12px;font-weight:700;color:var(--dark)">' + escHtml(c.clientName||'') + '</div>' +
                    '<div style="font-size:11px;color:var(--sub);margin-top:2px">' + escHtml(type) + ' · ' + escHtml(c.addr||'주소 미입력') + '</div>' +
                  '</div>' +
                '</div>';
              }),
              tomorrowSchedule.map(function(c) {
                var type = _schedType(c, tomorrowStr);
                var targetTab3 = (type === '실측' || type === '시공') ? 'order' : 'info';
                return '<div data-cname="' + escHtml((c.clientName||'').replace(/"/g,'')) + '" data-cid="' + escHtml(c.id||'') + '" data-tab="' + targetTab3 + '" onclick="openDetail(this.getAttribute(\'data-cname\'),this.getAttribute(\'data-cid\')||undefined,this.getAttribute(\'data-tab\'))" ' +
                  'style="padding:12px 20px;border-top:1px solid var(--ivory2);display:flex;align-items:center;gap:var(--sp-3);cursor:pointer">' +
                  '<div style="width:34px;height:34px;border-radius:50%;background:var(--ivory2);display:flex;align-items:center;justify-content:center;flex-shrink:0">' +
                    '<span style="font-size:11px;font-weight:700;color:var(--sub)">내일</span>' +
                  '</div>' +
                  '<div style="flex:1">' +
                    '<div style="font-size:12px;font-weight:700;color:var(--dark)">' + escHtml(c.clientName||'') + '</div>' +
                    '<div style="font-size:11px;color:var(--sub);margin-top:2px">' + escHtml(type) + ' · ' + escHtml(c.addr||'주소 미입력') + '</div>' +
                  '</div>' +
                '</div>';
              })
            ).join(''),
      '</div>',

      // 5. 담당자별 성과 (마스터 전용, 기본 접힘 — 펼쳐진 섹션 개수에 안 잡히도록)
      // 2026-07-20: 예전엔 월 구분 없이 전체 누적이라 인센티브 정산에 못 썼음.
      // 이제 "이번달" 입금(선금/잔금) 기준으로 집계 — 매달 정산 가능하도록 수정.
      // 2026-08-31(선혜님 지적 — "9월이 됐는데 8월분 매출은 보여야 인센을
      // 정리할 수 있는데 왜 안되지"): 이 섹션이 "이번달"(_thisMonthKey)만
      // 계산하고 있어서, 매달 1일에 열어보면 항상 0에 가까운 이번달 것만
      // 보이고 정작 인센티브 정산에 필요한 "방금 마감된 지난달" 실적은
      // 볼 방법이 아예 없었음 - "이번달/지난달" 토글 추가.
      (function() {
        if (!isMasterUser()) return '';
        var staffPerfMonthKey = (window._staffPerfViewMode === 'prev') ? _prevMonthKey : _thisMonthKey;
        var byStaff = typeof getMonthStaffPerformance === 'function'
          ? getMonthStaffPerformance(customers, staffPerfMonthKey)
          : {};
        // 2026-08-28(선혜님 요청 — "담당자별 실적 비교"): 오늘 만든 공용
        // 뱃지함수(renderStaffBadge, dash-utils.js)로 통일(체크리스트
        // 24번 - 이 화면만 따로 하드코딩된 뱃지를 쓰고 있었음), 매출
        // 큰 순서로 정렬해서 한눈에 비교되게 함.
        var staffNames = Object.keys(byStaff).sort(function(a, b) { return byStaff[b].rev - byStaff[a].rev; });
        var rows = staffNames.map(function(s, idx) {
          var rankBadge = staffNames.length > 1 ? '<span style="font-size:10px;font-weight:700;color:' + (idx===0?'var(--terra)':'var(--sub)') + ';margin-right:4px">' + (idx+1) + '위</span>' : '';
          return '<div style="padding:10px 20px;border-top:1px solid var(--ivory2);display:flex;align-items:center">' +
            (typeof renderStaffBadge === 'function' ? renderStaffBadge(s, 28) : '<div style="width:28px;height:28px;border-radius:50%;background:var(--dark);color:#fff;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;flex-shrink:0">' + (s[0]||'?') + '</div>') +
            '<div style="flex:1;font-size:12px;font-weight:700;color:var(--dark);margin-left:10px">' + rankBadge + s + '</div>' +
            '<div style="text-align:right">' +
              '<div style="font-size:12px;font-weight:700;color:var(--dark)">' + Math.round(byStaff[s].rev).toLocaleString() + '원</div>' +
              '<div style="font-size:11px;color:var(--sub)">' + byStaff[s].count + '건</div>' +
            '</div>' +
          '</div>';
        }).join('');
        var isPrev = window._staffPerfViewMode === 'prev';
        var toggleHtml = '<div style="display:flex;gap:6px" onclick="event.stopPropagation()">' +
          '<button onclick="window._staffPerfViewMode=\'this\';renderHome(true);" style="padding:3px 10px;border-radius:6px;border:1px solid var(--border);background:' + (!isPrev?'var(--dark)':'#fff') + ';color:' + (!isPrev?'#fff':'var(--sub)') + ';font-size:10px;font-weight:700;cursor:pointer;font-family:inherit">' + parseInt(_thisMonthKey.slice(5), 10) + '월(이번달)</button>' +
          '<button onclick="window._staffPerfViewMode=\'prev\';renderHome(true);" style="padding:3px 10px;border-radius:6px;border:1px solid var(--border);background:' + (isPrev?'var(--dark)':'#fff') + ';color:' + (isPrev?'#fff':'var(--sub)') + ';font-size:10px;font-weight:700;cursor:pointer;font-family:inherit">' + parseInt(_prevMonthKey.slice(5), 10) + '월(지난달)</button>' +
        '</div>';
        // 2026-08-31(선혜님 지적 — "확인해보고 검토하고 말하니?? 없잖아"로
        // 스크린샷을 직접 찍어보고서야 발견): 토글 버튼을 누르면
        // renderHome(true)가 전체 홈 화면을 처음부터 다시 그리는데, 이
        // 아코디언 섹션이 항상 "닫힘"(display:none) 상태로 새로 만들어져서,
        // 데이터는 바뀌어도 화면이 접힌 채로 다시 렌더링되어 사용자 눈에는
        // 아무 반응이 없는 것처럼 보였음(코드 리뷰나 텍스트 검증만으로는
        // 못 잡고, 실제 화면을 봐야만 드러나는 버그였음). 펼침 상태를
        // 전역변수로 기억해뒀다가 렌더링 시 반영 + 헤더 클릭시에도 갱신.
        var wasOpen = !!window._staffPerfExpanded;
        return (
          '<div id="sec-staff-perf" style="background:#fff;border-bottom:1px solid var(--border)">' +
            '<div style="padding:14px 20px;display:flex;align-items:center;justify-content:space-between;cursor:pointer" onclick="window._staffPerfExpanded=!window._staffPerfExpanded;toggleHomeAccordion(this)">' +
              '<span style="font-size:11px;font-weight:700;color:var(--sub);letter-spacing:0.08em;text-transform:uppercase">' + (isPrev ? parseInt(_prevMonthKey.slice(5), 10) + '월(지난달)' : parseInt(_thisMonthKey.slice(5), 10) + '월(이번달)') + ' 담당자별 성과</span>' +
              toggleHtml +
            '</div>' +
            '<div style="display:' + (wasOpen?'block':'none') + '">' + (rows || '<div style="padding:14px 20px;font-size:12px;color:var(--sub);text-align:center">해당 기간에 담당자별 실적이 없어요</div>') + '</div>' +
          '</div>'
        );
      })(),

      '</div>', // 오른쪽 컬럼 wrapper 닫기

    ].join('');

    // 목표 달성률 바 업데이트
    if (typeof renderGoalProgress === 'function') renderGoalProgress(thisMonthRev);

    applyPermissions();

    // 2026-09-11(선혜님 - "그럼 아무 문제가 없다고??"로 발견): 고객/견적
    // 저장 실패 백업이 조용히 쌓이기만 하고 아무도 확인할 방법이 없던
    // 문제 - 홈 화면 열릴 때마다 확인해서, 남아있으면 눈에 띄게 배너로 알림.
    if (typeof renderFailedSavesBanner === 'function') renderFailedSavesBanner();
    // 2026-12-09(N-275 3단계): 배너를 먼저 그린 뒤, 서버와 대조해 이미 낡은 백업은 보관함으로 옮기고 배너를 다시 그림(판정불가는 그대로 둠)
    if (typeof reconcileFailedSaves === 'function') reconcileFailedSaves(function (r) { if (r && typeof renderFailedSavesBanner === 'function') renderFailedSavesBanner(); });
    // N-275 6단계: 보관한 지 30일 넘고 내용이 이미 서버에 그대로 있는 것만 보관함에서 정리(나머지는 계속 보관)
    if (typeof expireArchivedFailedSaves === 'function') expireArchivedFailedSaves(function (x) { if (x && x.deleted && typeof renderFailedSavesBanner === 'function') renderFailedSavesBanner(); });
    if (typeof renderIntegrityBanner === 'function') renderIntegrityBanner();

    // 빠른이동 내비게이션 (PC 전용)
    if (typeof renderQuickNav === 'function') {
      var homeNavItems = [
        {id:'sec-goal', label:'목표·현황'},
        {id:'sec-stage', label:'진행현황'},
        {id:'sec-todo', label:'지금챙길것'}
      ];
      if (isMasterUser() && document.getElementById('sec-staff-perf')) {
        homeNavItems.push({id:'sec-staff-perf', label:'담당자성과'});
      }
      renderQuickNav(homeNavItems);
    }
  };

  // 2026-08-04: loadCustomersAsync(renderHome)처럼 콜백으로 호출되면 첫 인자에
  // 고객배열이 들어오는데, 예전엔 이게 skipServerFetch 자리에서 항상 truthy로
  // 오판되어 의도와 다른 분기를 타고 있었음(결과값은 우연히 같아서 안 보였지만
  // 설계상 위험한 패턴). 진짜 boolean true일 때만 스킵하도록 엄격비교로 수정.
  if (skipServerFetch === true) {
    doRender(loadCustomers());
  } else {
    loadCustomersAsync(doRender);
  }
}

// 홈 화면 접이식 섹션(담당자별 성과 등) 토글 — 헤더 클릭시 바로 아래 형제 요소를 펼침/접음
function toggleHomeAccordion(headerEl) {
  var body = headerEl.nextElementSibling;
  if (!body) return;
  var arrow = headerEl.querySelector('span:last-child');
  var isOpen = body.style.display !== 'none';
  body.style.display = isOpen ? 'none' : 'block';
  if (arrow) arrow.textContent = isOpen ? '▸' : '▾';
}

