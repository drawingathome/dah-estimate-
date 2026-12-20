/* ══════════════════════════════════════════════════
   견적서 탭(가견적/확정견적 목록) 렌더링
   ══════════════════════════════════════════════════
   dash-render.js에서 분리됨 (2026-07-17).
   2026-08-06: "보관함" 개념을 고객목록에서 이쪽(견적서)으로 이동함.
   고객목록은 항상 전원 표시하고, 대신 견적서 목록을 진행중/시공완료 보관함/
   계약 안한 보관함/전체로 나눠서 볼 수 있게 함(선혜님 지시). */

var _estArchiveFilter = 'active'; // 'active' | 'completed_archive' | 'rejected_archive' | 'all'

function setEstArchiveFilter(f) {
  _estArchiveFilter = f;
  document.querySelectorAll('.est-archive-filter-btn').forEach(function(b){
    b.classList.toggle('on', b.getAttribute('data-filter') === f);
  });
  renderEstList();
}

function renderEstList() {
  var body = document.getElementById('est-list-body');
  var cntEl = document.getElementById('est-list-count');
  if (!body) return;
  body.innerHTML = '';

  var all = [];
  try { all = JSON.parse(localStorage.getItem('dah_saved') || '[]'); } catch(e) {}
  // 스태프 권한 필터 (2026-08-04 추가) — 다른 화면엔 있는데 견적서 목록만
  // 빠져있어서, 스태프 계정에도 다른 담당자 견적서까지 다 보이던 권한 누락
  // 2026-09-15("의심되는 다른 오류나 버그는?!!!"로 재점검하다 발견): 이
  // 필터도 미배정 고객의 견적서를 걸러버려서, 직원 계정으로는 아직 아무도
  // 안 가져간 신규 고객의 가견적서를 견적서 목록에서 못 찾는 문제가 있었음
  // - 다른 화면들과 동일하게 공용함수로 미배정만 예외 처리.
  all = filterForStaffWithUnassigned(all, currentUser);

  // 2026-08-06: 이 견적서와 연결된 고객의 실제 단계(시공완료 여부)를 알아야
  // "시공완료 보관함"을 판단할 수 있어서, 고객 배열과 매칭해둠(id 우선, 이름 폴백)
  var customersArr = (typeof loadCustomers === 'function') ? loadCustomers() : [];
  var custById = {}; var custByName = {};
  customersArr.forEach(function(c){ if (c.id) custById[c.id] = c; if (c.clientName) custByName[c.clientName] = c; });
  function linkedCustomer(e) { return (e.clientId && custById[e.clientId]) || custByName[e.clientName] || null; }
  function isInstallDone(e) { var c = linkedCustomer(e); return !!(c && c.stage === '시공완료'); }
  function isRejected(e) {
    // 2026-08-24(선혜님 발견 — "견적서 목록 총 0건" 재현됨): 이 함수가
    // "확정 안 됨" 전부를 "미계약(거절)"으로 취급하고 있어서, 정상적으로
    // 진행 중인 가견적(pending)까지 전부 미계약 보관함으로 잘못 분류되고
    // 있었음. 그 결과 "진행중" 탭 필터(isRejected가 아닌 것만)에서 정상
    // 가견적들이 통째로 사라져 "0건"으로 보이는 게 실제 재현됨(테스트 데이터로
    // 직접 확인). contractStatus는 'pending'/'contracted'/'rejected' 세
    // 값을 명시적으로 구분해서 쓰고 있으므로(dash-customer-detail.js에서도
    // 동일하게 3분류 사용), '미계약'이라고 명시적으로 표시된 것만 걸러야 함.
    var cs = e.contractStatus || (e.status === 'final' ? 'contracted' : 'pending');
    return cs === 'rejected' && !isInstallDone(e);
  }

  if (_estArchiveFilter === 'completed_archive') all = all.filter(isInstallDone);
  else if (_estArchiveFilter === 'rejected_archive') all = all.filter(isRejected);
  else if (_estArchiveFilter === 'active') all = all.filter(function(e){ return !isInstallDone(e) && !isRejected(e); });
  // 'all'이면 필터 없음
  // 2026-08-24(선혜님 발견 — 견적서 목록에 삭제 기능 자체가 없던 문제):
  // archiveEstimate()는 이미 있었는데(customer-detail 화면 전용) 이 목록에는
  // 연결이 안 돼 있었고, 심지어 여기선 isArchived 필터조차 없어서 보관 처리를
  // 해도 이 화면에선 안 사라졌음. 삭제(보관) 버튼을 추가하면서 필터도 같이 적용.
  all = all.filter(function(e){ return !e.isArchived; });

  var q = (document.getElementById('est-search')?.value || '').trim();
  var list = q
    ? all.filter(function(e){ return (e.clientName||'').indexOf(q)>=0 || (e.no||'').indexOf(q)>=0; })
    : all;

  if (cntEl) cntEl.textContent = '총 ' + list.length + '건';

  var STATUS_KO = {ga:'가견적서', final:'최종견적서'};

  if (list.length === 0) {
    body.innerHTML = '<div class="empty-state"><span class="empty-state-emoji">📋</span><div class="empty-state-title">저장된 견적서가 없습니다</div><div class="empty-state-desc">견적서 앱에서 견적서를 작성하고 저장하면 여기에 표시됩니다</div></div>';
    return;
  }

  var card = el('div', {class:'card'});
  var hd = el('div', {class:'card-head'});
  var hdRow = el('div', {class:'card-head-row'});
  var lbl = el('span', {class:'card-title'}); lbl.textContent = '견적서 목록';
  var cnt = el('span', {class:'card-count'}); cnt.textContent = list.length + '건';
  hdRow.appendChild(lbl); hdRow.appendChild(cnt);
  hd.appendChild(hdRow); card.appendChild(hd);

  list.forEach(function(e, i) {
    var isLast = i === list.length - 1;
    // 2026-09-09(코드정리 중 발견 - 오늘 세 번째로 찾은 쌍둥이 함수):
    // renderDetailEstTabInner/renderEstimateHistory와 정확히 같은 문제
    // (계약상태 contract_status를 보여주고 있었는데, 이건 사람이 직접
    // 눌러야만 바뀌는 별도 필드라 실제 진행상황과 어긋나기 쉬움) - 이
    // 목록 화면에도 독립적으로 존재하고 있었음. 실제 현재단계로 통일.
    var isFinal = e.status === 'final';
    var currentStage = (typeof getCustomerCurrentStage === 'function') ? getCustomerCurrentStage(e.clientName, e.clientId) : '';

    var row = el('div', {class: 'est-list-item', style:
      'padding:12px 16px;border-bottom:' + (isLast?'none':'1px solid var(--border)') + ';' +
      'cursor:pointer;transition:background 0.12s'
    });
    row.addEventListener('mouseover', function(){ this.style.background='var(--ivory1)'; });
    row.addEventListener('mouseout',  function(){ this.style.background=''; });

    // 상단 행: 번호 + 유형 + 계약상태
    var top = el('div', {style:'display:flex;align-items:center;gap:6px;margin-bottom:6px'});

    var noSpan = el('span', {style:'font-size:12px;font-weight:700;color:var(--dark)'});
    noSpan.textContent = e.no || '—';

    var typeTag = el('span', {style:
      'font-size:12px;font-weight:700;padding:2px 6px;border-radius:6px;' +
      'background:' + (isFinal?'var(--dark)':'#F5F2EE') + ';' +
      'color:' + (isFinal?'#fff':'var(--sub)')
    });
    typeTag.textContent = STATUS_KO[e.status] || '가견적서';

    var csBadge = el('span', {style:
      'margin-left:auto;font-size:12px;font-weight:700;padding:2px 8px;border-radius:6px;' +
      'background:#F5F2EE;color:' + (typeof stageColorFor === 'function' ? stageColorFor(currentStage) : 'var(--sub)')
    });
    csBadge.textContent = currentStage || '—';

    top.appendChild(noSpan); top.appendChild(typeTag);
    if (e.custType === 'rebuy') {
      var rebuyTag = el('span', {style:
        'font-size:12px;font-weight:700;padding:2px 6px;border-radius:6px;' +
        'background:#FFF3EE;color:var(--orange)'
      });
      rebuyTag.textContent = '재구매';
      top.appendChild(rebuyTag);
    }
    if (e.custType === 'as' && e.asFeeType === 'paid') {
      var paidAsTag = el('span', {style:
        'font-size:12px;font-weight:700;padding:2px 6px;border-radius:6px;' +
        'background:#FDECEA;color:#C0392B'
      });
      paidAsTag.textContent = '유상 AS';
      top.appendChild(paidAsTag);
    }
    top.appendChild(csBadge);

    // 2026-08-24: 목록에서 바로 삭제(보관처리) 가능하게 — 고객 연결이 없는
    // 견적(client_id가 비어있어 고객상세로 진입 자체가 안 되는 테스트/오류
    // 데이터 등)도 지울 방법이 있어야 해서 추가.
    var delBtn = el('button', {type:'button', title:'삭제', style:
      'margin-left:6px;flex-shrink:0;width:22px;height:22px;border:none;background:transparent;' +
      'color:var(--sub);font-size:13px;cursor:pointer;border-radius:6px;line-height:1'
    });
    delBtn.textContent = '🗑';
    delBtn.addEventListener('mouseover', function(){ this.style.background='#FDECEA'; this.style.color='#C0392B'; });
    delBtn.addEventListener('mouseout',  function(){ this.style.background='transparent'; this.style.color='var(--sub)'; });
    delBtn.addEventListener('click', function(ev){
      ev.stopPropagation(); // row 클릭(고객상세 이동)으로 안 번지게
      var label = (e.clientName || '이름없음') + ' · ' + (Number(e.price)||0).toLocaleString() + '원';
      confirmEstimateDelete(e.id, e.clientId, label, function(){
      archiveEstimate(e, function(err){
        renderEstList();
        // 2026-08-25(선혜님 발견 — "오지은 실장으로 삭제가 안 된다"): 서버가
        // 실제로 거부해도(권한 불일치 등) 확인 없이 무조건 "삭제했어요"라고
        // 뜨고 있었음 — 아까 sbXHR에 넣은 실패감지가 무색해지고 있었음.
        if (err) showToast('⚠️ 삭제가 서버에 반영되지 않았어요' + (err.zeroRows ? '(권한 문제일 수 있어요)' : '') + ' — 새로고침해서 확인해주세요');
        else showToast(estDeleteDoneText());
      });
      });
    });
    top.appendChild(delBtn);

    // 중간 행: 고객명 + 금액
    var mid = el('div', {style:'display:flex;align-items:center;justify-content:space-between;margin-bottom:var(--sp-1)'});
    var nameEl = el('span', {style:'font-size:12px;font-weight:700;color:var(--dark);display:flex;align-items:center;gap:5px'});
    // 2026-08-28(선혜님 지시 — 담당자 구분 표시): 칸반과 동일한 공용 뱃지
    // 재사용(체크리스트 24번 - 같은 표시를 여러 화면에 따로 안 짜기 위함).
    nameEl.innerHTML = (typeof renderStaffBadge === 'function' ? renderStaffBadge(e.staffName, 15) : '') +
      '<span>' + escHtml(e.clientName || '—') + '</span>' +
      (typeof renderOrigStaffTag === 'function' ? renderOrigStaffTag({ id: e.clientId || ((linkedCustomer(e) || {}).id), staffName: e.staffName }) : '');
    var priceEl = el('span', {style:'font-size:11px;font-weight:800;color:var(--dark);letter-spacing:-0.5px'});
    priceEl.textContent = (Number(e.price)||0).toLocaleString() + '원';
    mid.appendChild(nameEl); mid.appendChild(priceEl);

    // 하단 행: 총 품목 개수 + 날짜 (공간/원단 상세는 대부분 집 전체 시공이라 나열해도 의미 없어서 제거)
    var bot = el('div', {style:'font-size:11px;color:var(--sub);display:flex;gap:var(--sp-2);flex-wrap:wrap'});
    var itemCount = Number(e.itemCount) || 0;
    if (itemCount > 0) { var s1=el('span'); s1.textContent='총 '+itemCount+'개 품목'; bot.appendChild(s1); }
    var dateStr = e.savedAt ? e.savedAt.slice(0,10) : (e.date||'');
    if (dateStr) { var s3=el('span',{style:'margin-left:auto'}); s3.textContent=dateStr; bot.appendChild(s3); }

    // 2026-11-12(N-162): 입금은 끝났는데 '잔금결제'에 머무는 이유(안 끝난 발주)를 한 줄로 보여 준다 — 이유를 모르면 오류로 보임.
    var waitNote = null;
    if (currentStage === '잔금결제' && typeof getOrderWaitLabels === 'function') {
      try {
        var waitCust = loadCustomers().find(function(x){ return e.clientId ? x.id === e.clientId : x.clientName === e.clientName; });
        var waitLabels = getOrderWaitLabels(waitCust);
        // 2026-12-20(N-390): 배송 전용은 시공일 대신 '발송 처리(단계 직접 이동)'를 기다림
        if (waitCust && typeof isDeliveryOnlyCustomer === 'function' && isDeliveryOnlyCustomer(waitCust)) {
          waitNote = el('div', {class:'est-wait-note', style:'font-size:11px;color:var(--terra);margin-top:4px;line-height:1.4'});
          waitNote.textContent = '입금은 완료 · 발송 처리 대기: 발송하면 고객 단계를 ' + getDisplayStageLabel(waitCust, '시공준비중') + ' → ' + getDisplayStageLabel(waitCust, '시공완료') + '로 직접 옮겨 주세요';
        } else if (waitLabels.length > 0) {
          waitNote = el('div', {class:'est-wait-note', style:'font-size:11px;color:var(--terra);margin-top:4px;line-height:1.4'});
          waitNote.textContent = '입금은 완료 · 시공준비중 대기: ' + waitLabels.join(', ');
        }
      } catch(eWait) {}
    }
    row.appendChild(top); row.appendChild(mid); row.appendChild(bot);
    if (waitNote) row.appendChild(waitNote);

    // 2026-08-10: 견적서의 "내부 메모"(현장 참고용, 예: 이사 날짜)가 저장은
    // 되는데 목록 어디에서도 다시 안 보이던 문제 - 선혜님 요청으로 추가.
    if (e.memo && e.memo.trim()) {
      var memoRow = el('div', {style:
        'font-size:11px;color:var(--terra);background:#FFF8F3;border-radius:6px;' +
        'padding:5px 8px;margin-top:6px;line-height:1.4'
      });
      memoRow.textContent = '📝 ' + e.memo.trim();
      row.appendChild(memoRow);
    }

    // 2026-08-29(선혜님 지시 - "견적서목록/고객상세의 이력탭에 버튼으로
    // 다시 붙이기"): 저장된 lineItems로 발주서/실측·시공 의뢰서를 다시
    // 만드는 기능 복원. 목록 화면이라 공간이 좁아 작은 아이콘 버튼으로.
    if (e.lineItems && e.lineItems.length > 0) {
      var reGenRow = el('div', {style:'display:flex;gap:5px;margin-top:6px'});
      var mkMiniBtn = function(label, fn) {
        var b = el('button', {style:'flex:1;padding:6px 0;background:#fff;border:1px solid var(--border);border-radius:8px;font-size:10px;font-weight:700;color:var(--sub);font-family:inherit;cursor:pointer'});
        b.textContent = label;
        b.addEventListener('click', function(ev){ ev.stopPropagation(); fn(); });
        return b;
      };
      reGenRow.appendChild(mkMiniBtn('📋 발주서', function(){ showVendorOrderFromEstimate(e); }));
      reGenRow.appendChild(mkMiniBtn('📐 실측', function(){ showRequestFromEstimate('measure', e); }));
      reGenRow.appendChild(mkMiniBtn('🔧 시공', function(){ showRequestFromEstimate('install', e); }));
      row.appendChild(reGenRow);
    }

    // 클릭 시 고객 상세 (이력 탭에 카카오복사/견적서앱 액션이 이미 있어 여기선 중복 버튼 생략)
    (function(entry){ row.addEventListener('click', function(ev){
      if (ev.target.closest('button')) return; // 삭제/계약상태 버튼 클릭은 여기로 안 번지게
      if (!entry.clientName) return;
      // 2026-08-25(선혜님 발견 — 시험아님 사례): 견적서 앱에서 고객명을
      // 직접 타이핑만 하고 저장하면(고객 등록/불러오기를 안 거치면) 그
      // 견적이 어떤 고객 레코드와도 연결이 안 된 채(client_id 없이) 저장됨.
      // 그런 견적을 목록에서 클릭하면 openDetail이 그 이름의 고객을 찾다가
      // 실패해서 그냥 오류만 뜨고 끝났음 — "고객으로 등록할까요?"로 안내해서
      // 그 자리에서 바로 등록하고 이어갈 수 있게 함.
      if (!entry.clientId) {
        if (confirm('"' + entry.clientName + '" 님은 아직 고객으로 등록이 안 됐어요.\n지금 고객으로 등록하고 이 견적과 연결할까요?')) {
          // 2026-08-29(선혜님 지시 - "다른 누락된거는 없니?"로 발견): confirm()은
          // blocking이라 클릭 자체가 중복 실행되긴 어렵지만, 사용자가 이 확인창을
          // 실수로 여러 번 "확인"하면(예: 응답이 느려서 다시 클릭 후 또 confirm이
          // 뜬 경우) 같은 견적에 대해 고객이 중복 생성될 수 있음 - 진행중 플래그로 방지.
          if (entry._registeringAsCustomer) return;
          entry._registeringAsCustomer = true;
          // 2026-08-25(선혜님 발견 — "고객 등록할지 물어보지만 실패하는데??"):
          // 담당자(staff_name)를 안 넣어서 기본값('선혜')으로 들어가고 있었음.
          // 최근 적용된 보안규칙(RLS) 때문에 직원 계정은 "내 담당 고객"만
          // 볼 수 있어서, 방금 본인이 만든 고객인데도 담당자가 자기 이름이
          // 아니면 못 보고 그 직후 이어지는 화면이동이 실패한 것처럼 보였음.
          var staffName3 = (typeof currentUser !== 'undefined' && currentUser && currentUser.role === 'staff') ? currentUser.name : '마스터';
          var payload = { client_name: entry.clientName, phone: entry.phone || null, stage: '가견적', price: entry.price || 0, staff_name: staffName3 };
          // 2026-10-25 전수표 T-09: 고객은 만들어졌는데 견적 연결(PATCH)이 실패하면, 다시 눌렀을 때 고객이 또 만들어져 중복되던 문제.
          // 만든 고객 번호를 기억해 두었다가 다시 누르면 고객 생성은 건너뛰고 연결만 재시도한다.
          function linkAndOpen(newId) {
            entry._registeringAsCustomer = true;
            sbXHR('PATCH', 'estimates?id=eq.' + entry.id, { client_id: newId }, function(err){
              entry._registeringAsCustomer = false;
              if (err) { showToast('⚠️ 고객은 등록됐지만 이 견적과 연결이 안 됐어요 — 같은 버튼을 다시 누르면 연결만 다시 시도해요'); return; }
              entry.clientId = newId;
              try {
                var arr = JSON.parse(localStorage.getItem('dah_saved')||'[]');
                var idx = arr.findIndex(function(x){ return x.id === entry.id; });
                if (idx>=0) { arr[idx].clientId = newId; localStorage.setItem('dah_saved', JSON.stringify(arr)); }
              } catch(ex){}
              showToast('고객으로 등록했어요');
              openDetail(entry.clientName, newId, 'est');
            });
          }
          // 목록을 다시 그려도(화면 이동 후 복귀) 기억하도록 화면 단위 표에 보관. 같은 이름+전화번호의 등록 고객이 이미 있어도 새로 만들지 않고 연결만 한다.
          /** @type {any} */ (window)._estCreatedCustomerByEstId = /** @type {any} */ (window)._estCreatedCustomerByEstId || {};
          var knownId = /** @type {any} */ (window)._estCreatedCustomerByEstId[entry.id];
          if (!knownId && entry.phone) {
            try {
              var same = (typeof loadCustomers === 'function' ? loadCustomers() : []).filter(function(c){ return !c.is_archived && c.stage !== '시공완료' && c.clientName === entry.clientName && c.phone && c.phone === entry.phone; }); // 2026-11-28 N-227: 시공완료 고객은 이름+번호로 고르지 않음(재구매는 새 고객 줄, 11-19 규칙 ②)
              if (same.length === 1) knownId = same[0].id;
            } catch (eSame) { /* 조회 실패는 새로 만드는 기존 흐름으로 */ }
          }
          if (knownId) { linkAndOpen(knownId); return; }
          // 2026-11-19(N-185①, N-186 규칙): 이 기기 목록에 없어도 서버에 같은 연락처 고객(다른 담당자·시공완료 포함)이 있을 수 있음 →
          // 진행 중인 같은 고객이면 새로 만들지 않고 막음(임현정형), 시공완료 고객이면 알림+확인 뒤 새 건(소지선형), 이름이 다르면 가족 확인.
          // v2 함수(단계 포함) → 없으면(404) 이름 포함 옛 함수 → 번호만 옛 함수. 확인 실패 시 본인에게 물어봄.
          function createCustomerNow() {
            sbXHR('POST', 'customers', payload, function(err, rows){
              entry._registeringAsCustomer = false;
              if (err && (err.status === 409 || /23505|duplicate key/i.test(String(err.text || '')))) { showToast('⚠️ 같은 번호·이름의 진행 중 고객이 이미 있어요 — 고객 목록에서 확인해주세요'); return; }
              if (err || !rows || !rows[0]) { showToast('고객 등록 실패 — 다시 시도해주세요'); return; }
              /** @type {any} */ (window)._estCreatedCustomerByEstId[entry.id] = rows[0].id;
              linkAndOpen(rows[0].id);
            });
          }
          var phoneDigits = String(entry.phone || '').replace(/\D/g, '');
          if (phoneDigits && typeof sbXHR === 'function') {
            var askDup = function (level, done) {
              var fn = level === 0 ? 'check_phone_duplicate_v2' : 'check_phone_duplicate';
              var body = level <= 1 ? { phone_input: entry.phone, name_input: entry.clientName } : { phone_input: entry.phone };
              sbXHR('POST', 'rpc/' + fn, body, function (e, r) {
                if (e && level < 2 && /404|PGRST202/.test(String((e && (e.status || e.message || e.text)) || '') + JSON.stringify(e || ''))) { askDup(level + 1, done); return; }
                done(e, r);
              });
            };
            askDup(0, function (dupErr, dupRows) {
              if (dupErr) {
                if (!confirm('같은 연락처 고객이 이미 있는지 서버에서 확인하지 못했어요.\n그래도 새 고객으로 등록할까요? (이미 있는 고객이면 중복이 생길 수 있어요)')) { entry._registeringAsCustomer = false; return; }
                createCustomerNow(); return;
              }
              var hit = (Array.isArray(dupRows) && dupRows[0] && dupRows[0].exists_flag) ? dupRows[0] : null;
              if (!hit) { createCustomerNow(); return; }
              var owner = hit.staff_name || '다른 담당자';
              if (typeof hit.same_name === 'boolean' && hit.same_name === false) {
                if (!confirm('같은 연락처(' + entry.phone + ')로 이미 ' + owner + ' 담당 고객이 등록돼 있어요. 그런데 등록된 이름이 "' + entry.clientName + '"님과 달라요.\n가족이거나 같은 번호를 쓰는 다른 분일 수 있어요.\n\n"' + entry.clientName + '"님을 별도의 새 고객으로 등록할까요?\n(같은 분이라면 \'취소\'를 누르고 ' + owner + '에게 확인하세요)')) { entry._registeringAsCustomer = false; return; }
                createCustomerNow(); return;
              }
              if (hit.in_progress === false) {
                if (!confirm('"' + entry.clientName + '"(' + entry.phone + ') 고객은 이미 ' + owner + ' 담당으로 등록돼 있어요(이전에 시공한 고객이에요).\n\n같은 분의 재구매라면 [확인]을 눌러 새 건으로 등록하세요.\n지금 진행 중인 같은 고객이라면 [취소]하고 ' + owner + '에게 확인하세요.')) { entry._registeringAsCustomer = false; return; }
                createCustomerNow(); return;
              }
              entry._registeringAsCustomer = false;
              alert('"' + entry.clientName + '"(' + entry.phone + ') 고객은 이미 ' + owner + ' 담당으로 등록돼 있어요.\n새로 또 만들면 같은 고객이 둘이 되므로 등록하지 않았어요. 담당자에게 확인하거나 마스터에게 담당 변경을 요청해 주세요.');
            });
            return;
          }
          createCustomerNow();
          return;
        }
        return;
      }
      openDetail(entry.clientName, entry.clientId, 'est');
    }); })(e);

    card.appendChild(row);
  });

  body.appendChild(card);
}

