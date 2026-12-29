/* ══════════════════════════════════════════════════
   DAH 대시보드 — 매출 차트 기능
   홈화면 미니차트, 매출탭 상세차트(일/주/월/년별) 관련 함수 모음.
   ══════════════════════════════════════════════════ */

/* ══════════════════════════════════════════════════
   DAH 대시보드 — 매출 계산 공용 함수 (2026-07-20 통일)
   ──────────────────────────────────────────────────
   배경: 매출 계산 방식이 화면마다 3가지로 제각각이었음
   (일정화면=선금·잔금 정확분리 / 매출화면=등록일+전체금액 /
   홈화면=선금일만+잔금누락). 아래 splitCustomerPayments()를
   모든 화면이 공통으로 쓰도록 통일함.

   규칙: 선금이 입금된 달엔 선금액만, 잔금이 입금된 달엔 잔금액만
   반영. 성과매출(직원 인센티브 기준)도 선금:잔금 입금액 비율로
   나눠서 각각의 입금월에 반영. 아직 입금 기록이 없는(예전) 고객은
   계약일 기준으로 폴백(하위호환).
   ══════════════════════════════════════════════════ */
function isLegacyNoPaymentRecord(c) {
  if (/플러그|Pluuug/.test(c.memo || '')) return true;
  if (!c.date) return false;
  var daysSince = Math.floor((new Date() - new Date(c.date)) / 86400000);
  return daysSince >= 7; // 등록일로부터 일주일 넘게 지났는데 입금기록이 없으면 예전 방식 데이터로 간주
}

// 2026-08-05: 9단계 체계 - 계약(선금결제) 이전 3단계는 매출/전환 계산에서 제외
// 계약 이전 3단계는 shared-common-utils.js의 DAH_PRE_CONTRACT_STAGES 한 곳에만 있음(2026-09-29 코드정리)
var PRE_CONTRACT_STAGES = DAH_PRE_CONTRACT_STAGES;

function splitCustomerPayments(c) {
  // 2026-09-21(선혜님 - "위 내용 코드 정리해줘 버그가 많을꺼 같은데" 요청
  // 으로 전수 점검 중 발견): 결제를 견적서 단위로 전환(e2c5e63)한 뒤,
  // 매출(목표 달성률) 계산의 핵심인 이 함수가 여전히 customers 레벨
  // c.depositAmount/balanceAmount만 보고 있었음 - 견적서가 여러 건인
  // 고객은 각 견적서에 저장된 실제 결제가 매출 집계에 전혀 안 잡히는
  // 심각한 회귀가 될 뻔했음(getAllEstPays로 이 고객의 모든 견적서 결제를
  // 각각 가져와 견적서별로 독립적으로 배분). 이관 데이터처럼
  // performanceRevenue가 별도로 명시된 경우(대개 견적서 자체가 없는
  // 예전 방식 고객)는 기존처럼 그 값을 그대로 존중.
  var perfOverride = Number(c.performanceRevenue) || 0;
  var allPays = getAllEstPays(c);
  var parts = /** @type {Array<{date: string, revenue: number, perf: number, isRefund?: boolean, cancel?: boolean}>} */ ([]);
  var anyPaid = false;
  allPays.forEach(function(estPay){
    var dep = estPay.depositAmount;
    var depDate = estPay.depositDate;
    var bal = estPay.balanceAmount;
    var balDate = estPay.balanceDate;
    var extraRows = estPay.extraRows || [];
    var extraAmount = estPay.extraAmount || 0;
    var totalPaid = dep + bal + extraAmount;
    var refundsForEst = (estPay.refunds || []).filter(function(r){ return r.amount > 0 && r.refundDate; });
    if (totalPaid <= 0 && refundsForEst.length === 0) return;
    anyPaid = true;
    // 2026-08-04: 성과매출 배분 비율의 분모가 잘못됐던 버그 수정 — 예전엔
    // totalPaid(지금까지 실제 입금된 금액)로 나눠서, 계약금만 들어온 시점엔
    // totalPaid가 곧 계약금 자체와 같아지므로 비율이 항상 100%로 계산됨(아직
    // 잔금도 안 들어왔는데 성과매출 전액이 잡히는 문제). 이 견적서 자체의
    // 금액(estPay.price)을 분모로 써야 "계약금 비율만큼만" 정확히 배분됨.
    var totalPrice = estPay.price || totalPaid || 1;
    // 2026-10-13(선혜님 - 시험가 9월 성과매출이 약 609만 원 과다 등): 견적서가 있는 고객은 "그 견적서 자신의"
    // 성과매출(없으면 그 견적서 총액)을 쓴다. 예전엔 고객 칸 합계(perfOverride)를 견적서 한 건마다 똑같이 적용해서
    // 견적서가 여러 건인 고객의 매출이 과다 계산됐음. 고객 칸 값(perfOverride)은 견적서 자체가 없는 옛 이관 고객에만 사용.
    var perf = estPay.fromEstimate ? (estPay.performanceRevenue > 0 ? estPay.performanceRevenue : totalPrice) : (perfOverride || totalPrice);
    // 2026-10-09(선혜님 - 시험라: 제품 변경으로 총액 982,000원인데 선금 1,200,000원이 먼저 들어와
    // 환불 예정인 사례): 받은 돈이 총액을 넘어도 성과매출은 총액(perf)을 절대 넘지 않게 상한을 둠.
    // 입금(revenue)은 실제 들어온 현금이라 그대로 두고, 성과매출 배분 비율만 100%로 제한.
    var depShare = Math.min(dep, totalPrice);
    var balShare = Math.min(bal, Math.max(0, totalPrice - depShare));
    // 2026-10-10(선혜님 - 입금일이 비어 있는 이관 고객 64명: "등록일 달로 잡기"): 받은 금액은 있는데 입금일이 없으면
    // 예전엔 어느 달 매출에도 안 잡혔음(약 1.36억). 입금일이 없을 때만 고객 등록일(c.date)로 대신 배정함.
    if (!depDate && dep > 0 && c.date) depDate = c.date;
    if (!balDate && bal > 0 && c.date) balDate = c.date;
    if (refundsForEst.length > 0) {
      // 2026-10-14(환불 기록): 이 견적서에 유효한 환불이 있으면 날짜 순서대로 "입금 +, 환불 -"를 쌓아가며 계산함.
      // 받은 돈 누계(R)가 올라가면 그만큼, 내려가면 그만큼 성과매출(상한: 견적 총액)이 늘고 줄어 "입금한 달 +, 환불한 달 -"가 됨.
      // 총액을 넘겨 입금했다가 초과분만 환불하면 누계가 총액 아래로 안 내려가서 성과매출은 그대로(시험라 초과입금 같은 경우).
      // 환불 행에는 환불된 입금의 원래 입금일이 있어서, 환불로 비워진 칸의 옛 입금도 입금일 달에 그대로 잡힘.
      var evs = [];
      if (dep > 0 && depDate) evs.push({ date: depDate, amt: dep, ord: 0 });
      if (bal > 0 && balDate) evs.push({ date: balDate, amt: bal, ord: 1 });
      extraRows.forEach(function(x){ if (x.date) evs.push({ date: x.date, amt: x.amount, ord: 1 }); });
      refundsForEst.forEach(function(r){
        if (r.paidDate) evs.push({ date: r.paidDate, amt: r.amount, ord: 2 });
        evs.push({ date: r.refundDate, amt: -r.amount, ord: 3 });
      });
      evs.sort(function(a, b){ return a.date < b.date ? -1 : a.date > b.date ? 1 : a.ord - b.ord; });
      var runNet = 0;
      evs.forEach(function(ev){
        var before = Math.min(Math.max(runNet, 0), totalPrice);
        runNet += ev.amt;
        var after = Math.min(Math.max(runNet, 0), totalPrice);
        parts.push({ date: ev.date, revenue: ev.amt, perf: perf * (after - before) / totalPrice, isRefund: ev.amt < 0 });
      });
      return;
    }
    if (dep > 0 && depDate) parts.push({ date: depDate, revenue: dep, perf: perf * (depShare / totalPrice) });
    if (bal > 0 && balDate) parts.push({ date: balDate, revenue: bal, perf: perf * (balShare / totalPrice) });
    // 2026-10-19(추가 결제): 선금·잔금으로 이미 채워진 만큼을 뺀 나머지 한도 안에서만 성과매출을 인정함(총액 초과분은 입금에만 잡힘).
    // DB의 independent_month_check 와 같은 규칙(입금일·등록순으로 앞선 추가 결제 누계를 먼저 차감).
    var priorExtra = 0;
    extraRows.forEach(function(x){
      if (!x.date) return;
      var room = Math.max(0, totalPrice - depShare - balShare - priorExtra);
      parts.push({ date: x.date, revenue: x.amount, perf: perf * Math.min(x.amount, room) / totalPrice });
      priorExtra += x.amount;
    });
  });
  // 2026-10-14(선혜님 확정 - 계약이 취소되면 취소한 달에 계약 -1): 환불로 이 고객의 받은 돈이 0이 되면, 마지막 환불일 달에 "취소" 표시 1건을 넣음.
  // 계약 건수를 세는 곳은 이 표시를 -1로 처리하고, 환불만 있는 달을 새 계약으로 세지 않음.
  var anyRefund = parts.some(function(p){ return p.isRefund; });
  if (anyRefund && !isContractedCustomer(c)) {
    var lastRefundDate = parts.filter(function(p){ return p.isRefund; }).map(function(p){ return p.date; }).sort().pop();
    parts.push({ date: lastRefundDate, revenue: 0, perf: 0, cancel: true });
  }
  if (!anyPaid && c.date && isLegacyNoPaymentRecord(c)) {
    // 입금 기록이 아직 없는 "예전 방식 고객"만 계약일 기준 전체금액으로 폴백
    // (2026-08-04 조건 추가) — 예전엔 이 폴백이 모든 고객에게 걸려서, 신규로
    // 만든 고객도 실제 입금 기록 없이 "계약금 단계"로 상태만 바꾸면 그 순간
    // 전체 견적금액이 매출로 잡혀버리는 심각한 문제가 있었음(실제 입금 여부와
    // 무관하게 매출이 표시됨). 이관 데이터(memo로 식별) 또는 등록일로부터
    // 7일 넘게 지났는데도 입금기록이 없는 예전 방식 고객만 하위호환 허용.
    parts.push({ date: c.date, revenue: Number(c.price) || 0, perf: perfOverride || Number(c.price) || 0 });
  }
  return parts;
}

