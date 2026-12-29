/* ══════════════════════════════════════════════════
   DAH 대시보드 — 고객상세 모달: 정보탭/할일 + 하단 버튼·단계변경·삭제·복구
   2026-09-24(선혜님 - "바꿔보자"/"나눌수 있는건 다 나눠보자" - 큰 파일 쪼개기):
   dash-customer-detail.js(1,619줄)를 나눈 뒤, 이 파일에서 견적서 관련 함수는
   dash-customer-estimates.js로 한 번 더 분리함. 이 파일엔 정보탭/할일 렌더링과
   실제 액션(닫기/단계변경/삭제/복구)이 남음. 순수 전역 스크립트라 파일 사이
   함수 호출(currentDetailId, closeDetail 등)은 자유롭게 됨 - 함수의 정확한
   위치는 CONCEPT_REGISTRY.json / grep으로 확인할 것.
   ══════════════════════════════════════════════════ */

function renderDetailTodoSection(c, body) {
  // 2026-09-14(선혜님 지적 - 시험고 고객 실제 캡처로 발견): 여기가 소통
  // 탭과 다른 로직(단순 단계매칭)을 써서 서로 다른 개수가 나오고 있었음 -
  // 공용 함수(getDueAlimKeys)로 통일해서 두 탭이 항상 같은 답을 보여주게 함.
  var todoKeys = getDueAlimKeys(c);
  // 2026-09-24(선혜님 - "카카오 등록 전에 한번 더 파자"로 발견): 이
  // "지금 해야 할 일"도 결국 getAlimSentMap(로컬전용)에 기반해서, 다른
  // 기기에서 이미 보낸 걸 "아직 안 보냄"으로 잘못 보여줄 위험이 소통탭과
  // 똑같이 있었음 - 같은 서버재확인 안전장치 적용.
  if (typeof refreshAlimSentMapFromServer === 'function') {
    refreshAlimSentMapFromServer(c, function() {
      if (currentDetailId === c.id && typeof renderDetailTodoSection === 'function') renderDetailTodoSection(c, body);
    });
  }
  // 다시 그릴 때(서버에서 발송 기록을 확인한 뒤) 앞서 그린 것은 지우고 새로 그림
  var oldDock = document.getElementById('detail-dock');
  if (oldDock) Array.from(oldDock.querySelectorAll('.dt-todo,.dt-more')).forEach(function(n){ n.remove(); });
  var manualKeys = todoKeys; // '선택' 태그가 있던 옛 22개 체계의 흔적 - 지금 13개엔 '선택' 태그 자체가 없어져서 그대로 사용
  if (manualKeys.length > 0) {
    var todoSec = div('margin-bottom:8px', []);
    todoSec.className = 'dt-todo';
    todoSec.appendChild(el('div', {style:'font-size:12px;font-weight:500;color:var(--dark);letter-spacing:1.5px;margin-bottom:var(--sp-2)', text:'지금 해야 할 일'}));
    // 가장 급한 것 1개만 크게 보여주고, 나머지는 "N건 더 남음" 뒤에 접어둠(눌러야만 펼쳐짐)
    var firstKey = manualKeys[0];
    var firstMeta = ALIM_META[firstKey];
    var primaryBtn = btn('width:100%;min-height:52px;padding:11px;background:#C1F525;color:#2E2A26;border:none;border-radius:8px;font-size:17px;font-weight:600;font-family:inherit;cursor:pointer;margin-bottom:6px', String(firstMeta.label).replace(/\s*발송$/, '') + ' 발송하기', function(){ sendAlimtalk(firstKey); });
    primaryBtn.className = 'dt-primary'; // 2026-12-29: 소통·발주·AS 탭에서는 숨김(겹침)
    todoSec.appendChild(primaryBtn);
    if (manualKeys.length > 1) {
      var moreBtn = btn('', '전체 보기 · ' + (manualKeys.length-1) + '건 더', function(){
        var wrap = document.getElementById('todo-rest');
        if (wrap) wrap.style.display = wrap.style.display === 'none' ? '' : 'none';
      });
      moreBtn.className = 'dt-more';
      var actionRow = document.querySelector('#detail-dock .dt-actions');
      if (actionRow) actionRow.insertBefore(moreBtn, actionRow.firstChild); else todoSec.appendChild(moreBtn);
      var restWrap = div('display:none;margin-top:var(--sp-2)', []);
      restWrap.id = 'todo-rest';
      manualKeys.slice(1).forEach(function(key) {
        var meta = ALIM_META[key]; if(!meta) return;
        var row = div('display:flex;align-items:center;justify-content:space-between;padding:8px 10px;background:#fff;border:1px solid var(--border);border-radius:10px;margin-bottom:5px', [
          div('', [
            el('span', {style:'font-size:12px;font-weight:500;color:var(--dark);display:block', text:meta.label}),
            el('span', {style:'font-size:12px;color:var(--sub)', text:meta.desc})
          ]),
          el('span', {style:'font-size:12px;font-weight:500;color:var(--dark);background:#fff;border:1px solid var(--dark);padding:5px 12px;border-radius:12px;flex-shrink:0', text:'발송'})
        ]);
        (function(k){ row.addEventListener('click', function(){ sendAlimtalk(k); }); })(key);
        restWrap.appendChild(row);
      });
      todoSec.appendChild(restWrap);
    }
    var dockEl = document.getElementById('detail-dock');
    if (dockEl) dockEl.insertBefore(todoSec, dockEl.firstChild); else body.appendChild(todoSec);
  }

}

