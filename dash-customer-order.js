/* ══════════════════════════════════════════════════
   고객상세 - 발주 탭 렌더링
   ══════════════════════════════════════════════════
   dash-customer-detail.js에서 분리됨 (2026-07-17). */

// 발주서에서 손으로 고친 칸 수를 알려주는 한 줄(없으면 null). 저장 위치: order_status.orderSnap.docEdits.items
function dahOrderDocEditNote(orderStatus) {
  try {
    var snap = orderStatus && orderStatus.orderSnap;
    var items = snap && snap.docEdits && snap.docEdits.items;
    if (!Array.isArray(items) || items.length === 0) return null;
    var who = snap.docEdits.by ? (' · ' + snap.docEdits.by) : '';
    var at = snap.docEdits.at ? (' · ' + String(snap.docEdits.at).replace('T', ' ')) : '';
    return '📝 발주서에서 직접 고친 칸 ' + items.length + '개 있음' + who + at + ' — 견적서와 다르게 나갔을 수 있어요';
  } catch (e) { return null; }
}

// 이 고객에게 실제로 해당하는 발주 항목 목록을 반환 (2026-07-21 공용함수로 분리)
// — 예전엔 발주탭과 홈화면 "처리필요"가 각자 다른 기준으로 판단해서, 홈화면 쪽은
// "5개 항목 중 하나라도 체크되면 전부 완료"로 오판하는 심각한 버그가 있었음.
// 이제 두 곳 다 이 함수 하나로 "관련 항목 중 안 끝난 게 있는지"를 정확히 판단함.
function getRelevantOrderItems(c) {
  var savedEsts = [];
  try { savedEsts = JSON.parse(localStorage.getItem('dah_saved')||'[]'); } catch(e) {}
  // 동명이인 안전 매칭 (2026-08-04 수정) — 예전엔 이름만으로 매칭해서, 동명이인이
  // 있으면 서로 다른 사람의 견적(커튼/블라인드 구성)이 섞여 최신순 정렬되고,
  // 그 중 아무거나 최신인 게 뽑혀서 엉뚱한 발주항목(예: 커튼만 있는 고객에게
  // 블라인드 발주가 뜨는 등)이 나오는 실제 버그가 있었음
  var myEsts = savedEsts.filter(function(e){
    return (c.id && e.clientId) ? e.clientId === c.id : e.clientName === c.clientName;
  });
  myEsts.sort(function(a,b){ return (b.savedAt||b.date||'') > (a.savedAt||a.date||'') ? 1 : -1; });
  // 2026-10-27(H-30): 예전엔 '가장 최근 견적서 1건'만 봐서, 같은 고객이 커튼·블라인드 견적서와 '기타만' 견적서를 같이 만들면
  // 최신이 기타만일 때 발주 항목이 하나도 안 떴음(시험카 사례). DB 규칙(dah_order_complete)과 똑같이 '보관되지 않은 모든 견적서'의
  // 품목을 합쳐서 판단한다. 품목 정보가 하나도 없으면 예전처럼 5개 전부 보여준다.
  var liveEsts = myEsts.filter(function(e){ return e.isArchived !== true; });
  var estHasData = false, hasCurtain = false, hasBlind = false;
  liveEsts.forEach(function(e){
    var cc = Number(e.curtainCount)||0, bc = Number(e.blindCount)||0;
    if (cc > 0 || bc > 0 || (Array.isArray(e.lineItems) && e.lineItems.length > 0)) estHasData = true;
    if (cc > 0) hasCurtain = true;
    if (bc > 0) hasBlind = true;
  });
  if (!estHasData) { hasCurtain = true; hasBlind = true; }
  var allOrderItems = [
    { key: 'fabric', label: dahOrderField('fabric', 'statusName', '원단') + ' 발주', relevant: hasCurtain },
    { key: 'production', label: dahOrderField('production', 'statusName', '제작') + ' 발주', relevant: hasCurtain },
    { key: 'blind', label: dahOrderField('blind', 'statusName', '블라인드') + ' 발주', relevant: hasBlind },
    { key: 'material', label: dahOrderField('material', 'statusName', '자재') + ' 발주', relevant: hasCurtain }, // 2026-11-15 N-165 P3: 이름은 shared-order-defs.js 한 곳
    { key: 'install', label: '시공 발주', relevant: hasCurtain || hasBlind }
  ];
  return allOrderItems.filter(function(item){ return item.relevant; });
}

