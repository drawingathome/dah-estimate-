/* ══════════════════════════════════════════════════
   DAH 대시보드 — 고객 DB 쓰기 (저장/선점/보관/삭제/복구/리드보류)
   2026-09-24(선혜님 - "나눌수 있는건 다 나눠보자" - 큰 파일 쪼개기 4차): claimCustomer,
   saveCustomerToDb, patchCustomerFieldsToDb, saveCustomerFieldsToDb, archiveEstimate, permanentlyDeleteCustomerFromDb, restoreCustomerFromDb,
   parkLead, unparkLead 등 "쓰기" 함수들만 분리함. 코드 내용은 한 줄도 안 바꾸고 위치만 옮김.
   ══════════════════════════════════════════════════ */


// 2026-09-15("전문업체면 어떻게 하는게 나을까"로 결정): "고객을 담당으로
// 가져가기"가 두 곳(홈화면 미배정 선착순, 고객상세 담당변경)에 각자
// 다른 안전장치로 따로 구현돼 있던 걸 발견 - 서버에 "지금 담당자가
// 내가 예상한 사람과 같을 때만 저장"하는 조건부 PATCH(선착순 로직의
// 핵심 안전장치)를 범용화해서 하나로 합침. expectedCurrentStaff에
// '미배정'을 넘기면 기존 "선착순 배정"과 동일하게 동작하고, 실제
// 담당자 이름을 넘기면 "지금 이 사람이 담당인 게 맞을 때만 나에게로
// 변경"이 되어 고객상세의 "본인 지정" 용도로도 그대로 쓸 수 있음.
function claimCustomer(customerId, expectedCurrentStaff, newStaffName, callback) {
  sbXHR('PATCH', 'customers?id=eq.' + encodeURIComponent(customerId) + '&staff_name=eq.' + encodeURIComponent(expectedCurrentStaff || '미배정'),
    { staff_name: newStaffName },
    function (err, rows) {
      if (err) { callback(err); return; }
      var all = loadCustomers();
      var target = all.find(function (c) { return String(c.id) === String(customerId); });
      if (target) { target.staffName = newStaffName; saveCustomers(all); }
      if (typeof logEvent === 'function') logEvent('claim_customer', { customerId: customerId, from: expectedCurrentStaff, to: newStaffName });
      callback(null, target);
    });
}