/* ══════════════════════════════════════════════════
   월 마감 (2026-10-10, 선혜님 - "성과매출은 지난달 숫자가 안 바뀌어야 한다")
   매출은 저장된 값이 아니라 고객 데이터로 매번 다시 계산돼서, 지난 달 고객을 고치면 마감한 실적도 같이 바뀌고
   "등록 후 7일 지난 고객" 같은 오늘 날짜 기준 규칙 때문에 시간이 지나도 숫자가 달라질 수 있었음.
   마스터가 "마감"을 누르면 그 달의 입금/성과매출/담당자별 값을 monthly_close 표에 저장하고, 이후에는 그 값을 씀.
   마스터만 읽고 쓸 수 있음(RLS). 직원 화면은 마감값이 없어 예전처럼 본인 담당 고객으로 계산.
   ══════════════════════════════════════════════════ */
window._monthClose = window._monthClose || {};
function curMonthKeyLocal() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); }
// 이번 달(진행 중)은 마감 대상이 아님 - 지난 달 이전만 저장값을 돌려줌
function getClosedMonth(monthKey) {
  var cl = window._monthClose && window._monthClose[monthKey];
  if (!cl) return null;
  if (String(monthKey) >= curMonthKeyLocal()) return null;
  return cl;
}
function loadMonthClose(callback) {
  if (!(isMasterUser()) || typeof sbXHR !== 'function') { if (callback) callback(); return; }
  sbXHR('GET', 'monthly_close?select=*', null, function(err, rows) {
    if (!err && Array.isArray(rows)) {
      var map = {};
      rows.forEach(function(r) { map[r.month] = r; });
      window._monthClose = map;
    }
    if (callback) callback();
  });
}
// 지금 데이터로 그 달을 다시 계산한 값(마감값을 무시) - 마감할 때 저장하고, 마감 뒤 차이를 보여주는 데 씀
function computeMonthSnapshot(customers, monthKey) {
  var live = customers.filter(function(c){ return !isSoftDeleted(c); });
  var byStaff = getMonthStaffPerformance(live, monthKey, true);
  var contracts = 0; Object.keys(byStaff).forEach(function(k){ contracts += byStaff[k].count || 0; });
  return {
    month: monthKey,
    revenue: getMonthRevenue(live, monthKey, true),
    perf_revenue: getMonthPerformanceRevenue(live, monthKey, true),
    contract_count: contracts,
    by_staff: byStaff
  };
}
// 2026-10-14(D1·D2, 선혜님 - "금액은 틀리면 안 된다"): 마감 전 검문. 화면 계산과 DB의 독립 계산(independent_month_check)이 같고,
// 확인 안 한 데이터 점검 경고가 0건일 때만 마감 가능. 검문 자체가 실패(통신 오류 등)해도 마감하지 않음(안전하게 실패).
function verifyBeforeClose(monthKey, snap, cb) {
  var fail = function(msg) { cb(false, msg); };
  sbXHR('POST', 'rpc/independent_month_check', { p_month: monthKey }, function(err, rows) {
    if (err || !Array.isArray(rows) || !rows[0]) return fail('독립 검산을 불러오지 못해 마감하지 않았어요. 잠시 후 다시 시도해 주세요.');
    var dbRev = Number(rows[0].revenue), dbPerf = Number(rows[0].perf_revenue);
    if (!isFinite(dbRev) || !isFinite(dbPerf)) return fail('독립 검산 결과가 올바르지 않아 마감하지 않았어요.');
    var dRev = Math.round(snap.revenue - dbRev), dPerf = Math.round(snap.perf_revenue - dbPerf);
    if (Math.abs(dRev) > 1 || Math.abs(dPerf) > 1) {
      return fail('화면 계산과 DB 독립 계산이 달라서 마감하지 않았어요.\n\n성과매출: 화면 ' + Math.round(snap.perf_revenue).toLocaleString() + '원 / DB ' + Math.round(dbPerf).toLocaleString() + '원 (차이 ' + dPerf.toLocaleString() + ')\n입금: 화면 ' + Math.round(snap.revenue).toLocaleString() + '원 / DB ' + Math.round(dbRev).toLocaleString() + '원 (차이 ' + dRev.toLocaleString() + ')\n\n원인을 먼저 확인해야 합니다.');
    }
    sbXHR('GET', 'data_integrity_issues?select=code,customer_id,client_name,detail&limit=200', null, function(err2, issues) {
      if (err2 || !Array.isArray(issues)) return fail('데이터 점검을 불러오지 못해 마감하지 않았어요. 잠시 후 다시 시도해 주세요.');
      sbXHR('GET', 'integrity_acks?select=ack_key&limit=1000', null, function(err3, ackRows) {
        if (err3 || !Array.isArray(ackRows)) return fail('데이터 점검 확인 기록을 불러오지 못해 마감하지 않았어요.');
        var acks = {}; ackRows.forEach(function(a) { acks[a.ack_key] = true; });
        var open = issues.filter(function(r) { return !acks[[r.code, r.customer_id || '', r.detail || ''].join('|')]; });
        if (!open.length) { cb(true, ''); return; }
        // 2026-10-23(마감 검문 월 기준 개선 — 9월 마감이 10월 고객 경고 때문에 막혔던 문제): 확인 안 한 경고라도
        // "이 달 입금에 포함된 고객"의 경고만 마감을 막고, 다른 달 고객·업무 단계 안내성 경고는 안내로만 알린다.
        sbXHR('POST', 'rpc/month_revenue_detail', { p_month: monthKey }, function(err4, det) {
          if (err4 || !Array.isArray(det)) return fail('이 달 입금 내역을 불러오지 못해 마감하지 않았어요. 잠시 후 다시 시도해 주세요.');
          var inMonth = {}; det.forEach(function(d) { inMonth[String(d.customer_id)] = true; });
          var INFO_ONLY = ['PAID_STAGE_LAG'];
          var blocking = [], info = [];
          open.forEach(function(r) {
            var affects = INFO_ONLY.indexOf(r.code) < 0 && (!r.customer_id || inMonth[String(r.customer_id)]);
            (affects ? blocking : info).push(r);
          });
          var names = function(a) { return a.slice(0, 5).map(function(r) { return (r.client_name || '이름없음'); }).join(', ') + (a.length > 5 ? ' 외 ' + (a.length - 5) + '건' : ''); };
          if (blocking.length) {
            return fail('확인하지 않은 데이터 점검 경고가 ' + blocking.length + '건 있어서 마감하지 않았어요.\n(' + names(blocking) + ')\n\n이 달 입금에 포함된 고객의 경고입니다. 고객 상세에서 확인하거나 확인 처리를 해주세요.');
          }
          cb(true, '', info.length ? ('참고: 이 달 매출과 관련 없는 점검 경고 ' + info.length + '건은 마감을 막지 않았어요. (' + names(info) + ')') : '');
        });
      });
    });
  });
}
function closeMonthNow(monthKey, callback) {
  if (!(isMasterUser())) return;
  var snap0 = computeMonthSnapshot(loadCustomers(), monthKey);
  verifyBeforeClose(monthKey, snap0, function(okToClose, why, infoNote) {
    if (!okToClose) { alert(why); if (callback) callback(false); return; }
    closeMonthAfterCheck(monthKey, callback, infoNote);
  });
}
function closeMonthAfterCheck(monthKey, callback, infoNote) {
  var snap = computeMonthSnapshot(loadCustomers(), monthKey);
  var existing = window._monthClose[monthKey];
  var msg = monthKey + ' 마감값을 저장할까요?\n\n성과매출 ' + Math.round(snap.perf_revenue).toLocaleString() + '원\n입금 합계 ' + Math.round(snap.revenue).toLocaleString() + '원\n\n저장하면 이후 고객 정보를 고쳐도 이 달 숫자는 바뀌지 않습니다.' + (existing ? '\n(이미 마감된 달입니다. 지금 계산값으로 다시 저장합니다.)' : '') + (infoNote ? '\n\n' + infoNote : '');
  if (!confirm(msg)) return;
  var body = { month: monthKey, revenue: snap.revenue, perf_revenue: snap.perf_revenue, contract_count: snap.contract_count, by_staff: snap.by_staff };
  var done = function(err, rows) {
    if (err || !rows || !rows[0]) { showToast('마감 저장에 실패했어요. 잠시 후 다시 시도해 주세요.'); if (callback) callback(false); return; }
    window._monthClose[monthKey] = rows[0];
    showToast(monthKey + ' 마감이 저장됐어요');
    if (typeof renderChart === 'function') renderChart();
    renderMonthClosePanel();
    if (callback) callback(true);
  };
  if (existing) sbXHR('PATCH', 'monthly_close?month=eq.' + encodeURIComponent(monthKey), Object.assign({ closed_at: new Date().toISOString() }, body), done);
  else sbXHR('POST', 'monthly_close', body, done);
}
// 매출 탭 맨 아래 "월 마감" 카드(마스터 전용): 최근 6개월(이번 달 제외)의 마감 여부와 현재 계산값
function renderMonthClosePanel() {
  var host = document.getElementById('chart-card-monthclose');
  if (!host) return;
  if (!(isMasterUser())) { host.style.display = 'none'; return; }
  host.style.display = '';
  var list = document.getElementById('chart-monthclose'); if (!list) return;
  list.innerHTML = '';
  var customers = loadCustomers();
  var d = new Date();
  for (var i = 1; i <= 6; i++) {
    var md = new Date(d.getFullYear(), d.getMonth() - i, 1);
    var key = md.getFullYear() + '-' + String(md.getMonth() + 1).padStart(2, '0');
    (function(key) {
      var live = computeMonthSnapshot(customers, key);
      var cl = window._monthClose[key];
      var row = document.createElement('div'); row.className = 'month-close-row';
      var left = document.createElement('div');
      var title = document.createElement('div'); title.style.fontWeight = '500';
      title.textContent = key + '  ';
      var stateEl = document.createElement('span'); dahSetToastContent(stateEl, cl ? '🔒 마감됨' : '미마감'); title.appendChild(stateEl);
      var sub = document.createElement('div'); sub.style.cssText = 'font-size:11px;color:var(--sub);margin-top:2px';
      if (cl) {
        var diff = Math.round(live.perf_revenue - Number(cl.perf_revenue));
        // 2026-10-14: 입금 합계 차이도 함께 보여줌(성과매출만 보면 입금만 바뀐 경우를 놓침). 마감한 달의 숫자는 고정이고,
        // 마감 뒤에 생긴 환불은 환불한 달에 -로 잡히므로 이 차이는 "마감한 달의 입금·견적을 나중에 고친 경우"만 나타남.
        var revDiff = Math.round((Number(live.revenue) || 0) - (Number(cl.revenue) || 0));
        var hasDiff = Math.abs(diff) >= 1 || Math.abs(revDiff) >= 1;
        sub.textContent = '성과매출 ' + Math.round(Number(cl.perf_revenue)).toLocaleString() + '원' + (hasDiff ? ' · 마감 뒤 데이터 변화로 현재 계산은 성과매출 ' + (diff > 0 ? '+' : '') + diff.toLocaleString() + '원 / 입금 ' + (revDiff > 0 ? '+' : '') + revDiff.toLocaleString() + '원 차이' : ' · 현재 계산과 일치');
        if (hasDiff) sub.style.color = '#B3261E';
      } else {
        sub.textContent = '현재 계산 성과매출 ' + Math.round(live.perf_revenue).toLocaleString() + '원';
      }
      left.appendChild(title); left.appendChild(sub);
      var btn = document.createElement('button'); btn.type = 'button'; btn.className = 'month-close-btn'; btn.setAttribute('data-month', key);
      btn.textContent = cl ? '다시 마감' : '마감하기';
      if (!cl) btn.classList.add('is-open');
      btn.onclick = function() { closeMonthNow(key); };
      row.appendChild(left); row.appendChild(btn);
      if (i === 1) { list.appendChild(row); return; }
      var fold = list.querySelector('details');
      if (!fold) { fold = document.createElement('details'); fold.className = 'ch-fold'; var sm = document.createElement('summary'); sm.textContent = '지난 마감 5개월 보기'; fold.appendChild(sm); list.appendChild(fold); }
      fold.appendChild(row);
    })(key);
  }
}