function renderDetailInfoSection(c, body) {
  var infoSec = div('margin-bottom:14px;padding-bottom:14px;border-bottom:1px solid var(--border)', []);
  infoSec.className = 'dt-sec';
  infoSec.appendChild(el('div', {style:'font-size:12px;font-weight:500;color:var(--sub);letter-spacing:1.5px;text-transform:uppercase;margin-bottom:10px', class:'dt-sec-title', text:'고객 정보'}));

  // 연락처/주소는 헤더에 항상 고정 표시되므로 여기선 생략 (중복 방지).
  // 단, 전화 클릭 기능은 정보바의 연락처 칸에서 그대로 사용 가능.

  // 메모 (2026-07-21: 읽기전용 표시 -> 탭하면 편집+빠른문구버튼 나오는 방식으로 개편.
  // 예전엔 메모를 실제로 입력/수정할 방법이 앱 어디에도 없었음 — 표시만 되고 편집 UI가 없었음)
  function renderMemoDisplay(memoBlock, val) {
    memoBlock.innerHTML = '';
    memoBlock.appendChild(el('div', {style:'font-size:12px;color:var(--terra);letter-spacing:0.8px;margin-bottom:3px', text:'메모 (탭해서 편집)'}));
    memoBlock.appendChild(el('div', {style:'font-size:12px;color:'+(val?'var(--dark)':'var(--light)')+';line-height:1.6', text: val || '메모를 추가하려면 눌러주세요'}));
  }
  // 2026-08-10: 메모도 blur(포커스 아웃) 전에 새로고침 등으로 중단되면
  // 타이핑 내용이 날아가던 문제 - 고객ID별 임시저장 키로 해결.
  var memoDraftKey = 'dah_memo_draft_' + c.id;
  // 2026-11-05(N-109, 임시저장 전수 점검): 초안에 "저장한 날"과 "그때의 서버 메모"를 같이 적어, 오늘 쓴 초안이고 그 사이 다른 사람이 메모를
  // 바꾸지 않았을 때만 되살림(예전엔 기한·기준 없이 남아 새 메모를 가렸음 - 잔금 날짜 N-63과 같은 유형). 예전 형식(그냥 문자열)은 버림.
  function getMemoDraft() {
    try {
      var o = JSON.parse(localStorage.getItem(memoDraftKey) || 'null');
      if (!o || typeof o !== 'object' || o.day !== todayStr() || (o.base || '') !== (c.memo || '')) return '';
      return o.v || '';
    } catch(e) { return ''; }
  }
  function saveMemoDraft(v) { try { localStorage.setItem(memoDraftKey, JSON.stringify({ v: v, base: c.memo || '', day: todayStr() })); } catch(e) {} }
  function clearMemoDraft() { try { localStorage.removeItem(memoDraftKey); } catch(e) {} }

  var memoBlock = div('border-bottom:1px solid #E3E0DC;padding:10px 24px 10px 0;cursor:pointer', []);
  memoBlock.className = 'dt-row';
  renderMemoDisplay(memoBlock, c.memo || '');
  memoBlock.addEventListener('click', function() {
    if (memoBlock.querySelector('textarea')) return; // 이미 편집중이면 무시
    memoBlock.innerHTML = '';
    memoBlock.appendChild(el('div', {style:'font-size:12px;color:var(--terra);letter-spacing:0.8px;margin-bottom:4px', text:'메모'}));
    var textarea = document.createElement('textarea');
    var draftVal = getMemoDraft();
    textarea.value = draftVal || c.memo || '';
    textarea.style.cssText = 'width:100%;min-height:60px;border:1px solid var(--border);border-radius:8px;padding:8px;font-size:12px;font-family:inherit;resize:vertical;box-sizing:border-box';
    textarea.addEventListener('input', function() { saveMemoDraft(textarea.value); });
    memoBlock.appendChild(textarea);
    var quickWrap = div('display:flex;flex-wrap:wrap;gap:4px;margin-top:6px', []);
    (typeof getMempoPhrases === 'function' ? getMempoPhrases() : []).slice(0, 9).forEach(function(p) {
      var qbtn = el('button', {type: 'button', style: 'font-size:12px;padding:6px 10px;min-height:32px;background:var(--ivory1);border:1px solid var(--border);border-radius:20px;cursor:pointer;font-family:inherit'});
      qbtn.textContent = p;
      qbtn.addEventListener('click', function(e) {
        e.stopPropagation();
        textarea.value = textarea.value ? textarea.value + ' / ' + p : p;
        saveMemoDraft(textarea.value);
        textarea.focus();
      });
      quickWrap.appendChild(qbtn);
    });
    memoBlock.appendChild(quickWrap);
    textarea.focus();
    textarea.addEventListener('blur', function() {
      var newVal = textarea.value.trim();
      var arr = loadCustomers();
      var target = findCurrentDetailCustomer(arr);
      if (target) {
        var oldMemo = target.memo || '';
        target.memo = newVal;
        saveCustomers(arr);
        clearMemoDraft();
        // 2026-10-08: 메모만 서버로 보냄(고객 전체를 보내면 낡은 계약금 등이 서버를 덮어쓰거나 동시저장충돌로 실패 - 오늘 시험마 사례와 같은 뿌리)
        // 2026-10-15 동시편집: 메모는 글이라 "나중에 저장한 사람이 앞사람 메모를 통째로 지우는" 위험이 있어, 내가 편집을 시작할 때 본 메모(oldMemo)와
        // 서버 메모가 같을 때만 반영. 다르면(그 사이 다른 사람이 고침) 두 메모를 이어 붙여 둘 다 보존(memoSaveWithConflictGuard).
        memoSaveWithConflictGuard(target, oldMemo, newVal, function(err, finalMemo){
          if (!err && finalMemo !== newVal) { renderMemoDisplay(memoBlock, finalMemo); showToast('⚠️ 다른 곳에서 메모가 먼저 바뀌어서, 두 메모를 이어 붙여 저장했어요'); return; }
          showToast(err ? '⚠️ 메모: 로컬엔 저장됨(서버 재시도 대기)' : '메모가 저장됐습니다');
        });
      }
      renderMemoDisplay(memoBlock, newVal);
    });
  });
  infoSec.appendChild(memoBlock);

  // 2026-08-29: 카카오 알림톡 v3 재작성 시 추가 — #{결제링크} 변수용 저장란.
  // 결제선생/네이버페이 등에서 발급한 링크를 여기 한 번 저장해두면, 4-3/7-C/8-B 등
  // 카드결제 안내 알림톡 발송 때마다 다시 입력할 필요 없이 자동으로 채워짐.
  function renderPaymentLinkDisplay(block, val) {
    block.innerHTML = '';
    block.appendChild(el('div', {style:'font-size:12px;color:var(--terra);letter-spacing:0.8px;margin-bottom:3px', text:'결제 링크 (탭해서 편집 · #{결제링크} 변수로 사용)'}));
    block.appendChild(el('div', {style:'font-size:12px;color:'+(val?'var(--dark)':'var(--light)')+';line-height:1.6;word-break:break-all', text: val || '결제 링크를 추가하려면 눌러주세요'}));
  }
  var paymentLinkBlock = div('border-bottom:1px solid #E3E0DC;padding:10px 24px 10px 0;margin-bottom:8px;cursor:pointer', []);
  paymentLinkBlock.className = 'dt-row';
  renderPaymentLinkDisplay(paymentLinkBlock, c.paymentLink || '');
  paymentLinkBlock.addEventListener('click', function() {
    if (paymentLinkBlock.querySelector('input')) return;
    paymentLinkBlock.innerHTML = '';
    paymentLinkBlock.appendChild(el('div', {style:'font-size:12px;color:var(--terra);letter-spacing:0.8px;margin-bottom:4px', text:'결제 링크'}));
    var input = document.createElement('input');
    input.type = 'text';
    input.value = c.paymentLink || '';
    input.placeholder = 'https://...';
    input.style.cssText = 'width:100%;min-height:36px;border:1px solid var(--border);border-radius:8px;padding:8px;font-size:12px;font-family:inherit;box-sizing:border-box';
    paymentLinkBlock.appendChild(input);
    input.focus();
    input.addEventListener('blur', function() {
      var newVal = input.value.trim();
      var arr = loadCustomers();
      var target = findCurrentDetailCustomer(arr);
      if (target) {
        target.paymentLink = newVal;
        saveCustomers(arr);
        // 2026-10-08: 결제 링크만 서버로 보냄(위 메모와 같은 이유)
        saveCustomerFieldsToDb(target, { payment_link: newVal }, function(err){
          showToast(err ? '⚠️ 결제링크: 로컬엔 저장됨(서버 재시도 대기)' : '결제 링크가 저장됐습니다');
        });
      }
      renderPaymentLinkDisplay(paymentLinkBlock, newVal);
    });
  });
  infoSec.appendChild(paymentLinkBlock);

  // 날짜 3개 가로 배열 — 실측예정/시공예정은 클릭하면 바로 날짜를 고쳐 저장할 수 있음
  // (기존엔 전체 "수정" 모달을 열어야만 했음 — 선혜님 피드백으로 원클릭 편집 추가)
  var dateGrid = div('display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px', []);
  // 2026-12-21(N-412 선혜님 '상담일은 왜 수정이 안되지' → B안 '마스터·실장 모두'): 상담일도 눌러서 바로 고친다.
  // 마스터는 모든 고객, 실장은 본인 담당(또는 미배정) 고객만(서버 권한도 같은 기준이라 남의 고객은 저장이 막힘).
  var _canEditConsultDate = !!(typeof currentUser !== 'undefined' && currentUser &&
    (currentUser.role !== 'staff' || (c.staffName || '마스터') === currentUser.name || c.staffName === '미배정'));
  var dateFields = [
    {label:'상담일', value:c.date||'—', key:(_canEditConsultDate ? 'date' : null)},
    {label:'실측 예정', value:c.measureDate||'—', key:'measureDate'},
    {label:'시공 예정', value:c.installDate||'—', key:'installDate'}
  ];
  dateGrid.className = 'dt-dates';
  dateFields.forEach(function(item){
    var box = div('padding:8px 4px;min-height:44px;text-align:center;position:relative'+(item.key?';cursor:pointer':''),[
      el('div',{style:'font-size:12px;color:var(--sub);letter-spacing:0.8px;margin-bottom:var(--sp-1)',text:item.label}),
      el('div',{style:'font-size:12px;font-weight:500;color:'+(item.value==='—'?'var(--light)':'var(--dark)'),text:item.value})
    ]);
    if (item.key === 'measureDate' || item.key === 'installDate') { try { dahAppendFieldDoneUI(box, c, item.key === 'installDate' ? 'install' : 'measure'); } catch (eFd) {} } // 2026-12-23 N-426
    if (item.key === 'date') {
      // 상담일 전용 저장: 실측·시공처럼 견적서에 옮기지 않음(견적서에는 상담일 칸이 없음). 비울 수 없음(전환율·매출 월 배정 기준).
      box.addEventListener('click', function(){
        // 2026-12-27 N-430(독립 검수 [7]): 화면을 연 뒤 고친 값이 c에 반영되지 않으므로 비교·초기값은 저장소의 최신 값을 쓴다
        var _curConsult = function(){ var _t = findCurrentDetailCustomer(loadCustomers()); return (_t && _t.date) || c.date; };
        openCustomDatePicker(box, _curConsult() || null, function(newVal){
          if (!newVal) { showToast('상담일은 비울 수 없어요. 바꿀 날짜를 골라 주세요'); return; }
          var chk = validateDate(newVal);
          if (!chk.ok) { showToast(chk.msg); return; }
          if (newVal === _curConsult()) return;
          var valueDiv = box.children[1];
          var arr = loadCustomers();
          var target = findCurrentDetailCustomer(arr);
          if (!target) { showToast('고객을 찾지 못했어요. 새로고침 후 다시 시도해 주세요'); return; }
          target.date = newVal;
          saveCustomers(arr);
          valueDiv.textContent = newVal;
          valueDiv.style.color = 'var(--dark)';
          saveCustomerFieldsToDb(target, { date: newVal }, function(err){
            showToast(err ? '⚠️ 상담일: 로컬엔 저장됨(서버 재시도 대기)' : '상담일이 저장됐습니다');
          });
        });
      });
    } else if (item.key) {
      box.addEventListener('click', function(){
        openCustomDatePicker(box, c[item.key] || null, function(newVal){
          var valueDiv = box.children[1];
          var arr = loadCustomers();
          var target = findCurrentDetailCustomer(arr);
          if (target) {
            target[item.key] = newVal || '';
            // 2026-09-21(선혜님 - 시험러/시험하 고객 실제 발생 확인):
            // 실제 날짜를 입력하는데도 예전에 "미정"으로 체크해뒀던
            // 플래그(measureDateTbd/installDateTbd)가 그대로 남아있으면,
            // 이 값이 견적서에 동기화될 때 "미정" 상태로 잘못 복원돼서
            // 날짜칸이 자동으로 비워지고 실측/시공 의뢰서에 "미정"이
            // 뜨는 버그로 이어짐 - 실제 날짜를 입력하는 순간 그 플래그를
            // 명확히 꺼줌(dash-api.js의 customerToDbRow가 이 필드를
            // 서버로 함께 전송하도록 오늘 같이 수정함).
            if (newVal && (item.key === 'installDate' || item.key === 'measureDate')) {
              target[item.key === 'installDate' ? 'installDateTbd' : 'measureDateTbd'] = false;
            }
            saveCustomers(arr);
            // 2026-10-08: 바꾼 날짜(와 "미정" 해제 표시)만 서버로 보냄(위 메모와 같은 이유)
            var dateFields = {};
            dateFields[item.key === 'installDate' ? 'install_date' : 'measure_date'] = newVal || '';
            if (newVal) dateFields[item.key === 'installDate' ? 'install_date_tbd' : 'measure_date_tbd'] = false;
            saveCustomerFieldsToDb(target, dateFields, function(err){
              showToast(err ? '⚠️ ' + item.label + ': 로컬엔 저장됨(서버 재시도 대기)' : item.label + '이 저장됐습니다');
            });
            // 2026-09-11(선혜님 지적 - "고객이 확정된 뒤에 시공일자를
            // 바꾸면 견적서에는 수정이 또 안되네 심지어 대시보드에
            // 수정해도 변경이 안되고 반영도 안되네"): 지금까지 견적서를
            // 저장할 때 그 안의 날짜가 고객 레코드로 동기화되는 방향만
            // 있었고, 반대(대시보드에서 고객 날짜를 고치면 견적서에도
            // 반영)는 없었음 - 실제 시공일정은 계약 후에도 바뀌는 게
            // 정상인데, 대시보드에서 고쳐도 견적서를 다시 열면 예전
            // 날짜가 그대로 보이던 원인. 이 고객의 가장 최근 견적서도
            // 함께 갱신.
            if (typeof SUPABASE_URL !== 'undefined' && target.id) {
              // 2026-09-21(선혜님 - "전문업체라면 어떻게 하겠니? 제대로 좀
              // 해봐" 요청으로 전체 DB 스키마 재점검 중 발견 - 심각한
              // 회귀): estimates 테이블엔 measure_date라는 컬럼 자체가
              // 없음(실측 예정일은 이 테이블에서 'date' 컬럼에 저장됨,
              // est-save.js의 "date: document.getElementById('c-measure')
              // ?.value" 로 확인) - 오늘 아침 이 자리에 measure_date로
              // PATCH를 보내고 있었는데, 실제로 Supabase에 재현해보니
              // "column measure_date of relation estimates does not exist"
              // 로 요청 자체가 거부됨. 즉 오늘 아침 만든 tbd 수정이 실측
              // 예정일 케이스에서는 이 PATCH 자체가 실패해서 tbd 플래그도
              // 같이 반영이 안 됐을 가능성이 매우 높음(재현 테스트가
              // 네트워크를 mock해서 항상 성공 응답을 줬기 때문에 못 잡음).
              var estField = item.key === 'installDate' ? 'install_date' : 'date';
              try {
                var findXhr = new XMLHttpRequest();
                findXhr.open('GET', SUPABASE_URL + '/rest/v1/estimates?client_id=eq.' + encodeURIComponent(target.id) + '&order=created_at.desc&limit=1&select=id', true);
                findXhr.setRequestHeader('apikey', SUPABASE_KEY);
                findXhr.setRequestHeader('Authorization', 'Bearer ' + (typeof getAuthToken === 'function' ? getAuthToken() : SUPABASE_KEY));
                findXhr.onload = function() {
                  try {
                    var rows = JSON.parse(findXhr.responseText);
                    if (rows && rows[0] && rows[0].id) {
                      var patchXhr = new XMLHttpRequest();
                      patchXhr.open('PATCH', SUPABASE_URL + '/rest/v1/estimates?id=eq.' + encodeURIComponent(rows[0].id), true);
                      patchXhr.setRequestHeader('apikey', SUPABASE_KEY);
                      patchXhr.setRequestHeader('Authorization', 'Bearer ' + (typeof getAuthToken === 'function' ? getAuthToken() : SUPABASE_KEY));
                      patchXhr.setRequestHeader('Content-Type', 'application/json');
                      var patchBody = {};
                      patchBody[estField] = newVal || null;
                      // 2026-09-21(선혜님 - 시험러/시험하 고객 실제
                      // 발생 확인 - 진짜 근본 원인): 견적서 앱이 실제로
                      // 참조하는 건 estimates.measure_date_tbd/
                      // install_date_tbd(applyScheduleAndDepositToForm이
                      // 이 견적서 레코드의 필드를 직접 읽음)인데, 지금까지
                      // 이 PATCH가 날짜(estField)만 갱신하고 그 옆의 tbd
                      // 플래그는 전혀 안 건드리고 있었음 - 실제 날짜를
                      // 입력했는데도 이 견적서에 예전 "미정" 값이 그대로
                      // 남아있으면, 다음에 견적서를 열 때 "미정" 체크가
                      // 켜진 채로 복원돼서 날짜칸이 도로 비워짐(이번
                      // 버그의 진짜 발생 지점). 날짜를 실제로 입력하는
                      // 경우에만 그 tbd도 함께 꺼줌.
                      if (newVal) {
                        var estTbdField = item.key === 'installDate' ? 'install_date_tbd' : 'measure_date_tbd';
                        patchBody[estTbdField] = false;
                      }
                      patchXhr.send(JSON.stringify(patchBody));
                    }
                  } catch (eFind) {}
                };
                findXhr.send();
              } catch (eOuter) {}
            }
          } else {
            showToast(item.label + '이 저장됐습니다');
          }
          valueDiv.textContent = newVal || '—';
          valueDiv.style.color = newVal ? 'var(--dark)' : 'var(--light)';
        });
      });
    }
    box.className = 'dt-date';
    dateGrid.appendChild(box);
  });
  var dateSlot = document.getElementById('detail-date-slot');
  (dateSlot || infoSec).appendChild(dateGrid);
  body.appendChild(infoSec);

}