// 2026-08-06 신규: 견적서는 있는데(latestEst 존재) 정작 line_items/제품개수가
// 하나도 없어서 "발주할 게 없다"고 조용히 판단되던 케이스(시험터님 실제 사례)를
// 구분. 이 경우 hasIncompleteOrder()는 false를 반환해서 처리필요 목록에서
// 아예 사라졌었는데, "발주할 게 정말 없음"과 "데이터가 비어서 판단 불가"는
// 전혀 다른 상황이라 구분해서 다르게 알려줘야 함.
function hasOrderDataGap(c) {
  var savedEsts = [];
  try { savedEsts = JSON.parse(localStorage.getItem('dah_saved')||'[]'); } catch(e) {}
  var myEsts = savedEsts.filter(function(e){
    return (c.id && e.clientId) ? e.clientId === c.id : e.clientName === c.clientName;
  });
  if (myEsts.length === 0) return false; // 견적서 자체가 없으면 이건 별개 문제(발주 판단은 정상 동작)
  myEsts.sort(function(a,b){ return (b.savedAt||b.date||'') > (a.savedAt||a.date||'') ? 1 : -1; });
  var latestEst = myEsts[0];
  var curtainCount = Number(latestEst.curtainCount)||0;
  var blindCount = Number(latestEst.blindCount)||0;
  var lineItemsCount = Array.isArray(latestEst.lineItems) ? latestEst.lineItems.length : 0;
  return curtainCount === 0 && blindCount === 0 && lineItemsCount === 0;
}

// 발주 항목이 완료됐는지 (기존 boolean true 형식과 신규 {done,vendor,date} 객체 형식 둘 다 지원)
function isOrderItemDone(orderStatus, key) {
  var v = orderStatus[key];
  if (v && typeof v === 'object') return !!v.done;
  return !!v;
}

// 2026-11-07(N-141b): DB 자동 이동 규칙(dah_target_stage)과 똑같이 — 시공 발주 = 시공일 지정.
// 시공일이 있고 '미정' 표시가 아니면 '시공 발주'는 완료로 본다(처음부터 시공일을 다 잡는 경우가 적어서, 시공일이 정해지는 순간 끝난 것으로 봄).
function isInstallDateSet(c) {
  return !!(c && c.installDate && !c.installDateTbd);
}
// 고객 기준의 발주 항목 완료 여부(시공 항목은 시공일로도 완료 처리)
function isOrderItemDoneFor(c, orderStatus, key) {
  if (key === 'install' && isInstallDateSet(c)) return true;
  return isOrderItemDone(orderStatus, key);
}

// 이 고객에게 아직 안 끝난(관련은 있는데 미체크인) 발주 항목이 있는지
function hasIncompleteOrder(c) {
  var orderStatus = c.orderStatus || {};
  var items = getRelevantOrderItems(c);
  return items.some(function(item){ return !isOrderItemDoneFor(c, orderStatus, item.key); });
}

// 2026-11-15 N-165 P2(N-163 처방 ①·N-164 ④): 시공일이 오늘부터 7일 안인데 발주(시공 제외)가 아직 안 끝난 고객이면 { days: 남은 일수(0=오늘), missing: ['원단 발주', …] }를 돌려준다(아니면 null).
// 이유: 발주를 해도 앱에 체크가 안 남으면 단계가 조용히 멈추거나(이상옥·민지성 사례) 시공 직전까지 아무도 모름 → 시공이 가까울수록 눈에 띄게. 문구는 홈(dash-render.js)에서 만든다.
// todayYmd = 'YYYY-MM-DD'(한국 날짜). 시공일이 오늘 이전이면 '시공일 지남' 안내가 따로 있어 여기서는 안 다룸.
function getUrgentOrderInfo(c, todayYmd) {
  if (!c || ['확정견적', '잔금결제', '시공준비중'].indexOf(c.stage) < 0) return null;
  if (!isInstallDateSet(c) || !/^\d{4}-\d{2}-\d{2}$/.test(String(c.installDate)) || !/^\d{4}-\d{2}-\d{2}$/.test(String(todayYmd || ''))) return null;
  var DAY = 86400000;
  var days = Math.round((Date.parse(c.installDate + 'T00:00:00Z') - Date.parse(todayYmd + 'T00:00:00Z')) / DAY);
  if (!(days >= 0 && days <= 7)) return null;
  var orderStatus = c.orderStatus || {};
  var missing = getRelevantOrderItems(c).filter(function(item){ return item.key !== 'install' && !isOrderItemDoneFor(c, orderStatus, item.key); })
    .map(function(item){ return item.label; });
  return missing.length ? { days: days, missing: missing } : null;
}

