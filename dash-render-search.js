/* ══════════════════════════════════════════════════
   고객목록(검색) 탭 렌더링
   ══════════════════════════════════════════════════
   dash-render.js에서 분리됨 (2026-07-17). */

function renderSearch() {
  var allLoaded = loadCustomers();
  // 2026-09-15("누락된 오류나 문제는 없니??"로 확인 중 발견): 직원 계정으로
  // 검색해도 "미배정" 고객은 이름/전화번호를 정확히 입력해도 검색 결과에
  // 전혀 안 나옴 - 실제 고객이 전화해서 문의했는데 직원이 검색하면
  // "없는 고객"처럼 보여서 중복 등록으로 이어질 위험이 있음. 홈화면
  // 미배정 버그(2026-09-15)와 똑같은 원인 - "미배정"은 그 누구 이름과도
  // 안 맞아서 조용히 걸러짐. 홈화면 때와 동일하게 미배정만 예외로 통과.
  var all = filterForStaffWithUnassigned(allLoaded, currentUser);
  // 정렬 적용 (2026-07-20: 예전엔 정렬버튼을 눌러도 반영이 안 되던 버그 수정)
  all = (typeof sortCustomers === 'function' && typeof _currentSort !== 'undefined') ? sortCustomers(all, _currentSort) : all.slice().reverse();
  // 2026-08-06 중요 수정: "완료 후 14일 지나면 고객목록에서 자동으로 숨김"은
  // 잘못된 설계였음 — 선혜님이 명확히 "고객 정보는 그냥 다 보이게 해야지, 보관함은
  // 견적서 쪽(시공완료 보관함/계약 안한 보관함)에 있어야 하는 거였다"고 정정함.
  // 그래서 이 화면(고객목록)에선 isArchived 관련 필터/숨김을 전부 제거함.
  if (typeof _currentStageFilter !== 'undefined' && _currentStageFilter === 'parked') {
    all = all.filter(function(c){ return c.leadParked === true; });
  } else if (typeof _currentStageFilter !== 'undefined' && _currentStageFilter === 'origstaff') {
    // 2026-12-09(N-272): 인수인계로 마스터가 된 옛 담당자 고객만
    all = all.filter(function(c){ return typeof getOrigStaffName === 'function' && !!getOrigStaffName(c); });
  } else if (typeof _currentStageFilter !== 'undefined' && _currentStageFilter === 'unpaid') {
    // 2026-08-28(선혜님 요청 - "미수금 현황판"): 공용함수(getUnpaidAmount)로
    // 판정 - 홈화면 "처리 필요" 알림과 동일 기준 사용(체크리스트 24번).
    all = all.filter(function(c){ return getUnpaidAmount(c) > 0; });
  } else if (typeof _currentStageFilter !== 'undefined' && _currentStageFilter !== 'all') {
    all = all.filter(function(c){ return c.stage === _currentStageFilter; });
  } else {
    // 전체/일반 단계 필터에서는 대기 중인 리드는 기본적으로 숨김(따로 눌러야 보임)
    all = all.filter(function(c){ return !c.leadParked; });
  }
  var q = (document.getElementById('cust-search').value || '').trim();
  // "보관 고객 포함" 체크박스는 이제 완전삭제 전 소프트삭제된 고객만 담당
  // (isArchived 관련 로직은 위에서 이미 전부 제거됨 — 고객목록은 항상 전원 표시)
  var showDeleted = document.getElementById('show-archived')?.checked || false;
  var filtered = q
    ? all.filter(function(c) { return searchMatch(c, q); })
    : all;
  var customers = showDeleted ? filtered : filtered.filter(function(c){ return !isSoftDeleted(c); });
  var deletedCount = filtered.filter(function(c){ return isSoftDeleted(c); }).length;
  // 2026-08-06: "전체 N건"이라고 라벨을 붙이면서 실제로는 삭제고객 뺀 숫자만
  // 세고 있으면 오해를 줄 수 있어서, 소프트삭제 고객이 있을 땐 같이 표시.
  var countEl = document.getElementById('search-count');
  if (countEl) {
    if (q) {
      countEl.textContent = '검색 결과 ' + customers.length + '건';
    } else if (showDeleted) {
      countEl.textContent = filtered.length + '명';
    } else {
      var totalCount = customers.length + deletedCount;
      countEl.textContent = deletedCount > 0
        ? (totalCount + '명 (활성 ' + customers.length + ' · 삭제보관 ' + deletedCount + ')')
        : (totalCount + '명');
    }
  }
  var listEl = document.getElementById('search-list'); listEl.innerHTML = '';
  // 2026-08-28(선혜님 요청 - "미수금 현황판"): 미수금 필터일 때 상단에
  // 총 합계를 보여줘서, 목록을 하나하나 안 더해도 전체 규모를 한눈에 알 수 있게 함.
  var unpaidSummaryEl = document.getElementById('search-unpaid-summary');
  if (typeof _currentStageFilter !== 'undefined' && _currentStageFilter === 'unpaid') {
    var totalUnpaid = customers.reduce(function(sum, c) {
      return sum + (typeof getUnpaidAmount === 'function' ? getUnpaidAmount(c) : Math.max(0, (Number(c.price)||0) - ((Number(c.depositAmount)||0) + (Number(c.balanceAmount)||0))));
    }, 0);
    if (!unpaidSummaryEl) {
      unpaidSummaryEl = document.createElement('div');
      unpaidSummaryEl.id = 'search-unpaid-summary';
      unpaidSummaryEl.style.cssText = 'background:#F4F3F1;border:1px solid var(--terra);border-radius:12px;padding:12px 16px;margin-bottom:12px;font-size:13px;font-weight:500;color:var(--terra)';
      listEl.parentNode.insertBefore(unpaidSummaryEl, listEl);
    }
    unpaidSummaryEl.textContent = '미수금 ' + customers.length + '건 합계: ' + totalUnpaid.toLocaleString() + '원';
    unpaidSummaryEl.style.display = '';
  } else if (unpaidSummaryEl) {
    unpaidSummaryEl.style.display = 'none';
  }
  if (customers.length === 0) { (function(){
    var _emp = document.createElement('div');
    _emp.className = 'empty-state';
    _emp.innerHTML = q
      ? '<svg class="empty-state-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><path d="m16.5 16.5 4 4"/></svg><div class="empty-state-title">검색 결과가 없습니다</div><div class="empty-state-desc">다른 이름으로 검색해보세요</div>'
      : '<svg class="empty-state-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/></svg><div class="empty-state-title">등록된 고객이 없습니다</div><div class="empty-state-desc">+ 고객 버튼으로<br>첫 고객을 등록해보세요</div>';
    listEl.appendChild(_emp);
  })(); renderOtherStaffReadOnlyRows(q, listEl); return; }
  customers.forEach(function(c) {
    var row = el('div', {class:'cust-item'});
    var left = el('div', {class:'ci-left'});

    // 이름 + 재구매 뱃지
    var nameRow = el('div', {class:'ci-name'});
    var nameSpan = el('span', {}); nameSpan.textContent = c.clientName;
    nameRow.appendChild(nameSpan);
    if (typeof renderOrigStaffTag === 'function') { var oTag = renderOrigStaffTag(c); if (oTag) nameRow.insertAdjacentHTML('beforeend', oTag); }
    if (c.visitCount > 1) {
      var rTag = el('span', {class:'rebuy-tag'}); rTag.textContent = '재구매';
      nameRow.appendChild(rTag);
    }
    left.appendChild(nameRow);

    // 연락처 + 공간
    var subSpan = el('span', {class:'ci-sub'});
    subSpan.textContent = [c.phone, c.space].filter(Boolean).join(' · ');
    left.appendChild(subSpan);

    // 주소 + 담당자 (가운데 칸)
    var sub2 = el('div', {class:'ci-addr'});
    sub2.textContent = [c.addr, c.staffName && c.staffName!=='마스터' ? c.staffName : ''].filter(Boolean).join(' · ');

    var right = el('div', {class:'ci-right'});
    // 받은 돈이 아직 없으면 '예상'(진행현황 카드와 같은 기준), 금액이 없으면 —
    var priceEl = el('div', {class:'ci-price'});
    var received = typeof getReceivedAmount === 'function' ? getReceivedAmount(c) : ((Number(c.depositAmount)||0) + (Number(c.balanceAmount)||0));
    priceEl.textContent = !Number(c.price) ? '—' : (received <= 0 ? '예상 ' : '') + fmt(c.price);
    // 2026-08-28(선혜님 요청 - "미수금 현황판"): 칸반카드의 "받은 X원"과
    // 짝을 이루는 표시 - 전체금액 아래에 미수금(아직 못 받은 금액)을
    // 주황색으로 별도 표시. 완납이면 표시 안 함(불필요한 정보 추가 방지).
    // 2026-10-10(선혜님 - "잔금이 얼마 남았는지/딱 맞는지 눈으로 확인"): 같은 기준(getPayStatus)으로
    // 잔금 남음 / 완납 / 초과 입금을 한 줄로 보여줌. 받은 돈이 아직 0이면 예전처럼 "미수금".
    var unpaidAmt = getUnpaidAmount(c);
    var payStat = getPayStatus(c);
    var unpaidEl = null;
    if (payStat.state === 'full') {
      unpaidEl = el('div', {'class':'pay-status-chip', style:'font-size:12px;color:#625D57;font-weight:500;margin-top:2px'});
      unpaidEl.textContent = '✓ 완납';
    } else if (payStat.state === 'over') {
      unpaidEl = el('div', {'class':'pay-status-chip dah-ic dah-ic-warn', style:'font-size:11px;color:#B3261E;font-weight:500;margin-top:2px'});
      unpaidEl.textContent = Math.abs(payStat.diff).toLocaleString() + '원 초과 입금';
    } else if (unpaidAmt > 0 && Number(c.price) > 0) {
      unpaidEl = el('div', {'class':'pay-status-chip', style:'font-size:12px;color:#625D57;font-weight:500;margin-top:2px'});
      unpaidEl.textContent = (payStat.state === 'partial' ? '잔금 ' : '미수금 ') + unpaidAmt.toLocaleString() + '원' + (payStat.state === 'partial' ? ' 남음' : '');
    }

    // 단계 뱃지 + 날짜
    var stageNo = typeof DAH_STAGE_ORDER !== 'undefined' ? DAH_STAGE_ORDER.indexOf(c.stage) + 1 : 0;
    var stageEl = el('div', {class:'ci-stage stage-pill '+c.stage}); stageEl.textContent = (stageNo ? stageNo + ' ' : '') + getDisplayStageLabel(c);
    var dateEl  = el('div', {class:'ci-days'});
    if (c.date) {
      var diff = daysDiff(c.date);
      dateEl.textContent = diff === 0 ? '오늘' : diff > 0 ? '상담 후 '+diff+'일' : Math.abs(diff)+'일 후';
    }

    right.appendChild(priceEl);
    if (unpaidEl) right.appendChild(unpaidEl);
    if (c.leadParked) {
      var unparkBtn = el('button', {style:'margin-top:4px;padding:0 10px;min-height:32px;background:var(--dark);color:#fff;border:none;border-radius:8px;font-size:10px;font-weight:500;font-family:inherit;cursor:pointer'});
      unparkBtn.textContent = '복귀';
      unparkBtn.addEventListener('click', function(e) {
        e.stopPropagation();
        if (!confirm(c.clientName + ' 님을 다시 연락 온 것으로 표시하고 목록으로 복귀시킬까요?')) return;
        c.leadParked = false;
        var all2 = loadCustomers();
        var t = all2.find(function(x){ return x.id === c.id; }) || all2.find(function(x){ return x.clientName === c.clientName; });
        if (t) t.leadParked = false;
        saveCustomers(all2);
        unparkLead(c, function() {
          renderSearch();
          showToast(c.clientName + ' 님을 목록으로 복귀시켰어요');
        });
      });
      right.appendChild(unparkBtn);
    }
    row.appendChild(left); row.appendChild(sub2); row.appendChild(stageEl); row.appendChild(right); row.appendChild(dateEl);
    (function(name, id) { row.addEventListener('click', function() { openDetail(name, id); }); })(c.clientName, c.id);
    listEl.appendChild(row);
  });
  renderOtherStaffReadOnlyRows(q, listEl);
}