function renderDetailBottomButtons(c, isMaster, body) {
  var bottomBtns = [btn('flex:2;padding:11px;background:var(--dark);color:#fff;border:none;font-size:12px;font-weight:500;font-family:inherit;cursor:pointer;border-radius:12px;letter-spacing:0.2px', '닫기', closeDetail)];
  // 2026-08-27(선혜님 지시 - "실장도 삭제 권한 줘야 할 것 같아") →
  // 2026-08-28(선혜님 지시 - "삭제하면 보관처리 하지마", "실장도 완전삭제"):
  // 이제 "삭제"는 항상 완전삭제이므로, 앞으로는 이 isSoftDeleted 분기 자체를
  // 새로 만들 일이 없음(예전에 이미 보관 처리됐던 레거시 데이터만 여기 걸림).
  // 그런 레거시 건에 대해서도 마스터+본인담당실장 둘 다 완전삭제/복구
  // 가능하게 일관되게 맞춤.
  var canActOnThis = isMaster || (typeof currentUser !== 'undefined' && currentUser && currentUser.role === 'staff' && (c.staffName||'마스터') === currentUser.name);
  if (isSoftDeleted(c)) {
    if (canActOnThis) {
      var restoreBtn = btn('flex:1;padding:11px;background:#fff;border:1px solid var(--dark);font-size:12px;font-family:inherit;cursor:pointer;color:var(--dark);font-weight:500;border-radius:12px', '복구', function(){ restoreCustomer(c.clientName, c.id); });
      restoreBtn.classList.add('dah-ic', 'dah-ic-undo');
      bottomBtns.unshift(restoreBtn);
      bottomBtns.unshift(btn('flex:1;padding:11px;background:#fff;border:1px solid #CCCAC8;font-size:12px;font-family:inherit;cursor:pointer;color:#625D57;font-weight:500;border-radius:8px', '완전 삭제', function(){ permanentlyDeleteCustomer(c); }));
    }
  } else {
    bottomBtns.unshift(btn('flex:1;padding:11px;background:#fff;border:1px solid var(--border);font-size:12px;font-family:inherit;cursor:pointer;color:var(--dark);border-radius:12px', '삭제', deleteCustomer));
  }
  var foot = div('display:flex;gap:var(--sp-2)', bottomBtns);
  foot.className = 'dt-foot';
  body.appendChild(foot);

}

