/* ══════════════════════════════════════════════════
   DAH 견적서 앱 — 고객용 공개보기 모드
   2026-09-14(선혜님 지시 — "결제링크처럼 견적서도 알림톡 버튼으로
   보내야 해"): 로그인 없이 URL(?view=견적ID)만으로 그 고객의 가견적/
   확정견적을 읽기전용으로 볼 수 있게 함. 기존 buildCustomerHTML()이
   만드는 문서 디자인을 그대로 재사용 — 새 디자인 안 만듦.
   보안모델: 견적 id(UUID)는 추측 불가능한 값이라 "링크를 아는 사람만
   볼 수 있음"을 보안경계로 삼음(구글독스 "링크가 있는 사람" 공유와
   동일한 방식) — 별도 비밀번호/토큰 시스템은 안 만듦.
   ══════════════════════════════════════════════════ */

function loadEstimateForPublicView(estId) {
  document.body.classList.add('public-view-mode');
  showPublicViewLoading();

  // 2026-10-01(선혜님 - "전문가입장에서도 보라니깐 놔둬도 될 정도이니??" 지적으로 재점검):
  // 예전엔 estimates 테이블 전체를 "id=eq.특정값"으로 필터링해서 요청했는데, 실제 서버
  // 권한은 "조건 없이 전체 테이블을 봐도 된다"(anon, qual=true)로 열려 있어서, 계약금/잔금/
  // 내부메모까지 포함한 전체 데이터가 anon 키 하나로 통째로 긁힐 수 있는 구조였음. 이제
  // "딱 1건, 딱 필요한 6개 필드만" 돌려주는 전용 함수(get_public_estimate)로 교체 -
  // rpc 엔드포인트는 테이블 전체 접근 자체가 막혀있어 다른 방법으로 더 긁어갈 길이 없음.
  var xhr = new XMLHttpRequest();
  xhr.open('POST', SUPABASE_URL + '/rest/v1/rpc/get_public_estimate', true);
  xhr.setRequestHeader('apikey', SUPABASE_KEY);
  xhr.setRequestHeader('Authorization', 'Bearer ' + SUPABASE_KEY); // 로그인 없이 anon 키로만 호출(이 함수만 공개 실행권한 보유)
  xhr.setRequestHeader('Content-Type', 'application/json');
  xhr.timeout = 25000;
  xhr.onload = function() {
    // N-57: 서버 오류(5xx)·권한 오류를 '견적서 없음'으로 잘못 안내하지 않도록 분리
    if (xhr.status < 200 || xhr.status >= 300) { showPublicViewError('일시적으로 견적서를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.', true, estId); return; }
    var rows;
    try { rows = JSON.parse(xhr.responseText); } catch (e) { showPublicViewError('견적서를 불러오는 중 문제가 발생했어요.', true, estId); return; }
    var row = rows && rows[0];
    if (!row) { showPublicViewError('견적서를 찾을 수 없어요. 링크를 다시 확인해주세요.'); return; }
    try {
      renderPublicViewFromRow(row);
    } catch (e) {
      showPublicViewError('견적서를 표시하는 중 문제가 발생했어요.');
    }
  };
  xhr.onerror = function() { showPublicViewError('네트워크 연결을 확인해주세요.', true, estId); };
  xhr.ontimeout = function() { showPublicViewError('연결이 오래 걸리고 있어요. 잠시 후 다시 시도해 주세요.', true, estId); };
  xhr.send(JSON.stringify({ p_id: estId }));
}