function saveCustomerToDb(customer, callback) {
  // 2026-08-31(선혜님 지적 — "본인이 쓴것도 인지하는거야??"로 발견): 방금
  // 만든 동시편집 충돌감지(updated_at 잠금)가, 같은 사람이 같은 고객을
  // 빠르게 연달아 두 번 저장(예: 단계변경 changeStage처럼 중복클릭
  // 방지가 없는 저장 버튼들)하면 오히려 자기 자신과 충돌한 것으로
  // 오판할 위험이 있었음 - 1차 저장이 서버 응답을 받아 최신 updated_at을
  // 반영하기 전에 2차 저장이 이미 낡은 잠금값으로 시작하면, 2차 저장이
  // "누군가 먼저 저장했다"고 잘못 판단함. 6곳(메모/결제링크/날짜/단계변경
  // 등) 저장버튼 하나하나에 중복클릭 방지를 붙이는 대신, 이 함수 한 곳
  // 에서 같은 고객(id)에 대한 저장을 직렬화(진행중이면 대기했다가 최신
  // updated_at으로 이어서 실행)해서 근본적으로 막음.
  if (customer && customer.id) {
    if (!window._custSaveInFlight) window._custSaveInFlight = {};
    if (window._custSaveInFlight[customer.id]) {
      // 이미 이 고객에 대한 저장이 진행 중 - 그 저장이 끝난 뒤(최신
      // updated_at 반영된 뒤) 이어서 실행되도록 대기열에 추가.
      if (!window._custSaveQueue) window._custSaveQueue = {};
      window._custSaveQueue[customer.id] = { customer: customer, callback: callback };
      return;
    }
    window._custSaveInFlight[customer.id] = true;
  }
  var _origCallback = callback;
  callback = function(err, data) {
    if (customer && customer.id) {
      window._custSaveInFlight[customer.id] = false;
      var queued = window._custSaveQueue && window._custSaveQueue[customer.id];
      if (queued) {
        window._custSaveQueue[customer.id] = null;
        // 대기하던 요청은 이제 최신 customer.updatedAt(방금 갱신됨)을
        // 가진 객체로 이어서 실행 - queued.customer가 같은 참조라면
        // 이미 최신값을 갖고 있고, 다른 참조라도 갱신된 값을 넘겨줌.
        queued.customer.updatedAt = customer.updatedAt;
        saveCustomerToDb(queued.customer, queued.callback);
      }
    }
    if (_origCallback) _origCallback(err, data);
  };
  // 2026-08-28(선혜님 지적 — "이 문구는 왜 또 뜨지??", 시험로을 방금 등록한
  // 직후 본인 화면에서 "다른 곳에서 방금 업데이트됐어요" 배너가 뜬 사례):
  // Realtime 구독은 "누가" 바꿨는지 구분 안 하고 이 브라우저 자신의 저장도
  // 그대로 되돌아와서 알려줌 - 그래서 본인이 방금 한 행동인데도 "다른 곳에서"
  // 바꾼 것처럼 잘못 알림. 이 탭에서 방금 저장 중인 고객 id+시각을 표시해두고,
  // 실시간 이벤트 쪽(dash-realtime.js)에서 "방금 나 자신이 한 것"이면
  // 배너를 건너뛰도록 함.
  if (customer && customer.id) {
    window._lastSelfCustomerWriteId = customer.id;
    window._lastSelfCustomerWriteTime = Date.now();
  }
  // 2026-10-11(선혜님 - "시간차가 나도 자꾸 충돌한다"): 같은 브라우저의 견적서 앱이 이 고객을 먼저 갱신했으면(공용 장부 dah_self_lock_ledger),
  // 낡은 잠금값 대신 그 최신 값을 이어받음(견적 금액·성과매출도 낡은 값으로 되돌려 덮어쓰지 않음). 장부는 열려 있는 화면의 메모리 캐시와 무관하게
  // localStorage에서 직접 읽음. 다른 기기가 끼어들었으면 장부와 안 맞아 이어받지 않고, 서버 잠금이 진짜 충돌로 막아줌.
  try { if (typeof adoptSelfLock === 'function') adoptSelfLock(customer); } catch (eCacheAdopt) { /* 실패해도 기존 동작 그대로 */ }
  var row = customerToDbRow(customer);
  syncCustomerToSheet(customer);
  var key = customer.id || customer.clientName;
  var method = customer.id ? 'PATCH' : 'POST';
  var path = customer.id ? ('customers?id=eq.' + customer.id) : 'customers';
  // 2026-08-31(선혜님 지시 - "만들어줘", 견적서엔 이미 있는 "동시편집
  // 충돌감지"가 고객 레코드엔 없다는 걸 발견해 추가): 수정(PATCH)일 때,
  // 이 화면을 열었던 시점의 updated_at을 잠금조건으로 함께 보내서,
  // 그 사이 다른 사람이 먼저 저장했으면(=updated_at이 달라졌으면)
  // 이번 PATCH가 0건 매칭되어 조용히 실패함 - sbXHR이 이미 감지하는
  // err.zeroRows로 구분해서 사용자에게 명확히 알림.
  var lockUpdatedAt = (method === 'PATCH' && customer.updatedAt) ? customer.updatedAt : null;
  if (lockUpdatedAt) path += '&updated_at=eq.' + encodeURIComponent(lockUpdatedAt);
  sbXHR(method, path, row, function(err, data) {
    if (err) {
      if (err.zeroRows) {
        // 견적서 저장실패 백업(est-save.js)과 정확히 같은 안전망 - 재시도는
        // 위험하니 안 하되, 그 내용은 로컬(기한없이)+서버(다른 기기에서도
        // 확인 가능) 이중으로 백업해서 절대 사라지지 않게 함.
        showToast(lockUpdatedAt
          ? '⚠️ 이 고객 정보가 방금 다른 곳에서 먼저 저장됐어요 — 새로고침해서 최신 내용을 확인해주세요 (내 변경사항은 안전하게 백업됐어요)'
          : '⚠️ 저장이 서버에 반영되지 않았어요 (권한 문제일 수 있어요) — 마스터님께 알려주세요. 내 변경사항은 안전하게 백업됐어요');
        try {
          var failedCustSaves = JSON.parse(localStorage.getItem('dah_failed_customer_saves')||'[]');
          failedCustSaves.push({
            savedAt: new Date().toISOString(),
            reason: lockUpdatedAt ? '동시저장충돌' : '권한문제(담당자불일치 추정)',
            customerId: customer.id,
            lockUpdatedAt: lockUpdatedAt || '', // 2026-12-09 N-275 2단계: 서버 버전 표시도 함께 보관
            payload: row
          });
          if (failedCustSaves.length > 50) failedCustSaves = failedCustSaves.slice(-50);
          localStorage.setItem('dah_failed_customer_saves', JSON.stringify(failedCustSaves));
        } catch(eBackup) { /* 백업 실패해도 저장 흐름엔 영향 안 줌 */ }
        if (typeof reportClientError === 'function') {
          reportClientError('고객정보 저장 실패(권한문제 또는 동시저장충돌) - 내용 백업됨', null,
            { customerPayload: row, reason: lockUpdatedAt ? '동시저장충돌' : '권한문제' });
        }
        // 2026-09-05(선혜님 지시 - "쌍둥이함수"로 발견, 실제 client_error_logs
        // 데이터에서 "김 은"/"시험자" 고객정보가 짧은 간격으로 반복 저장
        // 실패한 패턴 확인): est-save.js에 방금 고친 것과 정확히 같은
        // 쌍둥이 버그 - 동시저장충돌 감지 후 락값(customer.updatedAt)을
        // 갱신하는 코드가 없어서, 재시도해도 계속 예전(불일치) 락값 그대로
        // 재시도해 매번 같은 이유로 반복 실패하고 있었음. 최신 updated_at을
        // 자동으로 다시 조회해서, 로컬스토리지의 해당 고객 레코드에 반영 -
        // 다음 저장 시도(loadCustomers()로 다시 불러온 데이터 기준)가
        // 최신 락값을 쓰게 되어 무의미한 반복 실패를 막음.
        // 2026-09-05(선혜님 지적 - "전문업체라면 이 경우 어떻게 처리할까"):
        // est-save.js와 이 파일에 각각 복사돼 있던 로직을
        // shared-optimistic-lock.js 공용 함수로 뽑아냄.
        if (lockUpdatedAt && customer && customer.id && typeof fetchLatestUpdatedAt === 'function') {
          fetchLatestUpdatedAt('customers', customer.id, function(freshUpdatedAt) {
            if (freshUpdatedAt && typeof loadCustomers === 'function' && typeof saveCustomers === 'function') {
              var arr = loadCustomers();
              var target = arr.find(function(c){ return c.id === customer.id; });
              if (target) {
                target.updatedAt = freshUpdatedAt;
                saveCustomers(arr);
              }
            }
          });
        }
        if (callback) callback(err, data);
        return;
      }
      console.error((customer.id?'수정':'추가') + ' 오류:', err.text);
      // 2026-11-06(N-128): 새 고객 등록(POST)이 '같은 번호+같은 이름의 진행 중 고객이 이미 있음'(409/23505)으로 거절되면
      // 같은 요청을 다시 보내도 영원히 거절되므로 재시도 대기열에 넣지 않음 — 안내만 하고 끝냄(무한 재시도·'저장 대기' 배너 방지).
      // 2026-11-07(N-142 ⑤): 새 고객(POST)뿐 아니라 수정(PATCH)도 같은 번호·이름의 진행 중 고객과 겹치면 DB가 거절한다.
      // 거절을 재시도 대기열에 넣으면 영원히 재시도되므로, 안내만 하고 끝낸다.
      if (err && (err.status === 409 || /23505|duplicate key/i.test(String(err.text || '')))) {
        if (typeof showToast === 'function') showToast(customer.id
          ? '⚠️ 같은 번호·이름의 진행 중 고객이 이미 있어서 저장되지 않았어요 — 이름이나 번호를 확인하거나 고객 목록에서 같은 고객을 찾아주세요'
          : '⚠️ 같은 번호·이름의 진행 중 고객이 이미 있어요 — 고객 목록에서 확인해주세요');
        if (callback) callback(err, data);
        return;
      }
      // 2026-11-07(N-142 ⑤): 서버가 확정 거절한 저장(마감월 가드 42501, 입력 규칙 23514 등)은 몇 번을 다시 보내도 같은 이유로 거절된다.
      // 영구 재시도 + 빨간 '저장 대기' 배너 대신, 서버가 준 이유를 그대로 보여주고 내용은 백업에 남긴다.
      if (typeof isPermanentRejection === 'function' && isPermanentRejection(err)) {
        try {
          var fails = JSON.parse(localStorage.getItem('dah_failed_customer_saves') || '[]');
          fails.push({ savedAt: new Date().toISOString(), reason: '서버 확정 거절(' + err.status + ')', customerId: customer.id || null, lockUpdatedAt: lockUpdatedAt || '', payload: row }); // 2026-12-09 N-275 2단계 버전 표시 보관 / 새 고객(POST)은 id가 없으므로 null — 복구 화면이 POST로 다시 보냄 (N-145 M1)
          if (fails.length > 50) fails = fails.slice(-50);
          localStorage.setItem('dah_failed_customer_saves', JSON.stringify(fails));
        } catch (eB) { /* 백업 실패해도 저장 흐름엔 영향 없음 */ }
        if (typeof showToast === 'function' && typeof describeServerRejection === 'function') showToast(describeServerRejection(err));
        err.rejected = true; // 호출한 화면이 '재시도 대기' 같은 거짓 안내를 덧씌우지 않게 표시 (N-145 M2)
        if (callback) callback(err, data);
        return;
      }
      // 2026-08-05: 실패를 콘솔에만 남기고 조용히 무시하던 것 수정 —
      // 대기 큐에 기록해서 화면에 경고 배너가 뜨고, 네트워크 복구시 자동 재시도됨
      if (typeof addToPendingSyncQueue === 'function') addToPendingSyncQueue(key, method, path, row);
    } else if (typeof removeFromPendingSyncQueue === 'function') {
      removeFromPendingSyncQueue(key);
    }
    // 저장 성공시, 다음 저장을 위해 최신 updated_at을 반영해둠 - 이걸
    // 안 하면 이 화면을 안 벗어나고 연속으로 두 번 저장할 때, 두 번째
    // 저장이 (이미 낡은) 첫 저장 이전 잠금값을 써서 스스로와 충돌하는
    // 오탐이 날 수 있음.
    if (!err && data && data[0] && data[0].updated_at) {
      customer.updatedAt = data[0].updated_at;
    }
    // 2026-11-07(N-142 ②): 서버(DB 자동 이동 규칙)가 이 저장 중에 단계를 옮겼으면(예: 상담→가견적) 화면의 고객 정보도 그 단계로 맞춘다.
    // 안 맞추면 다음 저장이 옛 단계를 서버로 다시 보내 자동 이동을 되돌려 버린다.
    if (!err && data && data[0] && data[0].stage && customer && customer.stage !== data[0].stage) {
      customer.stage = data[0].stage;
      try {
        if (customer.id && typeof loadCustomers === 'function' && typeof saveCustomers === 'function') {
          var _arrS = loadCustomers();
          for (var _si = 0; _si < _arrS.length; _si++) {
            if (_arrS[_si] && _arrS[_si].id === customer.id) { _arrS[_si].stage = data[0].stage; break; }
          }
          saveCustomers(_arrS);
        }
      } catch (eStage) { /* 캐시 갱신 실패해도 저장 흐름엔 영향 없음 */ }
    }
    // 신규 생성(POST)이면 저장 전엔 id를 몰라서 위에서 못 찍었음 - 서버가
    // 응답으로 준 진짜 id로 지금 찍어야 방금 만든 신규 고객도 배너에서 제외됨.
    if (!err && !customer.id && data && data[0] && data[0].id) {
      window._lastSelfCustomerWriteId = data[0].id;
      window._lastSelfCustomerWriteTime = Date.now();
    }
    if (callback) callback(err, data);
  });
}