// 2026-11-12(N-162)·11-13(N-164): '시공준비중'으로 안 넘어가는 이유를 돌려준다.
// N-164 이후 DB 규칙 = 입금 완료 + 시공일 지정(미정 아님). 원단·제작·자재·블라인드 발주 체크는 단계를 막지 않는 참고 기록이므로 여기 사유에 넣지 않는다.
function getOrderWaitLabels(c) {
  if (!c) return [];
  // 2026-12-20(N-390): 배송 전용(실측·시공 없음)은 시공일이 없는 게 정상 — '시공일 입력 필요'라고 하면 안 됨(발송 처리는 담당자가 직접 단계를 옮김, 홈·견적서 목록 안내 참고)
  if (typeof isDeliveryOnlyCustomer === 'function' && isDeliveryOnlyCustomer(c)) return [];
  return isInstallDateSet(c) ? [] : ['시공일 입력 필요'];
}

function renderOrderSection(c, orderBody) {
  // 2026-08-06 수정: "선금결제 단계부터" 발주현황을 보여주고 있었는데, 그 시점엔
  // 아직 실측 전이라 뭘 발주할지 알 수도 없는 상태 — 홈화면 처리필요 판단 기준과
  // 다르게 따로 관리되고 있던 게 불일치의 원인이었음(선혜님 실제 사례로 발견).
  // 실측이 끝나고 사이즈가 확정된 뒤(확정견적~)부터 보이도록 통일.
  var ORDER_STAGES = ['확정견적', '잔금결제', '시공준비중', '시공완료'];
  if (ORDER_STAGES.indexOf(c.stage) >= 0) {
    var orderStatus = c.orderStatus || {};
    var orderItems = getRelevantOrderItems(c);

    // 2026-09-22(선혜님 - "다 해야지"로 전 영역 재검사 중 발견 - 결제탭
    // 서버재확인 안전장치와 정확히 같은 계열): getRelevantOrderItems가
    // 오직 이 기기의 로컬 캐시(dah_saved)만 보고 있어서, 다른 기기에서
    // 견적서를 작성했거나 캐시가 비어있으면 실제로는 발주할 품목이
    // 있는데도 "없음"으로 잘못 판단할 위험이 있었음(김은/시험거 결제
    // 사건과 같은 근본 원인).
    //
    // 재검증 과정에서 이 안전장치끼리도 서로 부딪히는 걸 발견함: 결제탭
    // 안전장치(dash-customer-detail.js)가 먼저 실행돼서 이 고객의 견적서를
    // 캐시에 이미 넣어두는데, 그건 결제(선금/잔금) 정보만 채우고 품목
    // (line_items)은 안 채워서, 여기서 "캐시에 이미 뭔가 있으니 됐다"고
    // 착각해 건너뛸 뻔했음(견적서 id가 이미 있으면 무조건 스킵하던
    // existingIds 로직 때문) - 이제 "품목 정보가 실제로 있는지"까지
    // 정확히 확인해서, 다른 안전장치가 남긴 불완전한 항목이면 품목만
    // 채워 보완하도록 함.
    var myCachedEsts = [];
    try {
      var allCached = JSON.parse(localStorage.getItem('dah_saved')||'[]');
      myCachedEsts = allCached.filter(function(e){ return (c.id && e.clientId) ? e.clientId === c.id : e.clientName === c.clientName; });
    } catch(eReadCache) {}
    var hasLineItemsInCache = myCachedEsts.some(function(e){ return Array.isArray(e.lineItems) && e.lineItems.length > 0; });
    if (!hasLineItemsInCache && c.id && typeof sbXHR === 'function') {
      sbXHR('GET', 'estimates?client_id=eq.' + encodeURIComponent(c.id) + '&select=id,client_id,client_name,price,line_items,contract_status,updated_at,created_at&order=updated_at.desc', null, function(err, rows) {
        if (err || !Array.isArray(rows) || rows.length === 0) return;
        var validRows = rows.filter(function(r){ return String(r.client_id) === String(c.id); });
        if (validRows.length === 0) return;
        try {
          var cacheArr = JSON.parse(localStorage.getItem('dah_saved')||'[]');
          var byId = {}; cacheArr.forEach(function(x, idx){ if (x.id) byId[x.id] = idx; });
          var changedAny = false;
          validRows.forEach(function(r){
            if (!r.line_items || !r.line_items.length) return; // 서버에도 품목이 없으면 채울 게 없음
            if (byId[r.id] !== undefined) {
              // 이미 있는 항목(다른 안전장치가 넣어둔 불완전한 것 포함) -
              // 품목이 비어있으면 이번에 채워서 보완
              var existingEntry = cacheArr[byId[r.id]];
              if (!Array.isArray(existingEntry.lineItems) || existingEntry.lineItems.length === 0) {
                existingEntry.lineItems = r.line_items;
                changedAny = true;
              }
            } else {
              cacheArr.push({ id: r.id, clientId: r.client_id, clientName: r.client_name, price: r.price, lineItems: r.line_items, contractStatus: r.contract_status, savedAt: (typeof estSavedAtFromRow === 'function') ? estSavedAtFromRow(r) : (r.created_at || r.updated_at) });
              changedAny = true;
            }
          });
          if (changedAny) {
            localStorage.setItem('dah_saved', JSON.stringify(cacheArr));
            if (currentDetailId === c.id && typeof renderOrderSection === 'function') renderOrderSection(c, orderBody);
          }
        } catch(eCacheFix) {}
      });
    }

    // 견적서에 이미 입력했던 거래처 정보 가져오기 (2026-07-21 신규)
    // — 견적서 작성시 거래처를 이미 입력했다면, 발주탭에서 또 입력할 필요 없이
    // 자동으로 채워지도록. 여러 곳을 썼으면 자동완성 목록으로 골라잡게 함.
    var savedEsts3 = [];
    try { savedEsts3 = JSON.parse(localStorage.getItem('dah_saved')||'[]'); } catch(e) {}
    // 2026-08-05: 이름으로만 매칭하던 버그 수정 — 위 getRelevantOrderItems()와 동일하게
    // id가 있으면 id 우선 매칭(동명이인이면 서로 다른 사람의 거래처가 자동완성되는 걸 방지)
    var myEsts3 = savedEsts3.filter(function(e){
      return (c.id && e.clientId) ? e.clientId === c.id : e.clientName === c.clientName;
    });
    myEsts3.sort(function(a,b){ return (b.savedAt||b.date||'') > (a.savedAt||a.date||'') ? 1 : -1; });
    var latestEst3 = myEsts3[0];
    var savedCurtainVendors = (latestEst3 && latestEst3.curtainVendors) || [];
    var savedBlindVendors = (latestEst3 && latestEst3.blindVendors) || [];
    function getVendorSuggestions(key) {
      return key === 'blind' ? savedBlindVendors : savedCurtainVendors;
    }
    // 자동완성 드롭다운엔 이 고객 전용 거래처 + 설정탭에서 관리하는 전역 거래처 목록을 합침
    // (자동채움 판단은 고객전용 목록만 써야 정확하므로 getVendorSuggestions와 분리)
    // 2026-08-01: 거래처에 카테고리(원단/제작/블라인드/자재/실측시공)가 생겨서,
    // 이 발주항목(key)과 카테고리가 일치하거나 미분류인 거래처만 자동완성에 노출
    function getVendorDropdownOptions(key) {
      var own = getVendorSuggestions(key);
      var globalList = (typeof getVendorList === 'function') ? getVendorList() : [];
      var globalNames = globalList
        .filter(function(v) { return !Array.isArray(v.categories) || v.categories.length === 0 || v.categories.indexOf(key) >= 0; })
        .map(function(v) { return v.name; });
      var merged = own.concat(globalNames);
      return merged.filter(function(v, i){ return merged.indexOf(v) === i; });
    }

    var orderCard = div('background:#fff;margin-bottom:10px;padding:var(--sp-4);border-radius:16px', [
      span('font-size:12px;font-weight:500;color:var(--sub);letter-spacing:1.2px;display:block;margin-bottom:10px', '발주 현황')
    ]);
    // 2026-12-08(N-261 3단계): 발주서에서 손으로 고친 칸이 있으면 발주 기록에서도 보이게(견적서와 다르게 나간 발주를 나중에 찾을 수 있게)
    var docEditNote = dahOrderDocEditNote(orderStatus);
    if (docEditNote) {
      var noteEl = span('font-size:12px;color:#8a5a00;background:#FFF4D6;border-radius:6px;padding:6px 8px;display:block;margin-bottom:8px', '');
      dahSetToastContent(noteEl, docEditNote); orderCard.appendChild(noteEl);
    }
    orderItems.forEach(function(item) {
      var curVal = orderStatus[item.key];
      var isDone = isOrderItemDoneFor(c, orderStatus, item.key);
      var vendorInfo = (curVal && typeof curVal === 'object') ? curVal : null;
      var vendorSuggestions = getVendorSuggestions(item.key);
      // 도착예정일 기본값: 자재(원단/제작/블라인드/자재)와 시공발주 전부 "시공일"이 기준.
      // (실측 관련 발주 항목이 생기면 c.measureDate로 매핑 추가 가능하도록 확장해둠)
      var defaultDueDate = c.installDate || '';

      var rowWrap = div('padding:7px 0;border-bottom:1px solid #D9D6D3', []);
      var row = div('display:flex;align-items:center;justify-content:space-between', []);
      var label = span('font-size:14px;color:var(--dark)', item.label);
      var checkbox = el('input', { type: 'checkbox' });
      checkbox.checked = isDone;
      checkbox.style.cssText = 'width:20px;height:20px;cursor:pointer';
      // 업체명·발주일·도착예정일 간단 입력 (2026-07-21 신규) — 체크하면 나타남, 이미 값 있으면 미리 채워짐
      var detailWrap = div('flex-direction:column;gap:6px;margin-top:6px', []);
      detailWrap.style.display = isDone ? 'flex' : 'none';
      var vendorListId = 'order-vendor-list-' + item.key;
      var vendorInput = el('input', { type: 'text', placeholder: '업체명 (선택)', list: vendorListId });
      vendorInput.style.cssText = 'width:100%;height:32px;padding:0 8px;border:1px solid var(--border);border-radius:8px;font-size:12px;font-family:inherit;box-sizing:border-box';
      var vendorDatalist = el('datalist', { id: vendorListId });
      getVendorDropdownOptions(item.key).forEach(function(v) {
        var opt = document.createElement('option');
        opt.value = v;
        vendorDatalist.appendChild(opt);
      });
      var dateRow = div('display:flex;gap:6px', []);
      var orderDateWrap = div('flex:1', [ el('div', {style:'font-size:12px;color:var(--sub);margin-bottom:2px', text:'발주일'}) ]);
      var orderDateInput = el('input', { type: 'date' });
      orderDateInput.style.cssText = 'width:100%;height:32px;padding:0 8px;border:1px solid var(--border);border-radius:8px;font-size:12px;font-family:inherit;box-sizing:border-box';
      var dueDateWrap = div('flex:1', [ el('div', {style:'font-size:12px;color:var(--sub);margin-bottom:2px', text:'도착예정일'}) ]);
      var dueDateInput = el('input', { type: 'date' });
      dueDateInput.style.cssText = 'width:100%;height:32px;padding:0 8px;border:1px solid var(--border);border-radius:8px;font-size:12px;font-family:inherit;box-sizing:border-box';
      if (vendorInfo) {
        vendorInput.value = vendorInfo.vendor || '';
        orderDateInput.value = vendorInfo.orderDate || '';
        dueDateInput.value = vendorInfo.dueDate || defaultDueDate;
      } else {
        // 견적서에 입력했던 거래처가 1곳뿐이면 자동으로 채워줌 (여러 곳이면 자동완성목록에서 고르게)
        if (vendorSuggestions.length === 1) vendorInput.value = vendorSuggestions[0];
        dueDateInput.value = defaultDueDate;
      }
      // 2026-08-08: date input은 ::placeholder가 안 먹혀서 빈 상태일 때 다른
      // 플레이스홀더(#C8C2BA)와 다르게 진하게 보이던 문제 - 값 유무로 직접 판단
      [orderDateInput, dueDateInput].forEach(function(dInput) {
        function syncEmpty() { dInput.style.color = dInput.value ? '' : '#C8C2BA'; }
        syncEmpty();
        dInput.addEventListener('input', syncEmpty);
        dInput.addEventListener('change', syncEmpty);
      });

      function saveOrderState() {
        var arr = loadCustomers();
        var target = findCurrentDetailCustomer(arr);
        if (!target) return;
        if (!target.orderStatus) target.orderStatus = {};
        target.orderStatus[item.key] = checkbox.checked
          ? { done: true, vendor: vendorInput.value.trim(), orderDate: orderDateInput.value, dueDate: dueDateInput.value }
          : false;
        saveCustomers(arr);
        // 2026-10-08: 발주 현황만 서버로 보냄(고객 전체를 보내면 낡은 계약금 등이 서버를 덮어쓰거나 동시저장충돌로 실패 - 오늘 시험마 사례와 같은 뿌리)
        if (typeof saveOrderItemGuarded === 'function') saveOrderItemGuarded(target, item.key, target.orderStatus[item.key], function(err) { if (err) console.warn('발주현황 DB 동기화 실패:', err.text); });
        else if (typeof saveCustomerFieldsToDb === 'function') saveCustomerFieldsToDb(target, { order_status: target.orderStatus || {} }, function(err) { if (err) console.warn('발주현황 DB 동기화 실패:', err.text); });
        if (typeof logEvent === 'function') logEvent('order_check', { item: item.key, checked: checkbox.checked });
      }

      checkbox.addEventListener('click', function(e) {
        // 2026-09-11(선혜님 - "전문업체 기준으로 업무효율성 평가해봐" 요청에
        // 2순위로 나온 개선사항: "완료 표시를 하나로 통일"): 발주서를 실제로
        // 만들지 않고 체크만 하는 걸 막으려고 직접 클릭을 완전히 막아뒀었음.
        // 2026-09-14(선혜님 지적 - "발주서 부분이 허접해서 이 시스템으로
        // 다 만들지 못해 발주를 따로 해도 발주필요로 뜬다"로 재조정):
        // 발주서 문서 기능이 아직 모든 케이스를 못 만들어서, 이 앱 밖에서
        // (전화/카톡 등으로) 직접 발주하는 경우엔 완료 표시할 방법이
        // 아예 없어져 있었음 - 완전히 막는 대신, "정말 발주했는지 + 어디로
        // 했는지"를 직접 입력받아서 수동으로도 완료 처리할 수 있게 다시 열되,
        // 예전처럼 아무 근거 없이 그냥 체크만 되는 건 막음(거래처 입력 필수).
        e.preventDefault();
        // 참고: <input type="checkbox">는 클릭 시 핸들러가 실행되기 "전에"
        // 이미 .checked가 뒤집혀 있는 상태로 들어옴(브라우저 기본 동작) -
        // 그래서 지금 checkbox.checked 값 자체가 "이번 클릭으로 만들려는
        // 새 상태"임. true면 "켜려는 중"(미완료→완료), false면
        // "끄려는 중"(완료→미완료)으로 판단해야 함.
        if (checkbox.checked) {
          var vendorName = prompt(item.label + ' — 실제로 발주하신 거래처명을 입력해주세요(이 앱의 발주서를 안 쓰고 직접 처리하신 경우):', vendorInput.value || '');
          if (vendorName === null) { checkbox.checked = false; return; } // 취소
          if (!vendorName.trim()) { checkbox.checked = false; showToast('거래처명을 입력해야 완료 처리돼요'); return; }
          vendorInput.value = vendorName.trim();
          detailWrap.style.display = 'flex';
          saveOrderState();
          showToast(item.label + ' 완료 처리했어요 (거래처: ' + vendorName.trim() + ')');
        } else {
          if (!confirm(item.label + ' 완료 표시를 취소할까요?')) { checkbox.checked = true; return; }
          saveOrderState();
          showToast(item.label + ' 완료 표시를 취소했어요');
        }
      });
      vendorInput.addEventListener('change', saveOrderState);
      orderDateInput.addEventListener('change', saveOrderState);
      dueDateInput.addEventListener('change', saveOrderState);

      orderDateWrap.appendChild(orderDateInput);
      dueDateWrap.appendChild(dueDateInput);
      dateRow.appendChild(orderDateWrap);
      dateRow.appendChild(dueDateWrap);
      detailWrap.appendChild(vendorInput);
      detailWrap.appendChild(vendorDatalist);
      detailWrap.appendChild(dateRow);
      // 2026-09-11(선혜님 지시 - "발주 하는 이 부분이 정말 신경이 많이
      // 쓰이는데 이 방법이 최선인지는 모르겠어" + 이 체크리스트 캡처
      // 보여주시며 하나씩 누르면 상세 발주서가 나오는 게 낫지 않냐는
      // 방향 확인): 지금까지 이 체크리스트는 체크박스+수동 입력만 있고
      // 실제 견적 데이터로 만든 발주서 문서와 완전히 분리돼 있었음 -
      // 각 항목을 누르면 그 카테고리만 담긴 실제 발주서(원단이면 원단만,
      // 제작이면 제작만)가 새 창으로 바로 뜨도록 연결. "시공 발주"는
      // 발주서가 아니라 기존 시공의뢰서(printRequest) 흐름으로 연결.
      // label만 있던 왼쪽을 label+상세보기 묶음으로 바꿔서, row 전체의
      // justify-content:space-between(왼쪽/오른쪽 2묶음 기준)이 그대로 유지되게 함.
      var leftGroup = div('display:flex;align-items:center;gap:4px', [label]);
      if (latestEst3 && latestEst3.dbId) {
        var detailBtn = document.createElement('button');
        detailBtn.type = 'button';
        detailBtn.textContent = '상세보기 →';
        detailBtn.style.cssText = 'font-size:12px;color:var(--sub);background:none;border:none;padding:4px 8px;cursor:pointer;font-family:inherit;flex-shrink:0';
        detailBtn.onclick = function(){
          if (item.key === 'install') {
            if (typeof showRequestFromEstimate === 'function') showRequestFromEstimate('install', latestEst3);
          } else if (typeof showVendorOrderFromEstimate === 'function') {
            showVendorOrderFromEstimate(latestEst3, item.key);
          }
        };
        leftGroup.appendChild(detailBtn);
      }
      row.appendChild(leftGroup);
      row.appendChild(checkbox);
      rowWrap.appendChild(row);
      rowWrap.appendChild(detailWrap);
      orderCard.appendChild(rowWrap);
    });
    if (orderItems.length === 0) {
      orderCard.appendChild(span('font-size:12px;color:var(--sub)', '저장된 견적서가 없어 발주 항목을 표시할 수 없습니다'));
    }
    if (orderBody) orderBody.appendChild(orderCard);
  } else if (orderBody) {
    orderBody.innerHTML = '';
    var msg = el('div', {style:'padding:24px 16px;text-align:center;color:var(--sub);font-size:12px'});
    msg.textContent = '실측 후 사이즈가 확정되면(확정견적 단계부터) 발주현황이 표시됩니다.';
    orderBody.appendChild(msg);
  }

}