// 2026-12-20(N-399~401, 선혜님 'B-전체'): 실장이 검색할 때 다른 담당자 고객이 있으면 '읽기 전용' 줄로 보여 준다(누가 담당인지·단계·금액).
// 열기·수정·입금·발주·알림톡 버튼은 없다(수정은 DB 규칙이 본인 담당만 허용). 검색어가 있을 때만 보여 목록이 길어지지 않게 한다.
function renderOtherStaffReadOnlyRows(q, listEl) {
  if (!q || !currentUser || currentUser.role !== 'staff' || !listEl) return;
  var others = getOtherStaffCustomers().filter(function(c) { return !isSoftDeleted(c) && searchMatch(c, q); });
  if (!others.length) return;
  var head = el('div', {class:'other-staff-head', style:'margin:14px 4px 6px;font-size:12px;font-weight:500;color:var(--sub)'});
  head.textContent = '다른 담당자 고객 ' + others.length + '건 (보기만 가능)';
  listEl.appendChild(head);
  others.forEach(function(c) {
    var row = el('div', {class:'other-staff-row', style:'display:flex;justify-content:space-between;gap:8px;padding:10px 12px;margin:0 0 6px;border:1px dashed var(--line,#ddd);border-radius:10px;background:#FAFAFA;color:var(--sub)'});
    var left = el('div', {});
    var nm = el('div', {style:'font-weight:500;color:var(--dark)'}); nm.textContent = c.clientName;
    var sub = el('div', {style:'font-size:11px;margin-top:2px'}); sub.textContent = [c.phone, c.space, (c.staffName || '마스터') + ' 담당'].filter(Boolean).join(' · ');
    left.appendChild(nm); left.appendChild(sub);
    var right = el('div', {style:'text-align:right;font-size:11px'});
    var st = el('div', {}); st.textContent = getDisplayStageLabel(c);
    var money = el('div', {style:'margin-top:2px'});
    var got = (Number(c.depositAmount) || 0) + (Number(c.balanceAmount) || 0);
    money.textContent = fmt(c.price) + (got > 0 ? ' · 받은 ' + got.toLocaleString() + '원' : '');
    right.appendChild(st); right.appendChild(money);
    row.appendChild(left); row.appendChild(right);
    listEl.appendChild(row);
  });
}