// 2026-10-08(선혜님 - "완납되었는데 상담으로 뜬다", 시험마 사례 / client_error_logs 서버 기록으로 확정):
// 계약금 저장 1초 뒤 단계 변경이 "동시저장충돌"로 실패. 9/6·9/8에 같은 이유로 고쳤지만 "락값을 맞추는" 증상 수정이었음.
// 진짜 문제는 단계만 바꾸는데 saveCustomerToDb가 이 기기에 있던 고객 전체(낡은 계약금 0원 포함)를 통째로 PATCH한다는 점 -
// 락이 맞아떨어지면 방금 저장된 계약금이 0원으로 되돌아가고, 락이 안 맞으면 단계 변경이 실패함(둘 다 사고).
// 그래서 "바꾸려는 필드만" 보내는 저장을 따로 둠: 다른 필드를 건드릴 수 없으니 낡은 값으로 덮어쓰는 일이 구조적으로 불가능하고, 락도 필요 없음.
// 성공하면 서버가 돌려준 최신 행을 로컬에 그대로 반영(낡은 값이 로컬에 남아 다음 저장에서 되살아나지 않게).
// opts(선택, 2026-10-15): { query: 'PATCH 조건 추가분(예: &memo=eq.값)', onZeroRows: function(err) — 0건 반영 때 기본 경고 대신 이 함수가 처리 }
function patchCustomerFieldsToDb(customer, fields, callback, opts) {
  if (!customer || !customer.id) { if (callback) callback({ noId: true }); return; }
  window._lastSelfCustomerWriteId = customer.id;
  window._lastSelfCustomerWriteTime = Date.now();
  var path = 'customers?id=eq.' + customer.id + ((opts && opts.query) || '');
  // 2026-10-08: 큐 이름표를 "바꾼 필드 조합"별로 나눔 - 모두 같은 이름표(id:fields)면 오프라인에서 메모 저장이 실패한 뒤 결제 링크
  // 저장도 실패할 때 먼저 실패한 메모가 큐에서 덮여 사라짐(같은 필드를 다시 저장하면 최신 값으로 대체되는 것은 의도).
  var queueKey = customer.id + ':fields:' + Object.keys(fields || {}).sort().join(',');
  sbXHR('PATCH', path, fields, function(err, data) {
    if (err) {
      if (err.zeroRows && opts && opts.onZeroRows) { opts.onZeroRows(err); return; }
      if (err.zeroRows) {
        if (typeof showToast === 'function') showToast('⚠️ 서버에 반영되지 않았어요 (권한 문제일 수 있어요) — 마스터님께 알려주세요');
        if (typeof reportClientError === 'function') reportClientError('고객 필드 저장 실패(0건 반영)', null, { customerId: customer.id, fields: fields });
      } else {
        console.error('고객 필드 저장 오류:', err.text);
        if (typeof addToPendingSyncQueue === 'function') addToPendingSyncQueue(queueKey, 'PATCH', path, fields);
        // 예전 saveCustomerToDb도 서버 결과와 무관하게 시트 동기화를 했음(시트는 DB의 사본일 뿐이라 로컬 값 기준으로도 보냄)
        try { syncCustomerToSheet(customer); } catch (eSheet) { /* 시트 동기화 실패는 저장에 영향 없음 */ }
      }
      if (callback) callback(err, data);
      return;
    }
    if (typeof removeFromPendingSyncQueue === 'function') removeFromPendingSyncQueue(queueKey);
    if (data && data[0]) {
      try {
        var fresh = dbRowToCustomer(data[0]);
        var arr = loadCustomers();
        var idx = arr.findIndex(function(x){ return String(x.id) === String(customer.id); });
        if (idx >= 0) { arr[idx] = Object.assign({}, arr[idx], fresh); saveCustomers(arr); }
        Object.assign(customer, fresh);
      } catch (eFresh) { if (data[0].updated_at) customer.updatedAt = data[0].updated_at; }
    }
    // 2026-10-08: 예전 saveCustomerToDb가 저장하면서 같이 하던 구글 시트(고객명단) 동기화 - 부분 저장으로 바꾸면서 빠졌던 것을 복구.
    // 서버가 돌려준 최신 값이 반영된 customer로 보냄.
    try { syncCustomerToSheet(customer); } catch (eSheet) { /* 시트 동기화 실패는 저장에 영향 없음 */ }
    if (callback) callback(null, data);
  });
}