// 2026-10-23(선혜님 승인 - "근본 수정"): 진행 중인 달의 매출/성과매출은 기기(휴대폰·PC)가 아니라
// DB 함수 month_revenue_detail 이 계산한 값을 그대로 쓴다. 기기마다 견적서 캐시(dah_saved)가
// 낡아 숫자가 달라지던 문제의 뿌리 제거. 서버값이 없거나 오래되면(오프라인 등) 예전처럼 기기 계산.
var _srvMonthDetail = {}; // { 'YYYY-MM': { at: ms, rows: [...] } }
var SRV_MONTH_TTL = 120 * 1000;
function _srvRowsFor(monthKey) {
  var e = _srvMonthDetail[monthKey];
  if (!e || (Date.now() - e.at) > SRV_MONTH_TTL) return null;
  return e.rows;
}
function invalidateServerMonthDetail() { Object.keys(_srvMonthDetail).forEach(function(k) { _srvMonthDetail[k].at = 0; }); } // 값은 남기되 '낡음' 표시(변경 감지용)
function refreshServerMonthDetail(monthKeys, cb) {
  var left = monthKeys.length, changed = false;
  if (!left) { if (cb) cb(false); return; }
  monthKeys.forEach(function(mk) {
    sbXHR('POST', 'rpc/month_revenue_detail', { p_month: mk }, function(err, rows) {
      if (!err && Array.isArray(rows)) {
        var prev = _srvMonthDetail[mk];
        var sig = JSON.stringify(rows);
        if (!prev || prev.sig !== sig || prev.at === 0) changed = true;
        _srvMonthDetail[mk] = { at: Date.now(), rows: rows, sig: sig };
      }
      if (--left === 0 && cb) cb(changed);
    });
  });
}
// 서버 행 중 화면에 넘어온 고객(권한 필터 적용된 목록)의 것만 합산
function _srvSum(customers, monthKey, field) {
  var rows = _srvRowsFor(monthKey);
  if (!rows) return null;
  var ids = {};
  customers.forEach(function(c) { ids[String(c.id)] = true; });
  var t = 0;
  rows.forEach(function(r) { if (ids[String(r.customer_id)]) t += Number(r[field]) || 0; });
  return t;
}