function closeDetail() {
  document.getElementById('detail-overlay').className = 'overlay';
  currentDetailName = null;
  currentDetailId = null;
  // 2026-09-13: 화면을 닫으면 "나 지금 보고 있음" 상태도 같이 정리 -
  // 안 그러면 화면을 닫은 뒤에도 계속 "누가 보고 있다"고 잘못 표시됨.
  if (typeof leaveCustomerPresence === 'function') leaveCustomerPresence();
}

function changeStage(stage) {
  var arr = loadCustomers();
  var target = findCurrentDetailCustomer(arr);
  if (!target) return;
  if (currentUser && currentUser.role === 'staff') {
    if ((target.staffName||'마스터') !== currentUser.name) { alert('본인 담당 고객만 단계를 변경할 수 있습니다.'); return; }
  }
  // 2026-12-08(N-264, 선혜님 '시공완료를 눌러도 잘 안 바뀜 여러 번 해야 함'): 이미 그 단계면 다시 보내지 않고 안내만(눌러도 반응이 없어 여러 번 누르면 같은 요청이 계속 나갔음)
  if (target.stage === stage) { if (typeof showToast === 'function') showToast('이미 "' + stage + '" 단계예요'); return; }
  // 2026-08-05: 옛 이름 '완료' 잔여참조 수정 — 실제 값은 '시공완료'라 이 확인창이 영원히 안 뜨고 있었음
  if (stage === '시공완료') { if (!confirm(currentDetailName + ' 고객을 "시공 완료"로 변경할까요?')) return; }
  var _t0 = Date.now();
  var fromStage = target.stage;
  target.stage = stage;
  // 2026-08-10: 확정일 기록 - "확정견적" 단계로 처음 전환될 때만 기록(이미
  // confirmDate가 있으면 덮어쓰지 않음 - 나중에 단계를 왔다갔다해도 최초
  // 확정일 유지). 엑셀 다운로드에 확정일 컬럼 추가하면서 필요해진 필드.
  if (stage === '확정견적' && !target.confirmDate) {
    target.confirmDate = todayStr();
  }
  saveCustomers(arr);
  if (typeof logEvent === 'function') logEvent('stage_change', { from: fromStage, to: stage, customerId: target.id, customerName: target.clientName });
  // 2026-10-08: 단계만 바뀌므로 단계(와 확정일)만 서버로 보냄 - 고객 전체를 통째로 보내면 낡은 값(계약금 등)이 서버를 덮어쓰거나 "동시저장충돌"로 실패함(patchCustomerFieldsToDb 설명 참고).
  var stageFields = { stage: stage };
  if (stage === '확정견적' && target.confirmDate) stageFields.confirm_date = target.confirmDate;
  // 2026-12-08(N-264): 서버로 보내는 일을 화면 다시 그리기보다 '먼저' 시작한다. 12-08 13:50 운영 요청 기록에서 '누른 뒤 약 4초 뒤에야' 저장 요청이 나갔고(세 번 모두 4초 간격),
  // 화면 다시 그리기(renderHome+openDetail)가 먼저 돌며 화면이 멈춰 있던 것으로 보임(관찰형 추정 — 같은 멈춤은 제 환경에서 재현 못 함). 그래서 요청을 먼저 보내고, 화면 갱신은 한 박자 뒤로 미룬다.
  if (typeof showToast === 'function') showToast('"' + stage + '"으로 변경 중…');
  patchStageGuarded(target, fromStage, stageFields, function(err){
    if (err && err.stageConflict) { renderHome(true); openDetail(currentDetailName, target.id); return; }
    showToast(err ? ('⚠️ "' + stage + '"으로 변경(로컬만) — 서버 재시도 대기중') : ('"' + stage + '"으로 변경됐습니다'));
  });
  setTimeout(function () {
    renderHome(true); openDetail(currentDetailName, target.id);
    var _ms = Date.now() - _t0;
    // 화면 갱신이 1.5초 넘게 걸리면 기록(멈춘 것처럼 느껴지는 원인을 숫자로 확인하기 위함)
    if (_ms > 1500 && typeof reportClientError === 'function') { try { reportClientError('단계 변경 화면 갱신 느림', null, { ms: _ms, stage: stage, customerId: target.id }); } catch (eR) { /* 기록 실패는 무시 */ } }
  }, 0);
}