// 2026-10-25 발주 현황 저장 전용 충돌 방지(전수표 T-01). 이 기기의 발주 현황 "전체"를 보내면 낡은 캐시가 다른 기기의 발주 체크를 지운다.
// 그래서 저장 직전에 서버의 발주 현황과 수정 시각을 읽어, 바꾼 항목(itemKey) 하나만 서버 값에 합치고, 읽은 수정 시각과 같을 때만 반영한다.
// 그 사이 누가 먼저 저장했으면(0건) 한 번만 다시 읽어 합쳐 재시도하고, 그래도 안 되면 알린다. 서버를 못 읽으면(오프라인) 예전 방식으로 저장해 재시도 큐를 탄다.
// callback(err, data)
function saveOrderItemGuarded(customer, itemKey, itemValue, callback) {
  if (!customer || !customer.id) { saveCustomerFieldsToDb(customer, { order_status: customer && customer.orderStatus || {} }, callback); return; }
  function attempt(triesLeft) {
    sbXHR('GET', 'customers?id=eq.' + customer.id + '&select=order_status,updated_at', null, function(gErr, rows) {
      if (gErr || !Array.isArray(rows) || !rows[0]) {
        // 서버를 읽지 못함(오프라인 등): 예전 방식(이 기기 값 전체)으로 저장 - 실패하면 재시도 큐
        saveCustomerFieldsToDb(customer, { order_status: customer.orderStatus || {} }, callback);
        return;
      }
      var merged = Object.assign({}, rows[0].order_status || {});
      merged[itemKey] = itemValue;
      var q = rows[0].updated_at ? '&updated_at=eq.' + encodeURIComponent(rows[0].updated_at) : '';
      patchCustomerFieldsToDb(customer, { order_status: merged }, callback, {
        query: q,
        onZeroRows: function(zeroErr) {
          if (triesLeft > 0) { attempt(triesLeft - 1); return; }
          if (typeof showToast === 'function') showToast('⚠️ 발주 체크가 다른 곳에서 동시에 바뀌어 저장되지 않았어요 — 새로고침 후 다시 체크해주세요');
          if (typeof reportClientError === 'function') reportClientError('발주 현황 저장 충돌(재시도 후에도 0건)', null, { customerId: customer.id, itemKey: itemKey });
          if (callback) callback(zeroErr, null);
        }
      });
    });
  }
  attempt(1);
}