// 특정 월(monthKey='YYYY-MM')의 실제 매출(입금액) 합계
function getMonthRevenue(customers, monthKey, ignoreClosed) {
  // 2026-10-10(선혜님 - 지난달 매출이 나중에 고객 수정으로 바뀌면 안 됨): 마감된 달은 저장된 값을 그대로 씀.
  var _cl = ignoreClosed ? null : getClosedMonth(monthKey);
  if (_cl) return Number(_cl.revenue) || 0;
  if (!ignoreClosed) { var _sv = _srvSum(customers, monthKey, 'revenue'); if (_sv !== null) return _sv; }
  var total = 0;
  customers.forEach(function(c) {
    if (PRE_CONTRACT_STAGES.indexOf(c.stage) >= 0) return;
    splitCustomerPayments(c).forEach(function(p) {
      if ((p.date || '').slice(0, 7) === monthKey) total += p.revenue;
    });
  });
  return total;
}

// 특정 월의 성과매출(인센티브 기준) 합계 — 선금:잔금 비율로 분배됨
function getMonthPerformanceRevenue(customers, monthKey, ignoreClosed) {
  var _cl = ignoreClosed ? null : getClosedMonth(monthKey);
  if (_cl) return Number(_cl.perf_revenue) || 0;
  if (!ignoreClosed) { var _sv = _srvSum(customers, monthKey, 'perf'); if (_sv !== null) return _sv; }
  var total = 0;
  customers.forEach(function(c) {
    if (PRE_CONTRACT_STAGES.indexOf(c.stage) >= 0) return;
    splitCustomerPayments(c).forEach(function(p) {
      if ((p.date || '').slice(0, 7) === monthKey) total += p.perf;
    });
  });
  return total;
}

// 특정 월의 담당자별 성과매출 — {담당자명: {count, rev}}
function getMonthStaffPerformance(customers, monthKey, ignoreClosed) {
  var _cl = ignoreClosed ? null : getClosedMonth(monthKey);
  if (_cl && _cl.by_staff && typeof _cl.by_staff === 'object') return JSON.parse(JSON.stringify(_cl.by_staff));
  var byStaff = {};
  customers.forEach(function(c) {
    if (PRE_CONTRACT_STAGES.indexOf(c.stage) >= 0) return;
    var s = c.staffName || '미지정';
    var counted = false;
    // 2026-11-09(N-149, 선혜님: 홈 '11월 계약건수 2건'인데 담당자별 성과는 2건+2건): 계약 건수는 홈과 같은 기준 —
    // '계약금(첫 선금)을 받은 달'에만 센다(선혜님 기준 '전환율·계약은 입금 금액 기준, 계약금을 받은 달'). 금액(rev)은 달별 결제 그대로.
    // 예전엔 그달에 잔금만 들어온 고객도 건수에 더해져 홈 계약건수와 어긋났다.
    var isContractMonth = firstDepositMonth(c) === monthKey;
    splitCustomerPayments(c).forEach(function(p) {
      if ((p.date || '').slice(0, 7) === monthKey) {
        if (!byStaff[s]) byStaff[s] = { count: 0, rev: 0 };
        byStaff[s].rev += p.perf;
        if (p.cancel) { byStaff[s].count--; }
        else if (!p.isRefund && !counted && isContractMonth) { byStaff[s].count++; counted = true; }
      }
    });
  });
  if (!ignoreClosed && _srvRowsFor(monthKey)) {
    // 금액은 서버 값으로 덮어씀(건수는 위 기기 계산 유지)
    var _rows = _srvRowsFor(monthKey), _ids = {}, _sr = {};
    customers.forEach(function(c) { _ids[String(c.id)] = c.staffName || '미지정'; });
    _rows.forEach(function(r) {
      var st = _ids[String(r.customer_id)];
      if (st === undefined) return;
      _sr[st] = (_sr[st] || 0) + (Number(r.perf) || 0);
    });
    Object.keys(byStaff).forEach(function(k) { if (!(k in _sr)) byStaff[k].rev = 0; });
    Object.keys(_sr).forEach(function(k) { if (!byStaff[k]) byStaff[k] = { count: 0, rev: 0 }; byStaff[k].rev = _sr[k]; });
  }
  return byStaff;
}

// 2026-08-28(선혜님 지시 - "3번만 지우고 나머지는 살려보자"로 확인): buildRevenueChartData
// /drawBarChart는 매출탭 차트의 예전(SVG 기반) 시도였는데, 현재는 renderChart()
// (아래, #chart-bars를 직접 채우는 방식)로 완전히 대체되어 어디서도 안 불리고
// 있었음 - 이미 있는 기능과 중복이라 되살리지 않고 제거함.
var currentChartPeriod = 'monthly';