// ─────────────────────────────────────────────────────────────────────────────
// 2026-12-23 N-426(선혜님: '실측·시공은 저장이 따로 안 돼서 관리가 안 됐다', '예'): 실측·시공이 실제로 끝났는지 기록한다.
// 저장 위치: customers.order_status.fieldDone = { measure:{at,by}, install:{at,by} } (DB 칸 추가 없음, 운영 DB 되돌림 예행으로 단계·다른 기록 불변 확인).
// 시공 완료를 기록하면 단계도 '시공완료'로 옮긴다(돈 데이터는 건드리지 않음). 홈 알림은 이 기록이 없을 때만 '시공일 지남'을 띄운다.
function getFieldDone(c, kind) {
  var os = c && c.orderStatus; var f = os && os.fieldDone; var v = f && f[kind];
  if (!(v && v.at)) return null;
  // 2026-12-27 N-428(독립 검수 [2]): 기록할 때의 예정일(d)과 지금 예정일이 다르면(날짜 변경·재구매) 옛 기록으로 보고 무시한다
  var cur = kind === 'install' ? c.installDate : c.measureDate;
  if (v.d && cur && String(v.d) !== String(cur)) return null;
  return v;
}
function dahFieldDoneCanAct(c) {
  if (!c || !c.id) return false;
  if (typeof currentUser === 'undefined' || !currentUser) return false;
  if (currentUser.role === 'staff' && (c.staffName || '마스터') !== currentUser.name) return false;
  return true;
}
// 이 고객에게 '완료' 단추를 보여 줄지: 계약한 고객 + 그 날짜가 정해져 있음 + 시공완료 단계 전 + 아직 기록 없음
function dahFieldDoneShowBtn(c, kind) {
  if (!dahFieldDoneCanAct(c) || getFieldDone(c, kind)) return false;
  if (typeof isContractedCustomer === 'function' && !isContractedCustomer(c)) return false;
  if (c.stage === '시공완료') return false;
  return !!(kind === 'install' ? c.installDate : c.measureDate);
}
// undo=true면 기록 취소(단계는 그대로). fromHome=true면 홈을 다시 그린다.
function dahFieldDoneAction(id, kind, undo, fromHome) {
  var arr = loadCustomers();
  var t = arr.find(function(c) { return String(c.id) === String(id); });
  if (!t) { showToast('고객을 찾지 못했어요. 새로고침 후 다시 시도해 주세요'); return; }
  if (!dahFieldDoneCanAct(t)) { showToast('본인 담당 고객만 바꿀 수 있어요'); return; }
  var label = kind === 'install' ? '시공' : '실측';
  var moveStage = (!undo && kind === 'install' && t.stage === '시공준비중');
  var msg = undo ? (label + ' 완료 기록을 취소할까요? (단계는 그대로예요)')
    : (t.clientName + ' — ' + label + ' 완료로 기록' + (moveStage ? '하고 단계도 "시공완료"로 옮길까요?' : '할까요?'));
  if (!confirm(msg)) return;
  var rec = undo ? null : { at: todayStr(), by: (currentUser && currentUser.name) || '', d: String((kind === 'install' ? t.installDate : t.measureDate) || '') };
  var stageBefore = t.stage; var osBefore = t.orderStatus; // 2026-12-27 N-428 [1][5]: 화면에서 본 단계·이전 기록을 기억해 둔다
  var os = Object.assign({}, t.orderStatus || {}); var fd = Object.assign({}, os.fieldDone || {});
  if (rec) fd[kind] = rec; else delete fd[kind];
  os.fieldDone = fd; t.orderStatus = os;
  saveCustomers(arr);
  var refresh = function() {
    try { if (typeof renderHome === 'function') renderHome(true); } catch (e) {}
    try { if (!fromHome && typeof openDetail === 'function') openDetail(t.clientName, t.id); } catch (e2) {}
  };
  saveOrderItemGuarded(t, 'fieldDone', fd, function(err) {
    if (err && err.zeroRows) { // 권한·충돌로 0건 반영: 재시도 큐가 없으므로 화면 기록을 되돌린다(서버와 어긋난 채 남지 않게)
      t.orderStatus = osBefore; saveCustomers(arr);
      showToast('⚠️ ' + label + ' 완료가 서버에 저장되지 않았어요(권한 또는 다른 곳에서 먼저 바뀜). 새로고침 후 다시 눌러 주세요'); refresh(); return;
    }
    if (err) { showToast('⚠️ ' + label + ' 완료 기록: 로컬엔 저장됨(서버 재시도 대기)'); refresh(); return; }
    if (moveStage && t.stage !== stageBefore) { // 그 사이 서버 단계가 바뀜: 완료 기록만 남기고 단계는 건드리지 않는다
      showToast('✅ ' + label + ' 완료는 기록했어요. 단, 그 사이 단계가 "' + t.stage + '"(으)로 바뀌어 있어 단계는 그대로 두었어요'); refresh(); return;
    }
    if (!moveStage) { showToast(undo ? ('↩️ ' + label + ' 완료 기록을 취소했어요') : ('✅ ' + label + ' 완료로 기록됐어요')); refresh(); return; }
    var from = stageBefore; t.stage = '시공완료'; saveCustomers(arr);
    patchStageGuarded(t, from, { stage: '시공완료' }, function(err2) {
      if (err2 && err2.stageConflict) { /* patchStageGuarded가 이미 안내함 */ }
      else if (err2) { showToast('⚠️ 시공 완료는 기록됐지만 단계 이동은 서버에 저장되지 않았어요'); }
      else showToast('✅ 시공 완료로 기록하고 단계를 "시공완료"로 옮겼어요');
      refresh();
    });
  });
}
// 고객 상세의 실측/시공 칸 안에 '✓ 완료' 단추 또는 '✅ 완료 날짜' 표시(누르면 취소)를 붙인다
function dahAppendFieldDoneUI(box, c, kind) {
  var rec = getFieldDone(c, kind);
  if (!rec && !dahFieldDoneShowBtn(c, kind)) return;
  var b = document.createElement('button'); b.type = 'button';
  b.setAttribute('data-fd-act', rec ? 'undo' : 'do'); b.setAttribute('data-fd-kind', kind); b.setAttribute('data-fd-id', String(c.id));
  dahSetToastContent(b, rec ? ('✅ 완료 ' + String(rec.at).slice(5)) : '✓ 완료');
  b.style.cssText = 'margin-top:6px;padding:4px 10px;min-height:26px;border-radius:8px;font-size:12px;font-weight:500;font-family:inherit;cursor:pointer;border:1px solid ' + (rec ? '#2E2A26;background:#F4F3F1;color:#2E2A26' : 'var(--terra);background:#fff;color:var(--terra)');
  box.appendChild(b);
}
if (typeof document !== 'undefined') document.addEventListener('click', function(e) {
  var _et = /** @type {any} */ (e.target); var b = _et && _et.closest ? _et.closest('[data-fd-act]') : null;
  if (!b) return;
  e.stopPropagation();
  dahFieldDoneAction(b.getAttribute('data-fd-id'), b.getAttribute('data-fd-kind'), b.getAttribute('data-fd-act') === 'undo', b.getAttribute('data-fd-home') === '1');
}, true);