// 2026-10-24 단계 저장 전용 충돌 방지(오래된 기기 덮어쓰기 방지). 서버 단계가 "내가 화면에서 본 단계(fromStage)"일 때만 새 단계를 반영한다.
// 그 사이 다른 기기나 DB 자동 규칙이 단계를 바꿨으면(0건 반영) 서버 단계를 읽어 내 화면을 그 값으로 맞추고, 덮어쓰지 않는다.
// callback(err, data): 충돌이면 err.stageConflict=true, err.serverStage=서버 단계.
function patchStageGuarded(customer, fromStage, fields, callback) {
  var guard = fromStage ? '&stage=eq.' + encodeURIComponent(fromStage) : '';
  patchCustomerFieldsToDb(customer, fields, callback, {
    query: guard,
    onZeroRows: function(zeroErr) {
      sbXHR('GET', 'customers?id=eq.' + customer.id + '&select=stage', null, function(gErr, rows) {
        if (gErr || !Array.isArray(rows) || !rows[0] || rows[0].stage === fromStage) {
          // 충돌이 아니라 권한 문제 등: 기존 안내와 같은 방식으로 알림
          if (typeof showToast === 'function') showToast('⚠️ 서버에 반영되지 않았어요 (권한 문제일 수 있어요) — 마스터님께 알려주세요');
          if (callback) callback(zeroErr, null);
          return;
        }
        var srv = rows[0].stage;
        try {
          var arr = loadCustomers();
          var idx = arr.findIndex(function(x){ return String(x.id) === String(customer.id); });
          if (idx >= 0) { arr[idx].stage = srv; saveCustomers(arr); }
          customer.stage = srv;
        } catch (eLocal) { /* 화면 맞춤 실패는 아래 안내로 충분 */ }
        if (typeof logEvent === 'function') logEvent('stage_conflict', { customerId: customer.id, mine: fromStage, wanted: fields && fields.stage, server: srv });
        if (typeof showToast === 'function') showToast('⚠️ 다른 곳에서 이미 "' + srv + '"(으)로 바뀌어 있어서 덮어쓰지 않았어요. 화면을 맞췄으니 다시 확인해 주세요');
        if (callback) callback({ stageConflict: true, serverStage: srv, text: '단계 충돌' }, null);
      });
    }
  });
}

// 2026-10-08: 고객 정보 중 "필드 몇 개만" 바꾸는 저장(메모/결제링크/실측·시공일/발주체크)의 공용 입구.
// 서버 id가 있으면 그 필드만 보내고(patchCustomerFieldsToDb), 아직 서버에 없는 고객(id 없음)이면 예전처럼 전체 저장(생성)으로 보냄.
function saveCustomerFieldsToDb(customer, fields, callback) {
  if (customer && customer.id) { patchCustomerFieldsToDb(customer, fields, callback); return; }
  saveCustomerToDb(customer, callback);
}