function renderChart(period) {
  if (period) currentChartPeriod = period;
  var allChart = loadCustomers().filter(function(c){ return !isSoftDeleted(c); });
  var customers = (currentUser && currentUser.role === 'staff') ? allChart.filter(function(c) { return (c.staffName||'마스터') === currentUser.name; }) : allChart;
  var now = new Date();
  var barsEl = document.getElementById('chart-bars'); barsEl.innerHTML = '';
  var sumEl = document.getElementById('chart-summary'); sumEl.innerHTML = '';
  var periodLabel = document.getElementById('chart-period-label');
  var summaryLabel = document.getElementById('chart-summary-label');

  
  document.querySelectorAll('.chart-tab').forEach(function(b) {
    var isOn = b.getAttribute('data-period') === currentChartPeriod;
    b.classList.toggle('on', isOn);
    b.style.color = '';
    b.style.borderBottom = '';
    b.style.fontWeight = '';
  });

  var periods = [], currentKey = '', labels = [];

  if (currentChartPeriod === 'daily') {
    
    periodLabel.textContent = '일별 입금액 (최근 7일)';
    summaryLabel.textContent = '오늘 요약';
    for (var i = 6; i >= 0; i--) {
      var d = new Date(now); d.setDate(d.getDate() - i);
      var key = d.getFullYear()+'-'+pad2(d.getMonth()+1)+'-'+pad2(d.getDate());
      periods.push({key: key, label: (d.getMonth()+1)+'/'+d.getDate()});
    }
    currentKey = todayStr();
  } else if (currentChartPeriod === 'weekly') {
    
    periodLabel.textContent = '주별 입금액 (최근 6주)';
    summaryLabel.textContent = '이번 주 요약';
    for (var i = 5; i >= 0; i--) {
      var d = new Date(now); d.setDate(d.getDate() - (i * 7));
      var weekStart = new Date(d); weekStart.setDate(d.getDate() - d.getDay());
      var weekEnd = new Date(weekStart); weekEnd.setDate(weekStart.getDate() + 6);
      var key = weekStart.getFullYear()+'-'+pad2(weekStart.getMonth()+1)+'-'+pad2(weekStart.getDate());
      periods.push({key: key, endKey: weekEnd.getFullYear()+'-'+pad2(weekEnd.getMonth()+1)+'-'+pad2(weekEnd.getDate()), label: (weekStart.getMonth()+1)+'/'+weekStart.getDate()});
    }
    var thisWeekStart = new Date(now); thisWeekStart.setDate(now.getDate() - now.getDay());
    currentKey = thisWeekStart.getFullYear()+'-'+pad2(thisWeekStart.getMonth()+1)+'-'+pad2(thisWeekStart.getDate());
  } else if (currentChartPeriod === 'monthly') {
    
    periodLabel.textContent = '월별 입금액 (최근 6개월)';
    summaryLabel.textContent = '이번 달 요약';
    for (var i = 5; i >= 0; i--) {
      var d = new Date(now.getFullYear(), now.getMonth()-i, 1);
      periods.push({key: d.getFullYear()+'-'+pad2(d.getMonth()+1), label:(d.getMonth()+1)+'월'});
    }
    currentKey = thisMonthStr();
  } else if (currentChartPeriod === 'yearly') {
    
    periodLabel.textContent = '연별 입금액 (최근 3년)';
    summaryLabel.textContent = '올해 요약';
    for (var i = 2; i >= 0; i--) {
      var y = now.getFullYear() - i;
      periods.push({key: String(y), label: y+'년'});
    }
    currentKey = String(now.getFullYear());
  }

  
  var revenues = periods.map(function(p) {
    var total = 0;
    customers.forEach(function(c) {
      if (PRE_CONTRACT_STAGES.indexOf(c.stage) >= 0) return;
      splitCustomerPayments(c).forEach(function(part) {
        var d = part.date;
        if (!d) return;
        var match = false;
        if (currentChartPeriod === 'daily') match = (d === p.key);
        else if (currentChartPeriod === 'weekly') match = (d >= p.key && d <= p.endKey);
        else if (currentChartPeriod === 'monthly') match = (d.slice(0,7) === p.key);
        else if (currentChartPeriod === 'yearly') match = (d.slice(0,4) === p.key);
        if (match) total += part.revenue;
      });
    });
    return total;
  });

  var maxRev = Math.max.apply(null, revenues) || 1;
  var noRevenue = revenues.every(function(v){ return !v; });
  // 2026-08-06: Y축 라벨("100만원" 등)이 SVG 왼쪽 경계에 잘려서 "ㅏ원"처럼
  // 보이던 버그 — text-anchor:end 라벨이 텍스트 폭만큼 왼쪽으로 확장되는데
  // 왼쪽 여백(PAD)이 16px뿐이라 여러 자리 숫자는 항상 잘렸음. 40px로 확대.
  var W = barsEl.clientWidth || 340, H = W < 500 ? 170 : 260, PAD = 52, TOP_PAD = 28;
  var chartW = W - PAD*2, chartH = H - 28 - TOP_PAD;
  var n = periods.length;
  
  var pts = periods.map(function(p,i){
    var x = PAD + (i/(n-1||1))*chartW;
    var y = H - 28 - Math.round(revenues[i]/maxRev*chartH);
    return {x:x, y:y, rev:revenues[i], label:p.label, isCurrent:p.key===currentKey};
  });
  var pathD = pts.map(function(p,i){ return (i===0?'M':'L')+p.x.toFixed(1)+' '+p.y.toFixed(1); }).join(' ');
  var areaD = pathD+' L'+pts[pts.length-1].x.toFixed(1)+' '+(H-28)+' L'+pts[0].x.toFixed(1)+' '+(H-28)+' Z';
  var svgNS = 'http://www.w3.org/2000/svg';
  var svg = document.createElementNS(svgNS,'svg');
  svg.setAttribute('width','100%'); svg.setAttribute('height',H+'px');
  svg.setAttribute('viewBox','0 0 '+W+' '+H);
  
  [0.25,0.5,0.75,1].forEach(function(r){
    var y = H-28-Math.round(r*chartH);
    var line = document.createElementNS(svgNS,'line');
    line.setAttribute('x1',PAD); line.setAttribute('x2',W-PAD);
    line.setAttribute('y1',y); line.setAttribute('y2',y);
    line.setAttribute('stroke','var(--border)'); line.setAttribute('stroke-width','1');
    svg.appendChild(line);
    var lbl = document.createElementNS(svgNS,'text');
    lbl.setAttribute('x',PAD-8); lbl.setAttribute('y',y+4);
    lbl.setAttribute('text-anchor','end'); lbl.setAttribute('font-size','11');
    lbl.setAttribute('fill','var(--light)');
    lbl.textContent = Math.round(maxRev*r/10000)+'만원';
    if (!noRevenue) svg.appendChild(lbl);
  });
  // 2026-12-29 버그검사 4번: 금액이 모두 0이면 눈금이 '0만원'만 반복돼서 안내 글 하나로 대신
  if (noRevenue) {
    var empty = document.createElementNS(svgNS,'text');
    empty.setAttribute('x',String(W/2)); empty.setAttribute('y',String(TOP_PAD+chartH/2));
    empty.setAttribute('text-anchor','middle'); empty.setAttribute('font-size','13');
    empty.setAttribute('fill','var(--light)'); empty.setAttribute('class','chart-empty');
    empty.textContent = '이 기간에는 들어온 금액이 없어요';
    svg.appendChild(empty);
  }
  
  var area = document.createElementNS(svgNS,'path');
  area.setAttribute('d',areaD);
  area.setAttribute('fill','rgba(40,40,40,0.06)');
  svg.appendChild(area);
  
  var path = document.createElementNS(svgNS,'path');
  // 2026-12-26 승인 견본: 진행 중인 마지막 구간은 점선
  path.setAttribute('d', pts.slice(0, -1).map(function(p,i){ return (i===0?'M':'L')+p.x.toFixed(1)+' '+p.y.toFixed(1); }).join(' '));
  path.setAttribute('fill','none'); path.setAttribute('stroke','var(--dark)');
  path.setAttribute('stroke-width','2'); path.setAttribute('stroke-linejoin','round');
  svg.appendChild(path);
  var last = document.createElementNS(svgNS,'line');
  var p0 = pts[pts.length-2], p1 = pts[pts.length-1];
  last.setAttribute('x1',String(p0.x)); last.setAttribute('y1',String(p0.y)); last.setAttribute('x2',String(p1.x)); last.setAttribute('y2',String(p1.y));
  last.setAttribute('stroke','#2E2A26'); last.setAttribute('stroke-width','2'); last.setAttribute('stroke-dasharray','5 5');
  svg.appendChild(last);
  
  pts.forEach(function(p){
    var circle = document.createElementNS(svgNS,'circle');
    circle.setAttribute('cx',p.x); circle.setAttribute('cy',p.y);
    circle.setAttribute('r', p.isCurrent?6:3);
    circle.setAttribute('fill', p.isCurrent?'#C1F525':'#fff');
    circle.setAttribute('stroke','var(--dark)'); circle.setAttribute('stroke-width','2');
    svg.appendChild(circle);
    
    if(p.isCurrent && p.rev>0){
      var val = document.createElementNS(svgNS,'text');
      // 2026-12-29: 내려가는 달은 점 아래, 올라가는 달은 점 위에 적어 점선과 겹치지 않게
      var prevPt = pts[pts.indexOf(p)-1];
      var below = prevPt && prevPt.y < p.y && p.y + 24 < H - 24;
      val.setAttribute('x',p.x+6); val.setAttribute('y', below ? p.y+24 : Math.max(14,p.y-12));
      val.setAttribute('text-anchor','end'); val.setAttribute('font-size','13');
      val.setAttribute('font-weight','600'); val.setAttribute('fill','var(--dark)');
      val.textContent = Math.round(p.rev/10000).toLocaleString()+'만 (진행 중)';
      svg.appendChild(val);
    }
    
    var lbl2 = document.createElementNS(svgNS,'text');
    lbl2.setAttribute('x',p.x); lbl2.setAttribute('y',H-8);
    lbl2.setAttribute('text-anchor','middle'); lbl2.setAttribute('font-size','11');
    lbl2.setAttribute('fill', p.isCurrent?'var(--dark)':'var(--light)');
    lbl2.setAttribute('font-weight', p.isCurrent?'600':'400');
    lbl2.textContent = p.label;
    svg.appendChild(lbl2);
  });
  barsEl.appendChild(svg);

  
  var curRev = 0, curPerf = 0, curCon = 0, curCons = 0;
  // 2026-08-04: 상단 "전체/이번달/지난달/3개월/6개월" 버튼을 실제 요약 계산에
  // 연결 — 예전엔 클릭은 되고 스타일도 바뀌는데 실제 데이터는 항상 "일/주/월/연"
  // 탭 기준(오늘/이번주 등)으로만 나와서, 눌러도 아무 변화가 없던 죽은 버튼이었음.
  var dateFilterRange = (typeof getDateFilterRange === 'function') ? getDateFilterRange() : null;
  if (dateFilterRange) {
    var rangeCustomers = customers.filter(function(c) {
      if (!c.date) return false;
      var d = new Date(c.date);
      return d >= dateFilterRange.start && d <= dateFilterRange.end;
    });
    customers.forEach(function(c) {
      if (PRE_CONTRACT_STAGES.indexOf(c.stage) >= 0) return;
      splitCustomerPayments(c).forEach(function(part) {
        if (!part.date) return;
        var pd = new Date(part.date);
        if (pd >= dateFilterRange.start && pd <= dateFilterRange.end) { curRev += part.revenue; curPerf += part.perf; }
      });
    });
    // N-134①: 계약 건수 = 첫 선금 입금일이 이 기간에 든 고객(등록일 기준 아님). 전환율 기준 = 계약금 받은 달(선혜님 확정).
    curCon = customers.filter(function(c) {
      if (PRE_CONTRACT_STAGES.indexOf(c.stage) >= 0) return false;
      var fd = firstDepositDate(c); if (!fd) return false;
      var d2 = new Date(fd); return d2 >= dateFilterRange.start && d2 <= dateFilterRange.end;
    }).length;
    curCons = rangeCustomers.length;
    var filterLabels = {this_month:'이번달', last_month:'지난달', '3months':'최근 3개월', '6months':'최근 6개월'};
    if (summaryLabel && filterLabels[_currentDateFilter]) summaryLabel.textContent = filterLabels[_currentDateFilter] + ' 요약';
  } else {
  var currentCustomers = customers.filter(function(c) {
    if (!c.date) return false;
    var _cd = c.date || (c.createdAt||'').slice(0,10);
    if (currentChartPeriod === 'daily') return _cd === currentKey;
    if (currentChartPeriod === 'weekly') { var p = periods[periods.length-1]; return _cd >= p.key && _cd <= p.endKey; }
    if (currentChartPeriod === 'monthly') return _cd.slice(0,7) === currentKey;
    if (currentChartPeriod === 'yearly') return _cd.slice(0,4) === currentKey;
  });
  customers.forEach(function(c) {
    if (PRE_CONTRACT_STAGES.indexOf(c.stage) >= 0) return;
    splitCustomerPayments(c).forEach(function(part) {
      var d = part.date;
      if (!d) return;
      var match = false;
      if (currentChartPeriod === 'daily') match = (d === currentKey);
      else if (currentChartPeriod === 'weekly') { var pw = periods[periods.length-1]; match = (d >= pw.key && d <= pw.endKey); }
      else if (currentChartPeriod === 'monthly') match = (d.slice(0,7) === currentKey);
      else if (currentChartPeriod === 'yearly') match = (d.slice(0,4) === currentKey);
      if (match) { curRev += part.revenue; curPerf += part.perf; }
    });
  });
  curCon = customers.filter(function(c) {
    if (PRE_CONTRACT_STAGES.indexOf(c.stage) >= 0) return false;
    var fd = firstDepositDate(c); if (!fd) return false;
    if (currentChartPeriod === 'daily') return fd === currentKey;
    if (currentChartPeriod === 'weekly') { var pw2 = periods[periods.length-1]; return fd >= pw2.key && fd <= pw2.endKey; }
    if (currentChartPeriod === 'monthly') return fd.slice(0,7) === currentKey;
    if (currentChartPeriod === 'yearly') return fd.slice(0,4) === currentKey;
    return false;
  }).length;
  curCons = currentCustomers.length;
  }
  var conv = curCons > 0 ? Math.round(curCon/curCons*100) : 0;

  [['입금액',fmt(curRev)],['성과매출',fmt(Math.round(curPerf))],['상담 건수',curCons+'건'],['계약 건수',curCon+'건'],['전환율',conv+'%']].forEach(function(row, idx) {
    var cell = document.createElement('div'); cell.className = 'ch-kpi' + (idx === 0 ? ' is-total' : '');
    var l = document.createElement('span'); l.textContent = row[0];
    var v = document.createElement('b'); v.textContent = row[1];
    cell.appendChild(l); cell.appendChild(v); sumEl.appendChild(cell);
  });
  renderChartGoal(customers);

  // 2026-08-06 신규: PC에서 매출 탭 오른쪽 여백을 채우기 위해 담당자별 매출
  // 순위 카드 추가 (디자인 개선 1단계 — 화면 재사용성 목적)
  if (typeof renderChartStaffRank === 'function') renderChartStaffRank(customers, dateFilterRange);
  if (typeof renderMonthlySalesTable === 'function') renderMonthlySalesTable(customers);
  if (typeof renderMonthClosePanel === 'function') renderMonthClosePanel();
}