// 2026-08-28(선혜님 지시 — "삭제하면 보관처리 하지마"): 예전엔 이 함수가
// 보관처리(is_archived=true)를 했었는데, 그게 나중에 "이미 등록된 고객"
// 오판 등 계속 혼란을 만들어서, 이제 "삭제"는 항상 완전삭제로 감. 별도
// 로직을 여기 다시 짜지 않고 permanentlyDeleteCustomer를 그대로 재사용함
// (같은 개념이 두 곳에 따로 있으면 한쪽만 고치고 잊어버리는 실수가
// 오늘 하루 계속 반복됐음 - 체크리스트 24번).
function deleteCustomer() {
  var arr = loadCustomers();
  var target = findCurrentDetailCustomer(arr);
  if (!target) { if (typeof showToast === 'function') showToast('고객 정보를 찾을 수 없어요'); return; }
  permanentlyDeleteCustomer(target);
}

// 2026-08-05: 진짜 완전 삭제 — 이중 확인(경고 문구 + 이름 재확인)을 거쳐야
// 실행됨. 되돌릴 방법이 전혀 없음.
//
// 2026-08-28(선혜님 지시 — "삭제하면 보관처리 하지마 그러면 자꾸 이런
// 헷갈리거나 중복되는 일이 생기는거 같아", 시험로 사례로 확인됨): 보관처리
// (소프트삭제)가 나중에 "이미 등록된 고객"으로 잘못 잡히는 등 계속 혼란을
// 만들어서, 이제 "삭제"는 항상 이 완전삭제 함수 하나로 통일함(deleteCustomer는
// 이 함수를 그대로 재사용 - 같은 로직을 두 번 안 짜기 위함, 체크리스트 24번).
// 마스터는 항상 가능, 실장은 본인 담당 고객만 가능(일관성 우선으로 선혜님
// 확인) - DB RLS(customers_delete)도 함께 확장해뒀음.
function permanentlyDeleteCustomer(c) {
  var isMasterHere = isMasterUser(); // 주의: 지역변수 이름을 isMasterUser로 쓰면 같은 이름의 함수를 가려서 TypeError(2026-10-15 사고)
  var isOwnStaffCustomer = typeof currentUser !== 'undefined' && currentUser && currentUser.role === 'staff' &&
    c && (c.staffName || '마스터') === currentUser.name;
  if (!isMasterHere && !isOwnStaffCustomer) {
    if (typeof showToast === 'function') showToast('본인 담당 고객만 삭제할 수 있어요');
    return;
  }
  var name = c.clientName || '고객';
  if (!confirm(name + '님 정보를 삭제할까요?\n\n이 작업은 절대 되돌릴 수 없어요. 견적서·결제기록 등 모든 정보가 완전히 사라져요.')) return;
  var typed = prompt('정말 삭제하려면 고객명을 정확히 입력해주세요: "' + name + '"');
  if (typed !== name) { showToast('입력한 이름이 정확하지 않아 취소됐어요'); return; }
  permanentlyDeleteCustomerFromDb(c, function(err) {
    if (err) {
      // N-113: 한 번에 처리하는 함수가 막은 경우엔 '아무것도 지워지지 않았다'고 정확히 알림(반쪽 삭제 없음)
      var et = String((err && err.text) || '');
      if (err && err.atomic && /dah_purchase_orders|23503|foreign key/.test(et)) showToast('발주 기록이 있어 지울 수 없어요. 발주를 먼저 정리해 주세요 (아무것도 지워지지 않았어요)');
      else if (err && err.atomic && (err.status === 403 || /42501|권한|이미 삭제/.test(et))) showToast('삭제 권한이 없거나 이미 삭제된 고객이에요 (아무것도 지워지지 않았어요)');
      else showToast('삭제 실패 — 다시 시도해주세요');
      return;
    }
    var arr = loadCustomers().filter(function(x){ return String(x.id) !== String(c.id); });
    saveCustomers(arr);
    showToast(name + '님 정보가 완전히 삭제됐습니다');
    closeDetail(); renderHome(true);
  });
}

function restoreCustomer(clientName, id) {
  if (!confirm((clientName||'고객') + ' 정보를 복구할까요?')) return;
  var arr = loadCustomers();
  var target = id ? arr.find(function(c) { return String(c.id) === String(id); }) : arr.find(function(c) { return c.clientName === clientName; });
  // 전수표 T-14: 대상을 못 찾았는데 이름만으로 서버에 보내면 같은 이름의 다른 고객까지 복구될 수 있음 → 중단.
  // 또 서버 저장 결과를 확인하지 않고 "복구됐습니다"라고 알리던 문제 → 성공했을 때만 알림·화면 반영.
  if (!target || !target.id) { showToast('⚠️ 복구할 고객을 정확히 찾지 못해 중단했습니다. 새로고침 후 다시 시도해 주세요'); return; }
  restoreCustomerFromDb(target, function(err) {
    if (err) { showToast('⚠️ 복구가 서버에 저장되지 않았습니다 - 잠시 후 다시 시도해 주세요'); return; }
    target.is_archived = false;
    saveCustomers(arr);
    showToast(clientName + ' 정보가 복구됐습니다');
    closeDetail();
    if (typeof renderSearch === 'function') renderSearch();
  });
}

var editingCustomerName = null;
var editingCustomerId = null;