// 2026-10-15 동시편집: 메모 저장 전용 충돌 방지. 서버 메모가 "내가 편집 시작할 때 본 값(oldMemo)"일 때만 새 메모를 반영.
// 그 사이 다른 사람이 메모를 고쳤으면(0건 반영) 서버 메모를 읽어, 앞사람 메모 뒤에 내 메모를 이어 붙여 둘 다 남김(한 번만 재시도).
// callback(err, 최종 저장된 메모). id 없는 신규 고객은 기존 방식(전체 저장).
function memoSaveWithConflictGuard(customer, oldMemo, newMemo, callback) {
  if (!customer || !customer.id) { saveCustomerFieldsToDb(customer, { memo: newMemo }, function(err){ if (callback) callback(err, newMemo); }); return; }
  function casQuery(prev) { return prev ? '&memo=eq.' + encodeURIComponent(prev) : '&or=(memo.is.null,memo.eq.)'; }
  // 기존 부분저장(patchCustomerFieldsToDb)을 그대로 재사용 - 서버 최신 행 반영·시트 동기화·재시도 큐가 그대로 유지됨
  function sendWith(prev, memoVal, done, onZero) {
    patchCustomerFieldsToDb(customer, { memo: memoVal }, function(err, data){ done(err, data); }, { query: casQuery(prev), onZeroRows: onZero });
  }
  sendWith(oldMemo, newMemo, function(err) {
    if (callback) callback(err, newMemo);
  }, function(zeroErr) {
    // 0건: 서버 메모를 읽어 진짜 충돌인지 확인
    sbXHR('GET', 'customers?id=eq.' + customer.id + '&select=memo', null, function(gErr, rows) {
      if (gErr || !Array.isArray(rows) || !rows[0]) { if (callback) callback(zeroErr, newMemo); return; }
      var srv = rows[0].memo || '';
      var merged;
      if (srv.trim() === (newMemo || '').trim()) { if (callback) callback(null, newMemo); return; }       // 이미 같은 내용
      if (srv.trim() === (oldMemo || '').trim()) merged = newMemo;                                       // 표기(공백)만 달랐던 가짜 충돌
      else if (!srv.trim()) merged = newMemo;
      else if ((newMemo || '').indexOf(srv.trim()) !== -1) merged = newMemo;                             // 내 메모가 서버 메모를 이미 포함
      else merged = srv.trim() + ' / ' + (newMemo || '');                                                // 진짜 충돌: 둘 다 보존
      sendWith(srv, merged, function(err3) {
        if (err3) { try { reportClientError('메모 저장 충돌 후 재시도 실패', null, { customerId: customer.id, mine: newMemo, server: srv }); } catch (e) {} }
        if (callback) callback(err3, merged);
      }, function(zero2) { try { reportClientError('메모 저장 충돌 후 재시도 0건', null, { customerId: customer.id, mine: newMemo, server: srv }); } catch (e) {} if (callback) callback(zero2, newMemo); });
    });
  });
}

// 2026-10-15 동시편집: 매출 계산 기준금액(price/performance_revenue) 수동 확정 - 서버 price가 "내가 보고 고친 값(oldPrice)"일 때만 반영.
// 그 사이 견적서 저장 등으로 서버 금액이 바뀌었으면 0건 반영 → 호출한 쪽이 안내(새로고침 요청).
function savePriceOverrideToDb(customerId, oldPrice, newPrice, callback) {
  var n = Number(oldPrice) || 0;
  var cas = n === 0 ? '&or=(price.is.null,price.eq.0)' : '&price=eq.' + n;
  window._lastSelfCustomerWriteId = customerId; window._lastSelfCustomerWriteTime = Date.now();
  sbXHR('PATCH', 'customers?id=eq.' + customerId + cas, { price: newPrice, performance_revenue: newPrice }, callback);
}

// 2026-11-02(N-79 ㉣): 견적서 삭제 뒤 안내 문구 — 삭제 장치(DB)가 남은 견적서 기준으로 다시 계산한 "서버의 실제 고객 금액"을 보여줌
// (화면에서 따로 계산하지 않음: 계산 규칙을 여러 곳에 두면 어긋나서 사고가 났었음).
var _lastEstDeleteInfo = null; // 마지막 삭제 결과(서버가 다시 계산한 고객 금액)
var EST_DELETE_CONFIRM_NOTE = '\n\n삭제하면 고객 금액은 남은 견적서 기준으로 자동 다시 계산돼요.';
// 2026-11-04(N-94): 견적서 삭제 확인창 — 서버(dah_customer_amounts_after_delete, 읽기 전용)가 "이 견적서를 빼면 고객 금액이 얼마가 되는지"를
// 미리 계산해 주면 확인창에 지금 금액→삭제 후 금액을 보여줌. 서버 오류·빈 응답(플러그 고객 등)·시간 초과 시에는 예전 안내 문구로 대체하며
// 삭제 흐름은 절대 막지 않음. 계산은 서버 한 곳(화면에서 따로 계산하지 않음). 확인하면 onYes 호출.
function confirmEstimateDelete(estId, customerId, label, onYes) {
  var done = false;
  function ask(note) {
    if (done) return; done = true;
    var head = label ? label + '\n\n' : '';
    if (confirm(head + '⚠️ 이 견적서를 완전히 삭제할까요? 이 작업은 되돌릴 수 없습니다.' + note)) onYes();
  }
  if (!estId || typeof sbXHR !== 'function') { ask(EST_DELETE_CONFIRM_NOTE); return; }
  var timer = setTimeout(function () { ask(EST_DELETE_CONFIRM_NOTE); }, 2500);
  sbXHR('POST', 'rpc/dah_customer_amounts_after_delete', { p_estimate_id: estId }, function (err, rows) {
    clearTimeout(timer);
    var note = EST_DELETE_CONFIRM_NOTE;
    try {
      if (!err && Array.isArray(rows) && rows[0] && typeof rows[0].price === 'number') {
        var cur = null;
        if (customerId != null && typeof loadCustomers === 'function') {
          var c = loadCustomers().filter(function (x) { return String(x.id) === String(customerId); })[0];
          if (c) cur = Number(c.price) || 0;
        }
        note = '\n\n삭제하면 고객 금액이 ' + (cur !== null ? cur.toLocaleString() + '원에서 ' : '') + rows[0].price.toLocaleString() + '원으로 다시 계산돼요(남은 견적서 기준).';
      }
    } catch (e) { note = EST_DELETE_CONFIRM_NOTE; }
    ask(note);
  });
}
function estDeleteDoneText() {
  var i = _lastEstDeleteInfo;
  return '완전히 삭제했어요' + (i && typeof i.customerPrice === 'number' ? ' · 고객 금액 ' + i.customerPrice.toLocaleString() + '원으로 다시 계산됐어요' : '');
}