// 2026-12-26 승인 견본: 이번 달 목표 달성 막대(기간 버튼과 무관하게 항상 이번 달)
function renderChartGoal(customers) {
  var host = document.getElementById('chart-goal'); if (!host) return;
  host.innerHTML = '';
  var key = curMonthKeyLocal();
  var goal = typeof getMonthGoalAmount === 'function' ? getMonthGoalAmount(key) : 0;
  if (!(goal > 0)) return;
  var perf = Math.round(getMonthPerformanceRevenue(customers, key));
  var pct = Math.round(perf / goal * 100);
  var man = function(n) { return Math.round(n / 10000).toLocaleString() + '만'; };
  host.innerHTML = '<div class="ch-gl"><span>이번 달 목표 달성</span><b>' + pct + '%</b></div>' +
    '<div class="ch-bar"><i style="width:' + Math.min(100, Math.max(0, pct)) + '%"></i></div>' +
    '<div class="ch-gs"><span>성과매출 ' + man(perf) + '</span><span>목표 ' + man(goal) + '</span></div>';
}

// 2026-10-09(선혜님 요청 - "담당자별 실적 비교 화면"): 담당자를 나란히 비교하는 숫자 계산(화면과 분리한 순수 함수).
// 매출 기준은 위 splitCustomerPayments 한 곳만 씀(제품비용만, 실제 결제비율만큼만 인식) - 홈 화면 "담당자별 성과"와 같은 숫자.
// range = {start:Date, end:Date}(기간 버튼), 없으면 이번달 1일~오늘. 미수금은 기간과 무관한 "현재" 값.
function getStaffComparison(customers, range) {
  var now = new Date();
  var start = range ? range.start : new Date(now.getFullYear(), now.getMonth(), 1);
  var end = range ? range.end : now;
  var by = {};
  function slot(c) {
    var s = c.staffName || '미지정';
    if (!by[s]) by[s] = { perf: 0, rev: 0, consults: 0, contracts: 0, unpaid: 0 };
    return by[s];
  }
  customers.forEach(function(c) {
    var o = slot(c);
    if (c.date) {
      var cd = new Date(c.date);
      if (cd >= start && cd <= end) o.consults++;
    }
    if (PRE_CONTRACT_STAGES.indexOf(c.stage) >= 0) return;
    // 2026-10-10(선혜님 - "전환율 기준은 무조건 입금 금액 기준, 계약금 받은 달로"): 계약 건수는 상담 등록일이 아니라
    // 첫 입금(계약금)을 받은 날이 기간 안에 있는 고객 수로 센다.
    var firstPay = null;
    splitCustomerPayments(c).forEach(function(p) {
      if (!p.date) return;
      var pd = new Date(p.date);
      if (!firstPay || pd < firstPay) firstPay = pd;
      if (pd >= start && pd <= end) { o.rev += p.revenue; o.perf += p.perf; if (p.cancel) o.contracts--; }
    });
    if (firstPay && firstPay >= start && firstPay <= end) o.contracts++;
    if (typeof getUnpaidAmount === 'function') o.unpaid += getUnpaidAmount(c);
  });
  Object.keys(by).forEach(function(k) {
    var o = by[k];
    o.conv = o.consults > 0 ? Math.round(o.contracts / o.consults * 100) : null; // 계약=계약금 받은 달 기준, 상담=상담 등록한 달 기준
    // 아무 활동도 없는 담당자(전부 0)는 비교표에서 뺌
    if (!o.perf && !o.rev && !o.consults && !o.contracts && !o.unpaid) delete by[k];
  });
  return by;
}

