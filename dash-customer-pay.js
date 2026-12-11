/* ══════════════════════════════════════════════════
   고객상세 - 결제(선금/잔금) 탭 렌더링
   ══════════════════════════════════════════════════
   dash-customer-detail.js에서 분리됨 (2026-07-17) —
   원래 openDetail() 함수 하나가 500줄 넘게 모든 탭을 다 그렸는데,
   결제 관련 로직만 이 파일로 분리함.
   openDetail()이 renderPaySection(c, payBody)를 호출함. */

// 2026-09-21(선혜님 - "그럼 언제 하라는거지??????" → 견적서별 결제
// 관리로 구조 전환 지시): 결제(선금/잔금)가 그동안 "고객 하나"에
// 저장돼서, 고객에게 견적서가 2개 이상이면 "이 결제가 어느 견적서
// 것인지" 근본적으로 알 방법이 없었음(시험가 고객 사례) - 실제 청구/
// 인보이스 시스템처럼 결제는 항상 "견적서 하나"에 속하도록 전환.
// renderPaySection(c, payBody, est)의 3번째 인자(est)가 있으면 그
// 견적서(est.id, est.price, est.deposit_amount 등 estimates 테이블
// 컬럼)를 기준으로 저장/표시하고, est가 없으면(신규 고객이라 견적서
// 자체가 아직 없는 경우) 예전처럼 고객(customers) 레벨에 저장하는
// 폴백을 그대로 유지 - 호출부(dash-customer-detail.js)가 이 고객의
// 견적서 개수만큼 이 함수를 반복 호출함.
function renderPaySection(c, payBody, est) {
  var payTarget = est || c; // 저장/표시 기준이 되는 대상(견적서 또는 폴백으로 고객)
  var payKeySuffix = est ? ('est_' + est.id) : ('id_' + c.id);
  // 2026-08-04: id기반 키를 우선 시도하고, 없으면 이름기반(예전 데이터)으로 폴백
  function getLocalPay() {
    try {
      var byKey = localStorage.getItem('dah_pay_'+payKeySuffix);
      if (byKey) return JSON.parse(byKey);
      if (!est) return JSON.parse(localStorage.getItem('dah_pay_'+c.clientName)||'{}');
      return {};
    } catch(e) { return {}; }
  }
  // 2026-10-14(환불 기능과 함께): 견적서가 있으면 결제의 기준은 서버 값뿐임. 이 기기에 남은 예전 임시저장(dah_pay_est_...)을 폴백으로 쓰면,
  // 환불·취소로 0이 된 칸이 옛 금액으로 되살아나 보이고 그대로 저장하면 환불이 무효가 되는 위험이 있어 견적서가 있을 땐 쓰지 않음.
  var _localPay = est ? {} : getLocalPay();
  // 결제 관리 섹션 - payTarget(견적서 또는 고객) 직접 사용 (localStorage 병행)
  var payData = {
    depositAmount:  payTarget.depositAmount  || payTarget.deposit_amount  || _localPay.depositAmount  || 0,
    depositDate:    payTarget.depositDate    || payTarget.deposit_date    || _localPay.depositDate    || '',
    depositMethod:  payTarget.depositMethod  || payTarget.deposit_method  || _localPay.depositMethod  || '',
    depositReceipt: payTarget.depositReceipt || payTarget.deposit_receipt || _localPay.depositReceipt || false,
    balanceAmount:  payTarget.balanceAmount  || payTarget.balance_amount  || _localPay.balanceAmount  || 0,
    balanceDate:    payTarget.balanceDate    || payTarget.balance_date    || _localPay.balanceDate    || '',
    balanceMethod:  payTarget.balanceMethod  || payTarget.balance_method  || _localPay.balanceMethod  || '',
    balanceReceipt: payTarget.balanceReceipt || payTarget.balance_receipt || _localPay.balanceReceipt || false
  };
  // "이 결제가 이 견적서 기준"이라는 뜻으로, 계산에 쓸 총액은 항상
  // 견적서 자체의 금액(est.price) - 여러 견적서 합계(c.price)가 아님.
  var payBasisPrice = est ? Number(est.price)||0 : Number(c.price)||0;

  var paySec = div('margin-bottom:14px;padding-bottom:14px;border-bottom:1px solid var(--border)', []);
  if (est && est.id) paySec.setAttribute('data-est-pay-id', est.id); // N-61: 다른 견적서 결제 칸으로 화면 이동할 때 찾는 표시
  if (est && est.estimateLabel) {
    // 2026-10-20(시험카 사례): 견적서가 2개 이상이면 "지금 입력하는 입금이 어느 견적서의 돈인지"를 눈에 띄게 표시(입금은 견적서마다 따로 기록됨)
    var _multiEst = false;
    try { var _all = JSON.parse(localStorage.getItem('dah_saved') || '[]'); _multiEst = _all.filter(function (e) { return (c.id && e.clientId) ? e.clientId === c.id : e.clientName === c.clientName; }).length > 1; } catch (eMulti) {}
    paySec.appendChild(div(_multiEst ? 'font-size:12px;font-weight:700;color:var(--dark);background:var(--ivory1);border:1px solid var(--border);border-radius:10px;padding:8px 10px;margin-bottom:8px;line-height:1.5' : 'font-size:11px;color:var(--sub);margin-bottom:8px', [
      el('span', {text: (_multiEst ? '📌 아래 입금은 이 견적서에만 기록돼요 → ' : '') + est.estimateLabel + ' · ' + payBasisPrice.toLocaleString() + '원'})
    ]));
  }
  var paySecTitleRow = div('display:flex;align-items:center;justify-content:space-between;margin-bottom:10px', [
    el('div', {style:'font-size:11px;font-weight:700;color:var(--sub);letter-spacing:1.5px;text-transform:uppercase', text:'결제 관리'})
  ]);
  // 2026-09-19(선혜님 - "결제를 선금 잔금을 해서 넣어서 토탈 금액이
  // 일치한지 그리고 일치하면 완납 표시가 제대로 표시 되야 하는데 그런게
  // 없네"): 선금+잔금 합계가 총액(payBasisPrice)과 정확히 일치하면
  // "완납" 배지를 보여주는 기능 - 이제 여러 견적서 합계가 아니라 이
  // 견적서 하나의 금액 기준.
  // 2026-10-19(추가 결제): 완납 뒤 증액으로 받은 추가 결제 줄도 합산(견적서가 있을 때만 있음)
  var extraPaidTotal = est ? getEstExtraRows(est).reduce(function(s, x){ return s + x.amount; }, 0) : 0;
  var payTotalForBadge = Number(payData.depositAmount || 0) + Number(payData.balanceAmount || 0) + extraPaidTotal;
  if (payBasisPrice > 0 && payTotalForBadge > 0 && payTotalForBadge === payBasisPrice) {
    paySecTitleRow.appendChild(el('span', {
      style: 'font-size:11px;font-weight:700;color:#2E7D32;background:#E8F5E9;padding:3px 10px;border-radius:10px',
      text: '✓ 완납'
    }));
  } else if (payBasisPrice > 0 && payTotalForBadge > 0) {
    // 2026-10-10(선혜님 - "선금을 보내면 잔금이 얼마 남았는지 뜨고, 금액이 같으면 매칭되는지
    // 눈으로 확인돼야 한다"): 완납 배지는 딱 맞을 때만 떴기 때문에, 모자라거나 넘칠 때는
    // 아무 표시가 없어 "잔금이 딱 맞는지" 확인이 안 됐음. 남은 금액/초과 금액을 항상 보여줌.
    var payDiff = payBasisPrice - payTotalForBadge;
    paySecTitleRow.appendChild(el('span', {
      'class': 'pay-remain-chip',
      style: 'font-size:11px;font-weight:700;padding:3px 10px;border-radius:10px;' + (payDiff > 0 ? 'color:#8A5A00;background:#FFF3D6' : 'color:#B3261E;background:#FDE7E5'),
      text: payDiff > 0 ? ('잔금 ' + payDiff.toLocaleString() + '원 남음') : ('⚠ ' + Math.abs(payDiff).toLocaleString() + '원 초과 입금')
    }));
  }
  paySec.appendChild(paySecTitleRow);

  function savePayData(pd, callback) {
    if (typeof logEvent === 'function') logEvent('payment_save', { hasDeposit: Number(pd.depositAmount) > 0, hasBalance: Number(pd.balanceAmount) > 0, customerId: c.id, customerName: c.clientName, estimateId: est ? est.id : null });
    var newDep = Number(pd.depositAmount)||0;
    var newBal = Number(pd.balanceAmount)||0;
    var paidTotal = newDep + newBal;
    // 1) localStorage 백업 (견적서 단위 키)
    localStorage.setItem('dah_pay_'+payKeySuffix, JSON.stringify(pd));
    if (est) {
      // 2026-09-21: 견적서별 결제 전환 - est가 있으면 estimates 테이블에
      // 저장. dah_saved(견적서 로컬 캐시)도 함께 갱신해서 화면이 새로고침
      // 전에도 최신 상태를 반영하게 함.
      try {
        var savedArr = JSON.parse(localStorage.getItem('dah_saved')||'[]');
        var savedIdx = savedArr.findIndex(function(x){ return x.id === est.id; });
        if (savedIdx >= 0) {
          savedArr[savedIdx].depositAmount = newDep; savedArr[savedIdx].depositDate = pd.depositDate||'';
          savedArr[savedIdx].depositMethod = pd.depositMethod||''; savedArr[savedIdx].depositReceipt = pd.depositReceipt||false;
          savedArr[savedIdx].balanceAmount = newBal; savedArr[savedIdx].balanceDate = pd.balanceDate||'';
          savedArr[savedIdx].balanceMethod = pd.balanceMethod||''; savedArr[savedIdx].balanceReceipt = pd.balanceReceipt||false;
          localStorage.setItem('dah_saved', JSON.stringify(savedArr));
        }
      } catch(eCache) {}
      var estPatchBody = {
        deposit_amount:  newDep, deposit_date: pd.depositDate||'', deposit_method: pd.depositMethod||'', deposit_receipt: pd.depositReceipt||false,
        balance_amount:  newBal, balance_date: pd.balanceDate||'', balance_method: pd.balanceMethod||'', balance_receipt: pd.balanceReceipt||false
      };
      // 2026-10-14(전문업체 점검 - 동시 수정): "내가 화면에서 본 선금/잔금 값이 지금도 서버 값과 같을 때만" 저장함(비교 후 교체).
      // 다른 사람(또는 다른 기기)이 그 사이에 입금을 고쳤다면 0건 매칭으로 거부되고, 낡은 화면이 남의 수정을 덮어쓰지 못함.
      // 견적서의 다른 필드(금액 등)가 바뀐 것은 충돌로 보지 않음(입금 칸만 비교).
      function payCasClause(col, v) {
        var n = Number(v) || 0;
        return n === 0 ? ('or(' + col + '.is.null,' + col + '.eq.0)') : (col + '.eq.' + n);
      }
      var estPatchPath = 'estimates?id=eq.' + est.id +
        '&and=(' + payCasClause('deposit_amount', est.depositAmount) + ',' + payCasClause('balance_amount', est.balanceAmount) + ')';
      sbXHR('PATCH', estPatchPath, estPatchBody, function(err, data){
        // 2026-10-14: 실장이 기록된 입금액을 줄이거나 입금일을 바꾸려 하면 DB가 거부함(마스터에게 환불·정정 요청). 그 이유를 그대로 알리고,
        // 이 기기에 먼저 반영해 둔 화면 값은 서버 값으로 되돌리기 위해 상세를 다시 엶(다시 저장 버튼은 의미 없음).
        if (err && err.text && /마스터/.test(String(err.text)) && typeof parseRefundError === 'function') {
          alert(parseRefundError(err));
          closeDetail(); openDetail(c.clientName, c.id);
          return;
        }
        if (err && err.zeroRows) {
          // 0건 매칭 = (a) 그 사이 누군가 입금을 바꿈(충돌) 또는 (b) 권한 문제. 서버 값을 다시 읽어 구분함.
          sbXHR('GET', 'estimates?id=eq.' + est.id + '&select=deposit_amount,balance_amount', null, function (eChk, rows) {
            var r0 = rows && rows[0];
            if (!eChk && r0 && ((Number(r0.deposit_amount) || 0) !== (Number(est.depositAmount) || 0) || (Number(r0.balance_amount) || 0) !== (Number(est.balanceAmount) || 0))) {
              alert('다른 사람(또는 다른 기기)이 그 사이에 이 견적서의 입금 내용을 바꿨어요.\n덮어쓰지 않도록 저장을 멈췄어요. 화면을 최신으로 불러올게요. 바뀐 내용을 확인한 뒤 다시 입력해 주세요.');
              if (typeof loadEstimatesAsync === 'function') { loadEstimatesAsync(function () { closeDetail(); openDetail(c.clientName, c.id); }, true); }
              else { closeDetail(); openDetail(c.clientName, c.id); }
            } else {
              showToast('⚠️ 결제정보가 서버에 반영되지 않았어요(권한 문제일 수 있어요) — 새로고침해서 확인해주세요');
            }
          });
          return;
        }
        if (err) {
          showToast('⚠️ 결제정보가 서버에 반영되지 않았어요' + (err.zeroRows ? '(권한 문제일 수 있어요)' : '') + ' — 새로고침해서 확인해주세요');
          // 2026-10-06(선혜님 - 칸반엔 100만원만 받았다고 뜨는데 결제 탭엔 완납): 알림은 몇 초 뒤 사라지고 화면은 내 브라우저에 먼저 저장한
          // 값을 "저장됨"처럼 보여줘서 서버에 안 갔다는 걸 알 수 없었음 - 화면에 남는 경고와 "다시 저장" 버튼을 둠.
          try {
            var oldBar = payBody.querySelector('.pay-unsynced'); if (oldBar) oldBar.remove();
            var bar = document.createElement('div'); bar.className = 'pay-unsynced';
            bar.style.cssText = 'margin:8px 0;padding:10px 12px;background:#FDECEA;border:1px solid #E5A19A;border-radius:10px;font-size:12px;color:#B3261E;font-weight:600;line-height:1.5';
            bar.appendChild(document.createTextNode('⚠️ 방금 입력한 결제가 서버에 저장되지 않았어요. 다른 기기나 칸반에는 안 보일 수 있어요. '));
            var retryBtn = document.createElement('button'); retryBtn.type = 'button'; retryBtn.textContent = '다시 저장';
            retryBtn.style.cssText = 'margin-left:6px;padding:4px 10px;border:1px solid #B3261E;border-radius:8px;background:#fff;color:#B3261E;font-size:12px;font-weight:700;cursor:pointer';
            retryBtn.onclick = function () {
              sbXHR('PATCH', estPatchPath, estPatchBody, function (e2) {
                if (e2) { showToast('⚠️ 아직 저장되지 않았어요 - 잠시 후 다시 눌러주세요'); }
                else { bar.remove(); showToast('✅ 서버에 저장됐어요'); }
              });
            };
            bar.appendChild(retryBtn);
            payBody.insertBefore(bar, payBody.firstChild);
          } catch (eBar) { /* 경고 표시 실패는 저장 흐름에 영향 없게 */ }
          // N-302(독립 검수 12-10): 실패했는데 아래로 이어지면 콜백이 상세를 닫고 다시 그려 위 경고가 지워지고 '저장된 것처럼' 보였음 → 여기서 멈춤(단계 이동도 하지 않음)
          return;
        }
        // 2026-10-02(선혜님 - "시험다/시험사 결제했는데 상담에 뜨니, 쌍둥이 함수도 찾고
        // 앞으로 이런 버그 안생기게 하는 방향도 찾아" 요청으로 구조 개선): customers의
        // deposit/balance 금액·날짜·수단·영수확인을 이 JS 코드가 직접 재계산해서 PATCH하던
        // 로직을 완전히 제거함 - estimates 테이블에 똑같은 책임을 지는 DB 트리거
        // (sync_customer_payment_from_estimates)가 이미 있었는데, 거기도 금액만 다루고
        // 날짜/수단/영수확인은 안 건드리는 "쌍둥이" 결함이 있었음. 트리거 쪽을 확장해서
        // (금액=합산, 날짜/수단/영수확인=가장 최근 값 대표) DB가 항상 정확히 보장하도록
        // 만들고, 여기 JS 중복 로직은 삭제 - 이제 위 estimates PATCH 한 번만 성공하면,
        // customers 동기화는 이 코드가 아니라 어떤 경로로 estimates가 바뀌든 자동으로
        // 보장됨(JS에 또 다른 "쓰기 경로"가 생겨도 재발 불가능한 구조).
        // 2026-09-11 이어짐: price_breakdown.deposit(자동계산된 50% 계획값)도
        // 함께 갱신 - 이제 "최신 견적서"를 다시 조회할 필요 없이, 결제가
        // 귀속된 정확한 그 견적서(est.id)를 바로 씀(더 정확해짐).
        if (!err && typeof SUPABASE_URL !== 'undefined') {
          try {
            var findEstXhr = new XMLHttpRequest();
            findEstXhr.open('GET', SUPABASE_URL + '/rest/v1/estimates?id=eq.' + encodeURIComponent(est.id) + '&select=price_breakdown', true);
            findEstXhr.setRequestHeader('apikey', SUPABASE_KEY);
            findEstXhr.setRequestHeader('Authorization', 'Bearer ' + (typeof getAuthToken === 'function' ? getAuthToken() : SUPABASE_KEY));
            findEstXhr.onload = function() {
              try {
                var estRows = JSON.parse(findEstXhr.responseText);
                var estRow = estRows && estRows[0];
                if (estRow && estRow.price_breakdown) {
                  var pb = Object.assign({}, estRow.price_breakdown);
                  pb.deposit = newDep;
                  pb.balance = (Number(pb.finalTotal) || 0) - newDep;
                  var patchEstXhr = new XMLHttpRequest();
                  patchEstXhr.open('PATCH', SUPABASE_URL + '/rest/v1/estimates?id=eq.' + encodeURIComponent(est.id), true);
                  patchEstXhr.setRequestHeader('apikey', SUPABASE_KEY);
                  patchEstXhr.setRequestHeader('Authorization', 'Bearer ' + (typeof getAuthToken === 'function' ? getAuthToken() : SUPABASE_KEY));
                  patchEstXhr.setRequestHeader('Content-Type', 'application/json');
                  patchEstXhr.send(JSON.stringify({ price_breakdown: pb }));
                }
              } catch (eEstFind) {}
            };
            findEstXhr.send();
          } catch (eEstOuter) {}
        }
        // 2026-10-11(선혜님 - "저장 충돌이 계속 난다", 시험사·시험다·시험마 사례를 DB 이력 시각 대조로 확정):
        // 위 estimates 저장 때문에 DB 트리거가 이 고객 행을 바로 갱신해서 고객의 updated_at(낙관적 잠금값)이 바뀜.
        // 이 화면이 들고 있던 예전 잠금값 그대로 곧바로 이어지는 고객 저장(단계 변경 등)은 스스로와 충돌했음.
        // 결제 저장이 성공하면 고객의 최신 잠금값을 다시 받아 로컬에 반영한 "다음에" 콜백을 실행함.
        if (!err) { est.depositAmount = newDep; est.balanceAmount = newBal; } // 같은 화면에서 이어 저장해도 가짜 충돌이 나지 않게 기준값 갱신
        // 2026-10-20(시험카 사례: 침구 완납 + 커튼 선금 50% = 견적서 2개): 대시보드 결제 저장은 견적서 입금만 바꿔서 고객의 매출 계산 기준금액(price)·성과매출이
        // 견적서 합계로 갱신되지 않았음(견적서 앱에서 저장할 때만 갱신) → 받은 돈이 기준금액보다 커 보이는 "초과 입금" 오표시. 견적서 앱 저장과 같은 규칙으로 맞춤.
        if (!err && c && c.id && typeof syncCustomerPriceFromPaidEstimates === 'function') {
          syncCustomerPriceFromPaidEstimates(c, function () { continueAfterPaySave(); });
          return;
        }
        continueAfterPaySave();
        function continueAfterPaySave() {
        if (!err && c && c.id && typeof fetchLatestUpdatedAt === 'function') {
          fetchLatestUpdatedAt('customers', c.id, function (freshUpdatedAt) {
            try {
              if (freshUpdatedAt) {
                c.updatedAt = freshUpdatedAt;
                if (typeof loadCustomers === 'function' && typeof saveCustomers === 'function') {
                  var arrLock = loadCustomers();
                  var tgtLock = arrLock.find(function (x) { return x.id === c.id; });
                  if (tgtLock) { tgtLock.updatedAt = freshUpdatedAt; saveCustomers(arrLock); }
                }
              }
            } catch (eLockRefresh) { /* 잠금값 갱신 실패는 저장 흐름에 영향 없게 */ }
            if (callback) callback();
          });
          return;
        }
        if (callback) callback();
        }
      });
      return;
    }
    // ── est가 없는 경우(견적서가 아직 없는 신규 고객): 예전처럼 고객
    // (customers) 레벨에 저장하는 폴백 그대로 유지 ──
    // 2026-08-25(선혜님 발견 — "오지은 실장이 119만원 입금했는데 목표가 그대로"):
    // 매출(목표달성률) 계산은 customers.price/performance_revenue를 기준으로
    // 하는데, 이 두 필드는 오직 견적서를 저장할 때만 채워지고 있었음. 견적서
    // 없이(또는 이 결제화면이 그 견적과 연결이 안 된 채) 입금 정보만 먼저
    // 기록하면, 실제로 돈은 들어왔는데도 매출 집계엔 전혀 안 잡히는 빈틈이
    // 있었음. price/performance_revenue가 아직 비어있는(0) 고객이면, 이번에
    // 입력한 입금 총액만큼은 최소한 매출로 잡히도록 자동으로 채워줌(이미
    // 값이 있으면 덮어쓰지 않음 — 견적서 기반 정확한 금액을 그대로 존중).
    var priceWasEmpty = !(Number(c.price) > 0) && !(Number(c.performanceRevenue) > 0);
    if (c.id) localStorage.setItem('dah_pay_id_'+c.id, JSON.stringify(pd));
    // 2) customers 캐시 업데이트
    var arr = loadCustomers();
    var idx = c.id ? arr.findIndex(function(x){ return x.id === c.id; }) : arr.findIndex(function(x){ return x.clientName === c.clientName; });
    if (idx >= 0) {
      if (priceWasEmpty && paidTotal > 0) { arr[idx].price = paidTotal; arr[idx].performanceRevenue = paidTotal; }
      arr[idx].depositAmount  = Number(pd.depositAmount)||0;
      arr[idx].depositDate    = pd.depositDate||'';
      arr[idx].depositMethod  = pd.depositMethod||'';
      arr[idx].depositReceipt = pd.depositReceipt||false;
      arr[idx].balanceAmount  = Number(pd.balanceAmount)||0;
      arr[idx].balanceDate    = pd.balanceDate||'';
      arr[idx].balanceMethod  = pd.balanceMethod||'';
      arr[idx].balanceReceipt = pd.balanceReceipt||false;
      saveCustomers(arr);
    }
    // 3) Supabase 동기화
    if (c.id) {
      var patchBody = {
        deposit_amount:  Number(pd.depositAmount)||0,
        deposit_date:    pd.depositDate||'',
        deposit_method:  pd.depositMethod||'',
        deposit_receipt: pd.depositReceipt||false,
        balance_amount:  Number(pd.balanceAmount)||0,
        balance_date:    pd.balanceDate||'',
        balance_method:  pd.balanceMethod||'',
        balance_receipt: pd.balanceReceipt||false
      };
      if (priceWasEmpty && paidTotal > 0) { patchBody.price = paidTotal; patchBody.performance_revenue = paidTotal; }
      // 2026-09-06(선혜님 지적 — "선금이 입금되었고 실측준비중인데 왜 결제
      // 처리 목록에 안 뜨지"로 발견, 실제 DB로 재현 확인): 이 PATCH는
      // 곧바로 다음 줄에서(콜백을 안 기다리고) changeStage()가 호출되면서
      // changeStage() 내부의 saveCustomerToDb()(낙관적 잠금 사용)와 거의
      // 동시에 서버로 나가고 있었음 - 이 PATCH가 먼저 서버에 도착해
      // updated_at을 갱신시키면, 뒤이은 saveCustomerToDb()가 오래된
      // updated_at을 락값으로 들고 있어 "동시저장충돌"로 조용히 실패하는
      // 경우가 있었음(실제로 deposit_amount는 반영됐는데 stage는 '가견적'
      // 그대로 남은 고객을 DB에서 발견함). 콜백을 추가해서, 이 PATCH가
      // 끝난 뒤에만 changeStage()가 실행되도록 순서를 보장함.
      sbXHR('PATCH', 'customers?id=eq.'+c.id, patchBody, function(err, data){
        if (err) {
          showToast('⚠️ 결제정보가 서버에 반영되지 않았어요' + (err.zeroRows ? '(권한 문제일 수 있어요)' : '') + ' — 새로고침해서 확인해주세요');
          // N-307(독립 검수 12-11, N-302의 쌍둥이): 견적서 없는 고객 경로도 실패했는데 콜백(상세 재그림·단계 이동)이 이어져 경고가 사라지고 저장된 것처럼 보였음 → 화면에 남는 경고만 두고 멈춤
          try {
            var oldBar2 = payBody && payBody.querySelector('.pay-unsynced'); if (oldBar2) oldBar2.remove();
            if (payBody) {
              var bar2 = document.createElement('div'); bar2.className = 'pay-unsynced';
              bar2.style.cssText = 'margin:8px 0;padding:10px 12px;background:#FDECEA;border:1px solid #E5A19A;border-radius:10px;font-size:12px;color:#B3261E;font-weight:600;line-height:1.5';
              bar2.textContent = '⚠️ 방금 입력한 결제가 서버에 저장되지 않았어요. 화면을 새로고침해서 확인한 뒤 다시 입력해 주세요.';
              payBody.insertBefore(bar2, payBody.firstChild);
            }
          } catch (eBar2) { /* 경고 표시 실패는 저장 흐름에 영향 없게 */ }
          return;
        } else if (data && data[0] && data[0].updated_at) {
          // 2026-09-08(선혜님 지적 - "너가 이런데이터를 만들기만 하고
          // 방치한게 꽤 되는걸로 아는데" → 실제 client_error_logs에서
          // 오늘 발생한 "시험파" 고객 저장실패로 재발 확인): 어제(9/6)
          // savePayData→changeStage 순서는 보장했지만, savePayData의
          // PATCH 성공 후 로컬스토리지의 락값(updatedAt)을 갱신하는 걸
          // 빠뜨렸음 - 그래서 곧바로 이어지는 changeStage()가 여전히
          // 낡은 updatedAt으로 saveCustomerToDb()를 호출해 "동시저장충돌"
          // (0건 매칭)로 실패하고 있었음. 서버 응답의 최신 updated_at을
          // 로컬에 반영해서, 뒤이은 changeStage()가 최신 락값을 쓰게 함.
          var arr = loadCustomers();
          var localC = arr.find(function(x){ return x.id === c.id; });
          if (localC) {
            localC.updatedAt = data[0].updated_at;
            // 2026-10-24: DB 규칙이 이 결제 저장 때문에 단계를 자동으로 올렸으면(서버가 돌려준 행의 stage) 화면·기기에도 즉시 반영한다.
            // 반영하지 않으면 이 기기가 옛 단계를 들고 있다가 다음 저장 때 되돌려버릴 수 있다.
            if (data[0].stage && data[0].stage !== localC.stage) {
              var movedFrom = localC.stage;
              localC.stage = data[0].stage; c.stage = data[0].stage;
              try { showToast('단계가 자동으로 "' + data[0].stage + '"(으)로 이동됐어요 (이전: ' + movedFrom + ')'); } catch (eT) {}
            }
            saveCustomers(arr);
          }
        }
        if (callback) callback();
      });
    } else {
      if (callback) callback();
    }
  }

  // 선금 섹션
  // 2026-08-10: 선금/잔금 입력폼도 "저장" 버튼 누르기 전에 중단(모달 닫힘,
  // 새로고침 등)되면 입력값이 날아가던 문제 - 고객ID별 임시저장 키로 해결.
  // (반드시 depositDone 체크/buildDepForm 최초호출보다 먼저 정의할 것 —
  // 처음엔 아래쪽에 뒀다가 payDraftKey가 undefined인 채로 buildDepForm이
  // 먼저 호출되는 버그가 있었음)
  // 2026-10-30(N-63, 선혜님 - 잔금 날짜 기본값이 오늘이 아니라 옛 날짜 10-20으로 떠 있었음): 임시저장이 ①고객 단위라 견적서끼리 섞이고
  // ②기한 없이 남아 옛 날짜가 기본값이 됐음 → 견적서별 키 + "저장한 날(day)이 오늘인 임시저장만" 되살림(어제 이전 것은 버림).
  var payDraftKey = 'dah_pay_draft_' + c.id + (est ? ('_' + est.id) : '');
  function getPayDraft() {
    var d = {};
    try { d = JSON.parse(localStorage.getItem(payDraftKey) || '{}') || {}; } catch(e) { d = {}; }
    var today = todayStr();
    Object.keys(d).forEach(function (k) { if (!d[k] || d[k].day !== today) delete d[k]; });
    return d;
  }
  function savePayDraft(section, data) {
    var d = getPayDraft(); data.day = todayStr(); d[section] = data;
    try { localStorage.setItem(payDraftKey, JSON.stringify(d)); } catch(e) {}
  }
  function clearPayDraft(section) {
    var d = getPayDraft(); delete d[section];
    try { localStorage.setItem(payDraftKey, JSON.stringify(d)); } catch(e) {}
  }

  var depositDone = payData.depositAmount && payData.depositDate;
  var depSec = div('margin-bottom:var(--sp-2);padding:var(--sp-3);background:'+(depositDone?'#F5FAF5':'var(--ivory1)')+';border-radius:12px;border:1px solid '+(depositDone?'#B0D4B0':'var(--border)'), []);
  var depTitle = div('display:flex;align-items:center;justify-content:space-between;margin-bottom:var(--sp-2)', [
    el('div', {style:'font-size:12px;font-weight:700;color:var(--dark)', text:(depositDone?'✔ ':'')+'선금 (계약금)'}),
  ]);
  if (depositDone) {
    var depEditBtn = btn('font-size:11px;color:#6B6B6B;background:none;border:1px solid var(--border);border-radius:10px;padding:2px 8px;cursor:pointer;font-family:inherit', '수정', function(){
      depSec.innerHTML = ''; buildDepForm();
    });
    depTitle.appendChild(depEditBtn);
    depSec.appendChild(depTitle);
    depSec.appendChild(el('div', {style:'font-size:11px;font-weight:800;color:var(--dark);letter-spacing:-0.5px;margin-bottom:2px', text: Number(payData.depositAmount).toLocaleString()+'원'}));
    depSec.appendChild(el('div', {style:'font-size:11px;color:#6B6B6B', text: (payData.depositMethod||'') + ' · ' + (payData.depositDate||'') + (payData.depositReceipt?' · 현금영수증 ✔':'')}));
  } else {
    depSec.appendChild(depTitle);
    buildDepForm();
  }

  function buildDepForm() {
    var depDraft = (!payData.depositAmount) ? (getPayDraft().dep || {}) : {};
    var depForm = div('display:flex;flex-wrap:wrap;gap:6px', []);
    var depMethod = el('select', {style:'flex:1;min-width:80px;padding:6px;border:1px solid var(--border);border-radius:12px;font-size:11px;font-family:inherit;background:#fff'});
    ['카드','현금'].forEach(function(m){ var o=el('option',{}); o.value=m; o.textContent=m; depMethod.appendChild(o); });
    if (payData.depositMethod) depMethod.value = payData.depositMethod;
    else if (depDraft.method) depMethod.value = depDraft.method;
    var depAmt = el('input', {type:'text', placeholder:'선금 금액', style:'flex:2;min-width:90px;padding:6px;border:1px solid var(--border);border-radius:12px;font-size:11px;font-family:inherit'});
    if (payData.depositAmount) depAmt.value = Number(payData.depositAmount).toLocaleString();
    else if (depDraft.amount) depAmt.value = depDraft.amount;
    var depDate = el('input', {type:'date', style:'flex:2;min-width:110px;padding:6px;border:1px solid var(--border);border-radius:12px;font-size:11px;font-family:inherit'});
    if (payData.depositDate) depDate.value = payData.depositDate;
    else if (depDraft.date) depDate.value = depDraft.date;
    else depDate.value = todayStr();
    var depReceipt = el('label', {style:'display:flex;align-items:center;gap:var(--sp-1);font-size:11px;color:#6B6B6B;cursor:pointer;width:100%'});
    var depReceiptChk = el('input', {type:'checkbox'}); depReceiptChk.checked = payData.depositReceipt || depDraft.receipt || false;
    depReceipt.appendChild(depReceiptChk); depReceipt.appendChild(document.createTextNode('현금영수증'));
    function saveDepDraft() {
      savePayDraft('dep', { method: depMethod.value, amount: depAmt.value, date: depDate.value, receipt: depReceiptChk.checked });
    }
    depMethod.addEventListener('change', saveDepDraft);
    depAmt.addEventListener('input', saveDepDraft);
    depDate.addEventListener('change', saveDepDraft);
    depReceiptChk.addEventListener('change', saveDepDraft);
    // 2026-09-08(선혜님 지시 - "카드든 현금이든 나눠서 할 경우 추가할 수
    // 있게 해줘"): 결제방법을 카드/현금 중 하나만 고를 수 있어서, 나눠서
    // 입금됐을 때(예: 일부는 카드, 일부는 현금) 기록할 방법이 없었음.
    // 기존 한 줄(방법+금액)은 그대로 두고, "+ 결제수단 추가" 버튼으로
    // 같은 형태의 줄을 더 붙일 수 있게 함 - 저장시 모든 줄의 금액을
    // 합산하고, 방법들은 " + "로 조합한 문자열로 저장(예: "카드 500,000원
    // + 현금 500,000원"). DB 스키마(deposit_amount 단일 숫자 컬럼) 변경
    // 없이 처리 가능해 다른 곳(매출계산, 단계전환 등)에 영향 없음.
    var depExtraWrap = div('display:flex;flex-direction:column;gap:6px;width:100%', []);
    var depExtraRows = [];
    function addDepExtraRow() {
      var row = div('display:flex;flex-wrap:wrap;gap:6px;width:100%', []);
      var m = el('select', {style:'flex:1;min-width:80px;padding:6px;border:1px solid var(--border);border-radius:12px;font-size:11px;font-family:inherit;background:#fff'});
      ['카드','현금'].forEach(function(mm){ var o=el('option',{}); o.value=mm; o.textContent=mm; m.appendChild(o); });
      var a = el('input', {type:'text', placeholder:'추가 금액', style:'flex:2;min-width:90px;padding:6px;border:1px solid var(--border);border-radius:12px;font-size:11px;font-family:inherit'});
      var rm = btn('padding:6px 10px;background:var(--ivory1);color:#6B6B6B;border:none;border-radius:12px;font-size:11px;font-family:inherit;cursor:pointer', '×', function(){
        depExtraWrap.removeChild(row);
        depExtraRows = depExtraRows.filter(function(r){ return r !== rowObj; });
      });
      row.appendChild(m); row.appendChild(a); row.appendChild(rm);
      depExtraWrap.appendChild(row);
      var rowObj = { method: m, amount: a };
      depExtraRows.push(rowObj);
    }
    var depAddBtn = btn('padding:6px 10px;background:transparent;color:var(--terra);border:1px dashed var(--terra);border-radius:12px;font-size:11px;font-family:inherit;cursor:pointer;width:100%', '+ 결제수단 추가(나눠 받은 경우)', addDepExtraRow);
    var depSave = btn('width:100%;padding:9px;background:var(--dark);color:#fff;border:none;border-radius:12px;font-size:12px;font-weight:700;font-family:inherit;cursor:pointer;margin-top:var(--sp-1)', '선금 저장', function(){
      var inputAmt = Number(depAmt.value.replace(/[^0-9]/g,'')) || 0;
      // 추가된 줄들의 금액을 합산 및 방법 조합
      var methodParts = [];
      if (inputAmt > 0) methodParts.push(depMethod.value + ' ' + inputAmt.toLocaleString() + '원');
      depExtraRows.forEach(function(r){
        var amt = Number(r.amount.value.replace(/[^0-9]/g,'')) || 0;
        if (amt > 0) { inputAmt += amt; methodParts.push(r.method.value + ' ' + amt.toLocaleString() + '원'); }
      });
      // 2026-09-21(견적서별 결제 관리 전환 작업 중, full_lifecycle_simulation.js
      // 재검증으로 발견): 금액을 0원(또는 빈 값)으로 두고 저장을 눌러도 이걸
      // 그대로 막지 않고 저장을 진행하고 있었음 - 이때 날짜 입력칸은 이미
      // 기본값(오늘 날짜)으로 채워져 있으니, balanceAmount='0'과 balanceDate가
      // 함께 저장돼서 "0" && "날짜"가 둘 다 truthy라 이후 이 결제가 "완료됨"
      // (수정 버튼만 있는 상태)으로 잘못 표시되는 실제 버그로 이어짐 - 원래도
      // 있던 결함인데 오늘 처리 흐름이 바뀌며 우연히 노출됨. 0원이면 애초에
      // 저장할 내용 자체가 없으니 조용히 아무 일도 안 하고 끝냄.
      if (inputAmt <= 0) { return; }
      if (inputAmt > 0 && !depDate.value) {
        alert('입금 날짜를 입력해주세요.');
        depDate.focus();
        return;
      }
      // 2026-12-07 N-262-4(부산 엘시티 고객님: 견적서 없이 고객에게 입금을 넣었는데 나중에 지울 길이 없었음): 견적서가 없는 고객에게는 입금이 고객 쪽에만 기록되고
      // 견적서를 만든 뒤에도 따로 남아 있다. 실수로 넣기 쉬우니 실제 입금인지 한 번 확인한다(견적서가 있으면 견적서에 기록되므로 해당 없음).
      if (!est && !window.confirm('이 고객은 아직 저장된 견적서가 없어요.\n\n지금 입력한 ' + inputAmt.toLocaleString() + '원을 "실제로 입금된 돈"으로 기록할까요?\n(견적서를 만든 뒤에도 이 입금은 고객 쪽에 따로 남아요. 확실하지 않으면 [취소]를 눌러 주세요)')) return;
      // 2026-10-15: 입금 합계가 견적금액을 넘으면 저장 전에 분명히 경고(시험라·시험아 사례 - 환불/재결제는 "환불 등록"으로 처리해야 기록이 남음)
      var depTotalAfter = inputAmt + (Number(payData.balanceAmount) || 0) + extraPaidTotal;
      var depOver = payBasisPrice > 0 && depTotalAfter > payBasisPrice;
      if (depOver && !confirm('⚠️ 입금 합계(' + depTotalAfter.toLocaleString() + '원)가 견적금액(' + payBasisPrice.toLocaleString() + '원)보다 ' + (depTotalAfter - payBasisPrice).toLocaleString() + '원 많아요.\n카드 취소 후 재결제나 환불이 있었다면 입금칸을 고치지 말고 마스터가 "환불 등록"을 먼저 해야 기록이 남아요.\n그래도 이대로 저장할까요?')) return;
      var expectedHalf = Math.round((payBasisPrice || 0) * 0.5);
      if (depositRatioNeedsConfirm(inputAmt, payBasisPrice, depOver)) {
        var proceed = confirm(
          '입력하신 선금(' + inputAmt.toLocaleString() + '원)이 견적금액의 50%(' + expectedHalf.toLocaleString() + '원)와 달라요.\n'
          + '이대로 저장할까요?'
        );
        if (!proceed) return;
      }
      var newPd = Object.assign({}, payData);
      newPd.depositMethod  = methodParts.length > 1 ? methodParts.join(' + ') : depMethod.value;
      newPd.depositAmount  = String(inputAmt);
      newPd.depositDate    = depDate.value;
      newPd.depositReceipt = depReceiptChk.checked;
      clearPayDraft('dep');
      savePayData(newPd, function(){
        // 2026-08-05: 0원인데도 무조건 다음 단계로 넘어가던 버그 수정 —
        // 실제로 입금액이 0보다 클 때만 "선금결제 완료"로 간주해 단계 전환
        if (inputAmt > 0 && DAH_PRE_CONTRACT_STAGES.indexOf(c.stage) >= 0) changeStage('선금결제');
        closeDetail(); openDetail(c.clientName, c.id);
      });
    });
    depForm.appendChild(depMethod); depForm.appendChild(depAmt); depForm.appendChild(depDate); depForm.appendChild(depReceipt);
    depSec.appendChild(depForm); depSec.appendChild(depExtraWrap); depSec.appendChild(depAddBtn); depSec.appendChild(depSave);
  }
  paySec.appendChild(depSec);

  // 잔금 섹션
  // 2026-09-21(선혜님 지적 — "시험가 두번째 견적서가 완납으로 끝나는
  // 건인데 결제부분이 왜 이렇지??": 계약금(선금) 하나만으로 이미 견적
  // 총액을 다 채운 경우(예: 620,000원 견적에 계약금 620,000원), 잔금
  // 자체가 존재하지 않는데도 화면은 "아직 잔금 안 받음"으로 보고 빈
  // 입력창을 계속 띄우고 있었음 - "완납"이라는 상단 배지랑 앞뒤가
  // 안 맞는 화면이었음. 계약금만으로 총액이 채워졌는지부터 먼저 확인해서,
  // 그 경우엔 입력폼 대신 "잔금 없음(계약금으로 완납)"이라는 확정 상태로
  // 보여줌 - 실제로 받을 잔금이 없는데 입력을 유도하는 화면 자체를 없앰.
  var totalPrice = Number(payTarget.price || c.price || 0);
  var depositPaidAmount = Number(payData.depositAmount) || 0;
  var noBalanceNeeded = totalPrice > 0 && depositPaidAmount >= totalPrice;
  var balanceDone = payData.balanceAmount && payData.balanceDate;
  var balSec = div('padding:var(--sp-3);background:'+((balanceDone||noBalanceNeeded)?'#F5FAF5':'var(--ivory1)')+';border-radius:12px;border:1px solid '+((balanceDone||noBalanceNeeded)?'#B0D4B0':'var(--border)'), []);
  var balTitle = div('display:flex;align-items:center;justify-content:space-between;margin-bottom:var(--sp-2)', [
    el('div', {style:'font-size:12px;font-weight:700;color:var(--dark)', text:((balanceDone||noBalanceNeeded)?'✔ ':'')+'잔금'})
  ]);
  if (noBalanceNeeded && !balanceDone) {
    balSec.appendChild(balTitle);
    balSec.appendChild(el('div', {style:'font-size:11px;font-weight:800;color:var(--dark);letter-spacing:-0.5px', text:'잔금 없음(계약금으로 완납)'}));
  } else if (balanceDone) {
    var balEditBtn = btn('font-size:11px;color:#6B6B6B;background:none;border:1px solid var(--border);border-radius:10px;padding:2px 8px;cursor:pointer;font-family:inherit', '수정', function(){
      balSec.innerHTML = ''; buildBalForm();
    });
    balTitle.appendChild(balEditBtn);
    balSec.appendChild(balTitle);
    balSec.appendChild(el('div', {style:'font-size:11px;font-weight:800;color:var(--dark);letter-spacing:-0.5px;margin-bottom:2px', text: Number(payData.balanceAmount).toLocaleString()+'원'}));
    balSec.appendChild(el('div', {style:'font-size:11px;color:#6B6B6B', text: (payData.balanceMethod||'') + ' · ' + (payData.balanceDate||'') + (payData.balanceReceipt?' · 현금영수증 ✔':'')}));
  } else {
    balSec.appendChild(balTitle);
    buildBalForm();
  }
  function buildBalForm() {
    var balDraft = (!payData.balanceAmount) ? (getPayDraft().bal || {}) : {};
    var balForm = div('display:flex;flex-wrap:wrap;gap:6px', []);
    var balMethod = el('select', {style:'flex:1;min-width:80px;padding:6px;border:1px solid var(--border);border-radius:12px;font-size:11px;font-family:inherit;background:#fff'});
    ['카드','현금'].forEach(function(m){ var o=el('option',{}); o.value=m; o.textContent=m; balMethod.appendChild(o); });
    if (payData.balanceMethod) balMethod.value = payData.balanceMethod;
    else if (balDraft.method) balMethod.value = balDraft.method;
    var balAmt = el('input', {type:'text', placeholder: (payBasisPrice > 0 && payBasisPrice - (Number(payData.depositAmount)||0) > 0) ? ('잔금 금액 (예상 ' + (payBasisPrice - (Number(payData.depositAmount)||0)).toLocaleString() + '원)') : '잔금 금액', style:'flex:2;min-width:90px;padding:6px;border:1px solid var(--border);border-radius:12px;font-size:11px;font-family:inherit'});
    if (payData.balanceAmount) balAmt.value = Number(payData.balanceAmount).toLocaleString();
    else if (balDraft.amount) balAmt.value = balDraft.amount;
    var balDate = el('input', {type:'date', style:'flex:2;min-width:110px;padding:6px;border:1px solid var(--border);border-radius:12px;font-size:11px;font-family:inherit'});
    if (payData.balanceDate) balDate.value = payData.balanceDate;
    else if (balDraft.date) balDate.value = balDraft.date;
    else balDate.value = todayStr();
    var balReceipt = el('label', {style:'display:flex;align-items:center;gap:var(--sp-1);font-size:11px;color:#6B6B6B;cursor:pointer;width:100%'});
    var balReceiptChk = el('input', {type:'checkbox'}); balReceiptChk.checked = payData.balanceReceipt || balDraft.receipt || false;
    balReceipt.appendChild(balReceiptChk); balReceipt.appendChild(document.createTextNode('현금영수증'));
    function saveBalDraft() {
      savePayDraft('bal', { method: balMethod.value, amount: balAmt.value, date: balDate.value, receipt: balReceiptChk.checked });
    }
    balMethod.addEventListener('change', saveBalDraft);
    balAmt.addEventListener('input', saveBalDraft);
    balDate.addEventListener('change', saveBalDraft);
    balReceiptChk.addEventListener('change', saveBalDraft);
    // 2026-09-08(선혜님 지시 - "카드든 현금이든 나눠서 할 경우 추가할 수
    // 있게 해줘"): 선금과 동일한 방식 - 나눠서 입금됐을 때 줄을 추가해서
    // 각각 기록, 저장시 합산+조합 문자열로 처리.
    var balExtraWrap = div('display:flex;flex-direction:column;gap:6px;width:100%', []);
    var balExtraRows = [];
    function addBalExtraRow() {
      var row = div('display:flex;flex-wrap:wrap;gap:6px;width:100%', []);
      var m = el('select', {style:'flex:1;min-width:80px;padding:6px;border:1px solid var(--border);border-radius:12px;font-size:11px;font-family:inherit;background:#fff'});
      ['카드','현금'].forEach(function(mm){ var o=el('option',{}); o.value=mm; o.textContent=mm; m.appendChild(o); });
      var a = el('input', {type:'text', placeholder:'추가 금액', style:'flex:2;min-width:90px;padding:6px;border:1px solid var(--border);border-radius:12px;font-size:11px;font-family:inherit'});
      var rm = btn('padding:6px 10px;background:var(--ivory1);color:#6B6B6B;border:none;border-radius:12px;font-size:11px;font-family:inherit;cursor:pointer', '×', function(){
        balExtraWrap.removeChild(row);
        balExtraRows = balExtraRows.filter(function(r){ return r !== rowObj; });
      });
      row.appendChild(m); row.appendChild(a); row.appendChild(rm);
      balExtraWrap.appendChild(row);
      var rowObj = { method: m, amount: a };
      balExtraRows.push(rowObj);
    }
    var balAddBtn = btn('padding:6px 10px;background:transparent;color:var(--terra);border:1px dashed var(--terra);border-radius:12px;font-size:11px;font-family:inherit;cursor:pointer;width:100%', '+ 결제수단 추가(나눠 받은 경우)', addBalExtraRow);
    var balSave = btn('width:100%;padding:9px;background:var(--dark);color:#fff;border:none;border-radius:12px;font-size:12px;font-weight:700;font-family:inherit;cursor:pointer;margin-top:var(--sp-1)', '잔금 저장', function(){
      var inputAmt = Number(balAmt.value.replace(/[^0-9]/g,'')) || 0;
      var methodParts = [];
      if (inputAmt > 0) methodParts.push(balMethod.value + ' ' + inputAmt.toLocaleString() + '원');
      balExtraRows.forEach(function(r){
        var amt = Number(r.amount.value.replace(/[^0-9]/g,'')) || 0;
        if (amt > 0) { inputAmt += amt; methodParts.push(r.method.value + ' ' + amt.toLocaleString() + '원'); }
      });
      // 2026-09-21: 선금 저장과 동일한 이유 - 0원이면 저장할 내용 자체가
      // 없으니 조용히 아무 일도 안 하고 끝냄(날짜 기본값과 맞물려 "0"&&날짜가
      // 둘 다 truthy가 되어 결제완료로 잘못 표시되는 걸 원천 차단).
      if (inputAmt <= 0) { return; }
      if (inputAmt > 0 && !balDate.value) {
        alert('입금 날짜를 입력해주세요.');
        balDate.focus();
        return;
      }
      // 2026-12-07 N-262-4(부산 엘시티 고객님: 견적서 없이 고객에게 입금을 넣었는데 나중에 지울 길이 없었음): 견적서가 없는 고객에게는 입금이 고객 쪽에만 기록되고
      // 견적서를 만든 뒤에도 따로 남아 있다. 실수로 넣기 쉬우니 실제 입금인지 한 번 확인한다(견적서가 있으면 견적서에 기록되므로 해당 없음).
      if (!est && !window.confirm('이 고객은 아직 저장된 견적서가 없어요.\n\n지금 입력한 ' + inputAmt.toLocaleString() + '원을 "실제로 입금된 돈"으로 기록할까요?\n(견적서를 만든 뒤에도 이 입금은 고객 쪽에 따로 남아요. 확실하지 않으면 [취소]를 눌러 주세요)')) return;
      var balTotalAfter = (Number(payData.depositAmount) || 0) + inputAmt + extraPaidTotal;
      var balOver = payBasisPrice > 0 && balTotalAfter > payBasisPrice;
      if (balOver && !confirm('⚠️ 입금 합계(' + balTotalAfter.toLocaleString() + '원)가 견적금액(' + payBasisPrice.toLocaleString() + '원)보다 ' + (balTotalAfter - payBasisPrice).toLocaleString() + '원 많아요.\n카드 취소 후 재결제나 환불이 있었다면 입금칸을 고치지 말고 마스터가 "환불 등록"을 먼저 해야 기록이 남아요.\n그래도 이대로 저장할까요?')) return;
      var expectedBalance = Math.max(0, (payBasisPrice || 0) - (Number(payData.depositAmount) || 0));
      if (!balOver && payBasisPrice > 0 && inputAmt > 0 && inputAmt !== expectedBalance) {
        var proceed = confirm(
          '입력하신 잔금(' + inputAmt.toLocaleString() + '원)이 예상 잔금(견적금액-선금, ' + expectedBalance.toLocaleString() + '원)과 달라요.\n'
          + '이대로 저장할까요?'
        );
        if (!proceed) return;
      }
      var newPd = Object.assign({}, payData);
      newPd.balanceMethod  = methodParts.length > 1 ? methodParts.join(' + ') : balMethod.value;
      newPd.balanceAmount  = String(inputAmt);
      newPd.balanceDate    = balDate.value;
      newPd.balanceReceipt = balReceiptChk.checked;
      clearPayDraft('bal');
      savePayData(newPd, function(){
        // 2026-10-24: 잔금 저장 때 앱이 단계를 시공준비중으로 직접 올리던 동작 제거.
        // 단계 이동은 DB 규칙(완납→잔금결제, 발주 완료→시공준비중) 한 곳에서만 한다. 사람이 직접 고르는 이동은 그대로.
        closeDetail(); openDetail(c.clientName, c.id);
      });
    });
    balForm.appendChild(balMethod); balForm.appendChild(balAmt); balForm.appendChild(balDate); balForm.appendChild(balReceipt);
    balSec.appendChild(balForm); balSec.appendChild(balExtraWrap); balSec.appendChild(balAddBtn); balSec.appendChild(balSave);
  }
  paySec.appendChild(balSec);
  // 2026-10-19: 추가 결제(완납 뒤 증액 등) - dash-extra-pay.js
  if (est && typeof appendExtraPaySection === 'function') appendExtraPaySection(paySec, est, c);
  // 2026-10-11: 견적서별 "입금 내역 보기"(읽기 전용, 이력에서 읽음) - dash-pay-history.js
  if (est && typeof appendPayHistory === 'function') appendPayHistory(paySec, est);
  // 2026-10-14: 환불 영역(마스터 환불 등록·취소, 실장은 읽기 전용) - dash-refund.js
  if (est && typeof appendRefundSection === 'function') appendRefundSection(paySec, est, c);
  if (payBody) payBody.appendChild(paySec);
}