// 견적서 삭제 — 2026-08-05: 예전엔 견적서를 삭제/숨길 방법이
// 앱 어디에도 없었음(estimates.is_archived 컬럼은 있는데 쓰는 코드가 없었음)
//
// 2026-08-28(선혜님 지시 — "한번 삭제를 하면 보관하지 않아도 돼 괜히 다
// 있으니 헷갈리잖아"): 보관처리(소프트삭제) 방식은 고객상세 화면의
// "견적서" 목록에 지운 것까지 계속 쌓여서 오히려 헷갈리게 만든다는
// 지적으로, 진짜 완전삭제(DB에서 실제로 지움)로 변경. DB쪽
// estimates_delete RLS도 실장이 본인 담당 견적을 지울 수 있게 함께 확장함
// (예전엔 마스터 전용이라 "오지은 실장으로 삭제가 안 된다"는 문제의
// 실제 원인이었을 가능성이 있음 - 8/25엔 "서버가 거부해도 성공했다고
// 뜨는" 거짓성공 증상만 고쳐졌고 근본 권한 문제는 안 고쳐져 있었음).
function archiveEstimate(est, callback) {
  var all = [];
  try { all = JSON.parse(localStorage.getItem('dah_saved')||'[]'); } catch(e) {}
  // 2026-08-24(선혜님 발견 — "DAH-20260824-02 눌러도 없다고 나온다"): est.id가
  // null/undefined인 로컬 전용 유령 견적(서버에 한 번도 저장 안 된 것)은
  // x.id===est.id로 찾으면 null끼리 매칭돼서 엉뚱한 것이 지워지거나, 배열에
  // id:null 항목이 여러개면 어느 것도 정확히 못 찾는 문제가 있었음. id가 없으면
  // 대신 no(견적번호, 로컬에서 고유하게 발급됨)로 정확히 찾도록 보강.
  var idx = est.id
    ? all.findIndex(function(x){ return x.id === est.id; })
    : all.findIndex(function(x){ return !x.id && x.no === est.no; });
  _lastEstDeleteInfo = null;
  var isServerEst = typeof est.id === 'string' && est.id.length > 20;
  // 2026-11-07(N-144 ⓐ): 서버 견적서는 서버 삭제가 성공한 뒤에만 로컬에서 지운다 (거절돼도 화면에선 사라진 것처럼 보이던 문제).
  function removeLocal() {
    if (idx >= 0) all.splice(idx, 1); // 완전삭제 - 로컬 캐시에서도 그냥 제거(보관 플래그 대신)
    localStorage.setItem('dah_saved', JSON.stringify(all));
  }
  if (!isServerEst) removeLocal();
  if (isServerEst) { // UUID면 서버(client_id 있는 정식 견적서)에도 반영
    // 2026-11-02(N-79 ㉣): 누가·언제·어떤 견적서를 지웠는지 남김(DB 변경기록엔 작업자가 없어 11-02 사고 때 추적이 어려웠음).
    // 개인정보 최소화 — 이름은 안 남기고 견적서·고객 번호와 금액만.
    if (typeof logEvent === 'function') logEvent('estimate_deleted', { estimateId: est.id, no: est.no || null, clientId: est.clientId || est.client_id || null, price: Number(est.price) || 0 });
    sbXHR('DELETE', 'estimates?id=eq.' + est.id, null, function(err){
      if (err) { if (callback) callback(err); return; }
      removeLocal();
      // 2026-10-13(시험바 사례): 견적서를 지우면 DB가 고객의 매출기준금액·성과매출에서 그 몫을 빼고 수정 시각(잠금값)도 바꿈 -
      // 화면의 고객 캐시도 서버 값으로 맞춰야 낡은 금액이 남거나 다음 저장이 가짜 충돌을 내지 않음. 이 조회가 실패해도 삭제 자체는 성공이므로 그대로 진행.
      var cid = est.clientId || est.client_id;
      if (!cid || typeof loadCustomers !== 'function') { if (callback) callback(null); return; }
      sbXHR('GET', 'customers?id=eq.' + encodeURIComponent(cid) + '&select=id,price,performance_revenue,updated_at', null, function(e2, rows) {
        try {
          if (!e2 && Array.isArray(rows) && rows[0]) {
            var arr = loadCustomers();
            var t = arr.find(function (c) { return String(c.id) === String(cid); });
            if (t) {
              t.price = Number(rows[0].price) || 0;
              _lastEstDeleteInfo = { customerPrice: t.price };
              t.performanceRevenue = Number(rows[0].performance_revenue) || 0;
              if (rows[0].updated_at) t.updatedAt = rows[0].updated_at;
              saveCustomers(arr);
            }
          }
        } catch (eSync) { /* 캐시 갱신 실패는 삭제 흐름에 영향 없게 */ }
        if (callback) callback(null);
      });
    });
  } else if (callback) callback(null);
}