function renderChartStaffRank(customers, range) {
  var wrap = document.getElementById('chart-staffrank');
  if (!wrap) return;
  wrap.innerHTML = '';
  var titleEl = document.getElementById('chart-staffrank-title');
  var labels = {this_month:'이번달', last_month:'지난달', '3months':'최근 3개월', '6months':'최근 6개월'};
  var periodName = (range && typeof _currentDateFilter !== 'undefined' && labels[_currentDateFilter]) ? labels[_currentDateFilter] : '이번달';
  if (titleEl) titleEl.textContent = periodName + ' 담당자별 실적 비교';
  var by = getStaffComparison(customers, range);
  var names = Object.keys(by).sort(function(a, b) { return by[b].perf - by[a].perf; });
  if (names.length === 0) {
    wrap.innerHTML = '<div class="ch-empty">' + escHtml(periodName) + ' 실적 데이터가 없습니다</div>';
    return;
  }
  var won = function(n) { return Math.round(n).toLocaleString() + '원'; };
  var rows = [
    { label: '성과매출', get: function(o){ return o.perf; }, show: won, best: 'max' },
    { label: '입금액', get: function(o){ return o.rev; }, show: won, best: 'max' },
    { label: '상담→계약(입금 기준)', get: function(o){ return o.conv === null ? -1 : o.conv; }, show: function(o){ return o.consults + '건 → ' + o.contracts + '건' + (o.conv === null ? '' : ' (' + o.conv + '%)'); }, best: 'max', whole: true },
    { label: '현재 미수금', get: function(o){ return o.unpaid; }, show: won, best: '' }
  ];
  var cols = 'grid-template-columns:auto repeat(' + names.length + ',minmax(0,1fr))';
  var html = '<div class="ch-sr" style="' + cols + '"><div class="k"></div>' + names.map(function(n) {
    return '<div class="h">' + (typeof renderStaffBadge === 'function' ? renderStaffBadge(n, 22) : '') + '<b>' + escHtml(n) + '</b></div>';
  }).join('');
  rows.forEach(function(r) {
    var vals = names.map(function(n) { return r.get(by[n]); });
    var bestVal = Math.max.apply(null, vals);
    var allSame = vals.every(function(v) { return v === vals[0]; });
    html += '<div class="k">' + r.label + '</div>';
    names.forEach(function(n, i) {
      // 2026-12-26 선혜님 확정: 미수금은 강조하지 않음. 나머지는 가장 좋은 쪽에 형광그린 밑줄
      var isBest = r.best === 'max' && names.length > 1 && !allSame && vals[i] === bestVal && bestVal > 0;
      html += '<div class="v"><span' + (isBest ? ' class="best"' : '') + '>' + escHtml(r.whole ? r.show(by[n]) : r.show(vals[i])) + '</span></div>';
    });
  });
  html += '</div><details class="ch-fold"><summary>계산 기준 보기</summary><p>성과매출은 제품비용만, 실제 결제한 비율만큼만 반영해요. 미수금은 기간과 상관없이 지금 기준이에요. 형광그린 밑줄은 해당 항목에서 가장 좋은 쪽이에요.</p></details>';
  wrap.innerHTML = html;
}


/* (getMonthRevenue는 파일 상단 "매출 계산 공용 함수" 섹션에 이미 통합되어 정의됨) */