function renderPublicViewFromRow(row) {
  document.getElementById('c-name').value = row.customer_name || '';
  document.getElementById('c-phone').value = row.phone || '';
  document.getElementById('c-staff').value = row.staff_name || '';
  if (document.getElementById('c-install')) document.getElementById('c-install').value = row.install_date || '';

  // 2026-09-14: 이 견적이 확정견적인지 가견적인지에 따라 문서 상단
  // 라벨("가견적서"/"최종 견적서")이 buildCustomerHTML() 안에서
  // currentTab 값으로 갈리므로 동일하게 맞춰줌.
  // 2026-09-14(선혜님 지적 - "변수 확인해"로 재검토하다 발견): 실제 저장되는
  // 값은 contract_status='contracted'/'pending', estimate_status='final'/'ga'
  // (전부 영어)인데, 여기 처음엔 'confirmed'/'확정'으로 잘못 짐작해서 넣었음 -
  // 이 조건이 항상 false라 확정견적서도 계속 "가견적서"로만 뜨고 있었음.
  window.currentTab = (row.estimate_status === 'final') ? 'final' : 'ga';
  var statusFinalEl = document.getElementById('status-final');
  if (statusFinalEl) statusFinalEl.classList[window.currentTab === 'final' ? 'add' : 'remove']('on');

  restoreLineItemsToForm(row.line_items || [], '');

  // restoreLineItemsToForm이 각 행에 값만 채우고 발생시키는 change 이벤트로
  // calcTotal()이 뒤이어 실행되는 구조라, 그 계산이 끝난 다음 프레임에
  // buildCustomerHTML을 호출해야 합계(sum-total 등)가 정확히 반영됨.
  setTimeout(function() {
    if (typeof calcTotal === 'function') calcTotal();
    setTimeout(function() {
      // 2026-12-28 선혜님 승인: 링크에는 금액 없이 결제 날짜만 옴(null=안 받음, ''=받았지만 날짜 없음)
      if (typeof estLoadPay === 'function' && row.deposit_paid_date !== undefined) {
        /** @type {any} */ (estLoadPay).last = { id: window._estEditState.editingEstDbId, got: row.deposit_paid_date === null ? 0 : 1, full: row.balance_paid_date !== null, paidDate: row.deposit_paid_date || '', fullDate: row.balance_paid_date || '' };
      }
      var html = buildCustomerHTML();
      // 2026-12-24 선혜님 요청: 링크로 보는 고객도 계약약관을 볼 수 있게 견적서 아래에 붙임
      var terms = (typeof buildContractTermsHTML === 'function') ? buildContractTermsHTML() + '<style>@media print{@page{size:A4;margin:13.8mm 20.3mm}#public-view-container{background:#fff!important;min-height:0!important}#public-view-container .pv-wrap.pv-c2{padding:0!important;margin:0 auto!important;border:0!important;border-radius:0!important;box-shadow:none!important}#public-view-container .pv-terms{break-before:page;padding:0;margin:0}#public-view-container .pv-doc-title{margin-right:0!important}}</style>' : '';
      showPublicViewContent(html + terms);
    }, 50);
  }, 250);
}

function showPublicViewLoading() {
  var c = document.getElementById('public-view-container');
  c.innerHTML = '<div style="display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:100vh;text-align:center;line-height:1.7;color:#8E8078;font-size:13px">내용을 불러오고 있어요<br><span style="font-size:11px;opacity:.8">처음에는 몇 초 걸릴 수 있어요</span></div>';
}

function showPublicViewError(msg, retry, estId) {
  var c = document.getElementById('public-view-container');
  c.innerHTML = '<div style="display:flex;flex-direction:column;gap:14px;align-items:center;justify-content:center;min-height:100vh;padding:20px;text-align:center;color:#8E8078;font-size:13px"><div>' + msg.replace(/[<>&]/g, function(ch){ return {'<':'&lt;','>':'&gt;','&':'&amp;'}[ch]; }) + '</div>' + (retry ? '<button id="pv-retry" type="button" style="padding:10px 22px;border:1px solid #8E8078;border-radius:8px;background:#fff;color:#5a4f48;font-size:13px">다시 시도</button>' : '') + '</div>';
  if (retry) { var b = document.getElementById('pv-retry'); if (b) b.onclick = function() { loadEstimateForPublicView(estId); }; }
}

function showPublicViewContent(html) {
  var c = document.getElementById('public-view-container');
  c.innerHTML = html;
}