// 2026-10-20: 견적서 앱 저장(est-save-stages.js)과 같은 규칙 - "입금이 기록된 견적서(계약 건)들의 금액 합계"를 고객의 price / performance_revenue 로 맞춤.
// 입금된 견적서가 하나도 없으면 건드리지 않음. 조회·저장이 실패해도 결제 저장 흐름은 계속(조용히 건너뜀 + 콘솔 경고).
function syncCustomerPriceFromPaidEstimates(c, done) {
  var finish = function () { try { if (done) done(); } catch (e) { console.warn(e); } };
  try {
    sbXHR('GET', 'estimates?client_id=eq.' + c.id + '&is_archived=eq.false&select=id,price,performance_revenue,deposit_amount,balance_amount', null, function (err, rows) {
      if (err || !Array.isArray(rows)) { console.warn('고객 기준금액 동기화: 견적서 조회 실패'); finish(); return; }
      var sumPrice = 0, sumPerf = 0, paidCount = 0;
      rows.forEach(function (r) {
        if ((Number(r.deposit_amount) || 0) + (Number(r.balance_amount) || 0) > 0) { paidCount++; sumPrice += Number(r.price) || 0; sumPerf += Number(r.performance_revenue) || 0; }
      });
      if (paidCount === 0) { finish(); return; }
      if (Number(c.price) === sumPrice && Number(c.performanceRevenue) === sumPerf) { finish(); return; }
      sbXHR('PATCH', 'customers?id=eq.' + c.id, { price: sumPrice, performance_revenue: sumPerf }, function (e2) {
        if (e2) { console.warn('고객 기준금액 동기화 저장 실패'); finish(); return; }
        try {
          c.price = sumPrice; c.performanceRevenue = sumPerf;
          if (typeof loadCustomers === 'function' && typeof saveCustomers === 'function') {
            var arr = loadCustomers(); var t = arr.find(function (x) { return x.id === c.id; });
            if (t) { t.price = sumPrice; t.performanceRevenue = sumPerf; saveCustomers(arr); }
          }
        } catch (e3) {}
        finish();
      });
    });
  } catch (e) { console.warn('고객 기준금액 동기화 예외', e); finish(); }
}