// 선금+잔금 기준 월별 건수 (계약 기준)
// 2026-10-23(계약 수 정의 통일): "계약"은 선금이 처음 입금된 달 기준으로 센다(고객 1명 = 1건).
// 예전엔 고객 등록일(c.date) 기준이라 등록만 하고 입금 안 한 고객이 섞이거나, 입금한 달과 어긋났음.
// 선금 입금일이 없으면(이관 데이터 등) 가장 이른 입금일로 대신한다.
function firstDepositMonth(c) { return firstDepositDate(c).slice(0, 7); }
// 2026-11-06 N-134①: 매출 탭 요약도 같은 기준(첫 선금 입금일)을 쓰도록 날짜 전체를 돌려주는 함수로 분리.
function firstDepositDate(c) {
  var first = '';
  getAllEstPays(c).forEach(function(e) {
    if ((Number(e.depositAmount) || 0) > 0 && e.depositDate && (!first || e.depositDate < first)) first = e.depositDate;
  });
  if (!first) {
    splitCustomerPayments(c).forEach(function(p) {
      if (!p.isRefund && !p.cancel && p.date && (!first || p.date < first)) first = p.date;
    });
  }
  return first;
}
// 2026-11-14(N-166 ⑤·N-167, 선혜님 '매월 상담수 / 매월 계약수 / 달성률 자료를 만들자' + '달성률은 선금이 들어오는 대로' + '보류 고객은 없어도 돼'):
// 월별 영업 실적표 계산(화면과 분리한 순수 함수). 기준은 선혜님이 정한 그대로:
//  · 상담 = 방문 예정일(c.date)이 그 달인 고객. 2026-11-19(선혜님 '보류를 한 것도 상담을 한 거면 쳐야지', 11-14 결정 변경 F-19): 보류(leadParked) 고객도 상담으로 센다
//  · 계약 = 첫 선금(계약금)을 받은 달(firstDepositMonth, 홈 계약건수와 같은 함수), 계약 전 단계(방문예약·상담·가견적)는 제외
//  · 계약률(입금월) = 그 달 계약 ÷ 그 달 상담 — 지난달 상담 고객이 이번 달 입금하면 100%를 넘을 수 있음
//  · 계약률(상담월) = 그 달 상담 고객 중 지금까지 계약금을 받은 고객 ÷ 그 달 상담
//  · 성과매출 = getMonthPerformanceRevenue(홈과 같은 함수, 선금이 들어오는 대로 입금 비율만큼 인식)
//  · 달성률 = 성과매출 ÷ 월 목표(홈 목표와 같은 설정값)
//  · 계약당 금액 = 그 달 계약 고객의 customers.performanceRevenue 평균
// 시작 달은 2026-08: 2~7월은 플러그에서 한꺼번에 옮겨 온 시공완료 고객이라 상담 전체가 아니고 입금 기록도 비어 있어 제외(N-166).
var MONTHLY_SALES_START = '2026-08';
function getMonthlySalesTable(customers, startKey, endKey, goalAmt) {
  var rows = [];
  var y = parseInt(startKey.slice(0, 4), 10), m = parseInt(startKey.slice(5, 7), 10);
  var endY = parseInt(endKey.slice(0, 4), 10), endM = parseInt(endKey.slice(5, 7), 10);
  while (y < endY || (y === endY && m <= endM)) {
    var key = y + '-' + String(m).padStart(2, '0');
    var consult = customers.filter(function(c) { return (c.date || '').slice(0, 7) === key; });
    var cohortContracts = consult.filter(function(c) { return PRE_CONTRACT_STAGES.indexOf(c.stage) < 0 && !!firstDepositDate(c); }).length;
    var contractCustomers = customers.filter(function(c) { return PRE_CONTRACT_STAGES.indexOf(c.stage) < 0 && firstDepositMonth(c) === key; });
    var contracts = contractCustomers.length;
    var perf = getMonthPerformanceRevenue(customers, key);
    var sumPerf = contractCustomers.reduce(function(a, c) { return a + (Number(c.performanceRevenue) || 0); }, 0);
    rows.push({
      key: key, consults: consult.length, contracts: contracts,
      rate: consult.length > 0 ? Math.round(contracts / consult.length * 100) : null,
      cohortContracts: cohortContracts,
      cohortRate: consult.length > 0 ? Math.round(cohortContracts / consult.length * 100) : null,
      perf: perf, goal: goalAmt,
      achieve: goalAmt > 0 ? Math.round(perf / goalAmt * 100) : null,
      avgPerf: contracts > 0 ? Math.round(sumPerf / contracts) : null
    });
    m++; if (m > 12) { m = 1; y++; }
  }
  return rows;
}

function renderMonthlySalesTable(customers) {
  var wrap = document.getElementById('chart-monthly-sales');
  if (!wrap) return;
  var s = typeof getSettings === 'function' ? getSettings() : {};
  var goalWan = parseInt(String((s && s.monthlyGoal) || '5000').replace(/[^0-9]/g, ''), 10) || 5000;
  var rows = getMonthlySalesTable(customers, MONTHLY_SALES_START, curMonthKeyLocal(), goalWan * 10000);
  // 2026-11-15(N-169): 달마다 그 달 목표 적용(마스터=전체 월 목표, 실장=본인 그 달 목표·없으면 '—')
  if (typeof getMonthGoalAmount === 'function') rows.forEach(function(r) { var g = getMonthGoalAmount(r.key); r.goal = g; r.achieve = (g > 0) ? Math.round(r.perf / g * 100) : null; });
  var won = function(n) { return n === null ? '—' : Math.round(n / 10000).toLocaleString() + '만'; };
  var pct = function(n) { return n === null ? '—' : n + '%'; };
  var html = '<table class="ch-tbl"><thead><tr><th>달</th><th>상담</th><th>계약</th><th>계약률</th><th>상담월 기준</th><th>성과매출</th><th>달성률</th><th>계약당</th></tr></thead><tbody>';
  rows.slice().reverse().forEach(function(r, idx) {
    var cur = r.key === curMonthKeyLocal();
    var bar = r.achieve === null ? '' : '<i class="ch-mb"><i style="width:' + Math.min(100, Math.max(0, r.achieve)) + '%"></i></i>';
    var td = function(label, val, cls) { return '<td data-l="' + label + '"' + (cls ? ' class="' + cls + '"' : '') + '>' + val + '</td>'; };
    html += '<tr' + (idx >= 2 ? ' class="is-old"' : '') + '>' +
      td('달', escHtml(r.key.slice(0, 4) + '.' + r.key.slice(5)) + (cur ? ' <em>(진행 중)</em>' : ''), 'm') +
      td('상담', r.consults + '건') + td('계약', r.contracts + '건', 'strong') + td('계약률', pct(r.rate)) + td('상담월 기준', pct(r.cohortRate)) +
      td('성과', won(r.perf), 'perf') + td('달성', bar + '<b>' + pct(r.achieve) + '</b>', 'ach') + td('계약당', won(r.avgPerf)) + '</tr>';
  });
  html += '</tbody></table>';
  var moreLabel = '이전 ' + (rows.length - 2) + '개월 보기 ▾';
  if (rows.length > 2) html += '<button type="button" class="ch-more">' + moreLabel + '</button>';
  html += '<details class="ch-fold"><summary>계산 기준 보기</summary><p>' +
    '상담 = 방문 예정일이 그 달인 고객(보류 포함) · 계약 = 계약금(선금)을 받은 달 · 달성률 = 성과매출 ÷ 그 달 목표(마스터 = 전체 월 목표 ' + escHtml(String(goalWan)) + '만원, 실장 = 마스터가 설정한 본인 달별 목표 · 미설정이면 —)<br>' +
    '"계약률"은 그 달 입금 건수 ÷ 그 달 상담 건수라 100%를 넘을 수 있어요. "상담월 기준"은 그 달 상담 고객 중 지금까지 계약금을 낸 비율이에요.<br>' +
    '2~7월은 플러그에서 옮겨 온 시공완료 고객이라 상담 전체가 아니어서 8월부터 보여줘요.</p></details>';
  wrap.innerHTML = html;
  var more = wrap.querySelector ? wrap.querySelector('.ch-more') : null;
  if (more) more.addEventListener('click', function() { more.textContent = wrap.querySelector('table').classList.toggle('show-old') ? '접기 ▴' : moreLabel; });
}

function getMonthContractCount(customers, monthKey) {
  return customers.filter(function(c) {
    if (PRE_CONTRACT_STAGES.indexOf(c.stage) >= 0) return false;
    return firstDepositMonth(c) === monthKey;
  }).length;
}