// 2026-08-28(선혜님 요청 - "코드 정리, 제대로 하자"로 발견): 이 함수(보관
// 처리용 소프트삭제)는 오늘 삭제 정책을 완전삭제로 전환하면서
// permanentlyDeleteCustomerFromDb로 대체됐고, 더 이상 어디서도 호출되지
// 않는 죽은 코드였음 - 제거함.
// 2026-08-05: 진짜 완전 삭제(되돌릴 수 없음) — 이미 보관(소프트삭제) 처리된
// 고객에게만 노출됨(2단계 안전장치). RLS의 customers_delete 정책상 master
// 역할만 실제로 성공함.
// 2026-08-28(선혜님 지시 - "삭제하면 보관처리 하지마"): 고객을 완전삭제하기
// 전에, 연결된 견적서를 먼저 지워야 함 - estimates.client_id가 customers.id를
// 참조하는 외래키 제약(NO ACTION)이 있어서, 견적서가 남아있으면 고객
// 삭제 자체가 서버에서 거부됨. 순서를 지켜서 삭제.
function permanentlyDeleteCustomerFromDb(customer, callback) {
  var filter = customer && customer.id
    ? 'id=eq.' + customer.id
    : 'client_name=eq.' + encodeURIComponent(typeof customer === 'string' ? customer : (customer && customer.clientName) || '');
  var doDeleteCustomer = function() {
    sbXHR('DELETE', 'customers?' + filter, null, function(err, data) { if(err) console.error('완전삭제 오류:', err.text); if(callback) callback(err, data); });
  };
  if (customer && customer.id) {
    // 2026-11-05(N-113): 견적서→고객을 두 번 요청하면 고객 삭제가 막힐 때(발주 기록·권한) 견적서만 사라지는 반쪽 삭제가 생김.
    // DB 함수(dah_delete_customer)가 있으면 한 번에 처리(실패하면 전부 취소). 함수가 아직 없으면(404) 예전 방식으로 대체.
    sbXHR('POST', 'rpc/dah_delete_customer', { p_customer_id: customer.id }, function(rpcErr, rpcData) {
      if (!rpcErr) { if (callback) callback(null, rpcData); return; }
      var rt = String((rpcErr && rpcErr.text) || '');
      if (rpcErr.status === 404 || /PGRST202|Could not find the function/.test(rt)) {
        sbXHR('DELETE', 'estimates?client_id=eq.' + customer.id, null, function(estErr) {
          if (estErr) console.warn('연결된 견적서 삭제 중 오류(계속 진행):', estErr.text);
          doDeleteCustomer();
        });
        return;
      }
      console.error('완전삭제(한 번에) 오류:', rt);
      rpcErr.atomic = true; // 함수가 전부 취소했으므로 아무것도 지워지지 않았음
      if (callback) callback(rpcErr, null);
    });
  } else {
    doDeleteCustomer(); // id가 없는 예전 데이터는 이름 매칭이라 견적서 client_id와 못 엮음 - 그대로 진행
  }
}

// 소프트 삭제(보관 처리)된 고객을 다시 되돌림 (동일하게 id 우선, 없으면 이름 폴백)
function restoreCustomerFromDb(customer, callback) {
  var filter = customer && customer.id
    ? 'id=eq.' + customer.id
    : 'client_name=eq.' + encodeURIComponent(typeof customer === 'string' ? customer : (customer && customer.clientName) || '');
  sbXHR('PATCH', 'customers?' + filter, { is_archived: false }, function(err, data) { if(err) console.error('복구 오류:', err.text); if(callback) callback(err, data); });
}

// 놓친 리드(상담 후 오래 진행없음)를 "대기 중인 리드"로 보관 처리 (2026-08-02 신규)
// — is_archived(고객목록에서 삭제)와는 완전히 다른 개념. 삭제가 아니라, 홈 화면
// "처리 필요" 목록에서만 안 보이게 하되 고객목록에서는 계속 찾아볼 수 있게 함.
function parkLead(customer, callback) {
  var filter = customer && customer.id
    ? 'id=eq.' + customer.id
    : 'client_name=eq.' + encodeURIComponent(typeof customer === 'string' ? customer : (customer && customer.clientName) || '');
  sbXHR('PATCH', 'customers?' + filter, { lead_parked: true }, function(err, data) { if(err) console.error('리드 보관 오류:', err.text); if(callback) callback(err, data); });
}

// 대기 중이던 리드가 다시 연락이 와서 활성 상태로 복귀
function unparkLead(customer, callback) {
  var filter = customer && customer.id
    ? 'id=eq.' + customer.id
    : 'client_name=eq.' + encodeURIComponent(typeof customer === 'string' ? customer : (customer && customer.clientName) || '');
  sbXHR('PATCH', 'customers?' + filter, { lead_parked: false }, function(err, data) { if(err) console.error('리드 복귀 오류:', err.text); if(callback) callback(err, data); });
}
