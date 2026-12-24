/* ══════════════════════════════════════════════════
   DAH 견적서 앱 — 폼 상태/타입 제어
   가견적↔최종견적 전환, 고객유형(신규/재구매/AS) 전환,
   AS비용 표시, 내부정보 접기/펼치기, 공간선택 팝업, 전화번호 포맷.
   ══════════════════════════════════════════════════ */

function setStatus(s, isRestoring) {
  var prev = currentTab;
  currentTab = s;
  ['ga','final'].forEach(function(t){
    document.getElementById('status-'+t).className = 'est-status-btn'+(t===s?' on':'');
  });
  var titles = {ga:'가견적서', final:'최종 견적서'};
  document.getElementById('hd-title').textContent = titles[s];
  
  // 2026-08-29(선혜님 지적 - "확정견적서를 눌러도 왜 계속 다시 가견적서로
  // 돌아가니"로 발견, 수정 중 추가 발견): 견적서를 "열어서 수정"할 때
  // 저장된 확정상태를 복원하려고 이 함수를 부르면, 로드 직후 currentTab이
  // 항상 초기값('ga')이라 아래 "가견적→확정 전환" 로직이 실수로 함께
  // 실행됨 - "지금 막 전환하는 것"으로 오인해 부적절한 안내 토스트가
  // 뜨고, 고객명이 비어있는 특정 상황에선 localStorage의 다른 가견적
  // 항목으로 고객정보를 덮어쓸 위험까지 있었음. isRestoring=true로
  // 부르면 이 전환 로직 전체를 건너뛰고 상태표시만 조용히 갱신함.
  // 2026-09-08(선혜님 지적 - "김 은 고객님꺼 확정하고 최종견적서
  // 눌렀는데 다시 누르니 가견적서가 뜨네" → 실제 DB 데이터와 재현
  // 테스트로 근본원인 확인): 이름이 비어있을 때 "로컬에 저장된 아무
  // 가견적 항목이나(entry, 완전히 다른 고객일 수도 있음)" 가져와서
  // 폼 전체를 덮어쓰는 로직이 있었음 - 이게 실행되면 그 항목의 상태
  // (대부분 'ga')까지 함께 화면에 반영되어, 방금 최종견적서로 바꿨는데
  // 곧바로 가견적서로 되돌아가는 것처럼 보였음. 이름이 화면에 아직
  // 안 채워진 특정 순간(로딩 타이밍 등)에 이 탭을 누르면 트리거됐던
  // 것으로 추정. "다른 고객 정보로 조용히 덮어쓰기"는 그 자체로 위험한
  // 부작용이라(대표님이 지금 작성 중인 내용이 사라짐), 자동 채우기 없이
  // 안내만 하도록 안전하게 변경.
  if(!isRestoring && prev==='ga' && s==='final'){
    var cName = document.getElementById('c-name')?.value?.trim();
    if(cName){
      showToast('가견적 내용 기반으로 최종견적서를 작성합니다 🙂');
    } else {
      showToast('고객명을 먼저 입력해주세요 🙂');
    }
  }
  triggerSumPulse();
  // 2026-10-20(선혜님 - 시험가 "최종견적서 누르고 프린트했는데 가견적이 나와, 몇 번째냐"): 기록(저장 영수증)상 최종견적서 탭만 켜고 확정 버튼은 한 번도
  // 안 눌렸던 것이 원인이었음. 탭은 화면 모양일 뿐 확정이 아니므로, 탭을 바꿀 때마다 확정 버튼 표시를 다시 그려 "아직 확정 안 됨"을 눈에 띄게 함.
  try { if (typeof renderConfirmBadge === 'function') renderConfirmBadge(); } catch (e) {}
}

var currentCustType = 'new';
function setCustType(type) {
  currentCustType = type;
  ['new','rebuy','as'].forEach(function(t){
    var btn = document.getElementById('type-'+t);
    if(btn) btn.className = 'cust-type-btn' + (t===type?' on':'');
  });
  
  var ctypeMap = {new:'신규', rebuy:'재구매', as:'AS'};
  var ctypeEl = document.getElementById('c-type');
  if(ctypeEl) ctypeEl.value = ctypeMap[type]||'신규';

  var curtainSec  = document.querySelector('.section:has(#curtain-table)') ||
                    document.getElementById('curtain-table')?.closest('.section');
  var summaryEl   = document.querySelector('.summary-section');
  var asForm      = document.getElementById('as-form-section');
  var regionRow   = document.querySelector('.region-row');

  if(type === 'as') {
    
    if(curtainSec) curtainSec.style.display = 'none';
    if(summaryEl)  summaryEl.style.display  = 'none';
    if(regionRow)  regionRow.style.display  = 'none';
    if(asForm)     asForm.style.display     = 'block';
  } else {
    
    if(curtainSec) curtainSec.style.display = '';
    if(summaryEl)  summaryEl.style.display  = '';
    if(regionRow)  regionRow.style.display  = '';
    if(asForm)     asForm.style.display     = 'none';

    if(type === 'rebuy') {
      
      setTimeout(openCustomerLoad, 150);
    }
  }
}

function setAsFee(radio) {
  var note = document.getElementById('as-fee-note');
  if(!note) return;
  note.textContent = radio.value === 'free' ? '무상 처리' : '유상 — 비용 별도 안내';
  note.style.color = radio.value === 'paid' ? '#282828' : '#B0A99F';
}

function toggleInternal(btn) {
  btn.classList.toggle('open');
  var box = btn.nextElementSibling;
  box.classList.toggle('open');
}

var _spaceTarget = null;
var SPACES = ['거실','안방','자녀방','서재','주방','욕실','기타'];

function toggleDateTbd(dateFieldId) {
  var dateInp = document.getElementById(dateFieldId);
  var tbdCb = document.getElementById(dateFieldId + '-tbd');
  if (!dateInp || !tbdCb) return;
  if (tbdCb.checked) {
    dateInp.value = '';
    dateInp.disabled = true;
  } else {
    dateInp.disabled = false;
  }
}

function openSpacePicker(inp) {
  _spaceTarget = inp;
  var rect = inp.getBoundingClientRect();
  var box = document.getElementById('space-picker-box');
  var top = rect.bottom + 4;
  var left = rect.left;
  if(top + 260 > window.innerHeight) top = rect.top - 260;
  if(left + 260 > window.innerWidth) left = window.innerWidth - 272;
  if(left < 8) left = 8;
  box.style.top = top+'px'; box.style.left = left+'px';
  document.getElementById('space-btns').innerHTML = SPACES.map(function(s){
    var on = inp.value === s ? ' on' : '';
    return '<button class="space-btn'+on+'" data-space="'+s+'" onclick="pickSpace(this)">'+s+'</button>';
  }).join('');
  // 2026-09-04: 이미 입력된 값이 고정 버튼 목록에 없는 직접입력 값이면
  // (예: "드레스룸"), 다시 열었을 때도 그 값이 보이도록 미리 채워둠 -
  // 프리셋 중 하나면 버튼 클릭이 명확하니 직접입력 칸은 비워둠.
  var customInp = document.getElementById('space-custom-input');
  if (customInp) customInp.value = (inp.value && SPACES.indexOf(inp.value) < 0) ? inp.value : '';
  document.getElementById('space-picker').style.display = 'block';
}

function pickCustomSpace() {
  var customInp = document.getElementById('space-custom-input');
  var val = customInp ? customInp.value.trim() : '';
  if (!val) return;
  if (_spaceTarget) { _spaceTarget.value = val; estSyncRailSpace(_spaceTarget); }
  document.getElementById('space-picker').style.display = 'none';
}

// 2026-12-07(N-252·N-253, 이윤정 견적서 '커튼은 3곳인데 레일·시공비는 4곳'): 커튼 줄의 공간을 바꿔도 그 커튼에 붙은 레일·레일시공비 줄의
// 위치 칸은 옛 공간으로 남았음 → 저장 뒤 다시 열면 위치 이름으로 짝을 맞추다 남는 줄이 '연결 없는 수동 줄'이 되고 커튼을 지워도 안 지워짐.
// 공간이 바뀌면 그 커튼 줄의 자동 레일 줄(autoUpdateRail)이 위치를 다시 쓰게 함.
function estSyncRailSpace(inp) {
  try {
    var tr = inp && inp.closest ? inp.closest('tr') : null;
    if (tr && tr.parentNode && tr.parentNode.id === 'curtain-body' && typeof autoUpdateRail === 'function') autoUpdateRail(tr);
  } catch (e) { /* 위치 동기화 실패가 공간 선택 자체를 막지 않게 */ }
}

function pickSpace(btn) {
  if(_spaceTarget) { _spaceTarget.value = btn.dataset.space; estSyncRailSpace(_spaceTarget); }
  document.getElementById('space-picker').style.display = 'none';
}

function closeSpacePicker(e) {
  if(dahIsBackdropClick(e, document.getElementById('space-picker')))
    document.getElementById('space-picker').style.display = 'none';
}

// 2026-09-16(선혜님 - "링크 너가 나한테 준거잖아"): 핵심 로직은
// shared-common-utils.js의 formatPhoneDigits()로 옮김 - 이 함수는
// "엘리먼트를 받아서 직접 값을 바꾼다"는 견적서 앱만의 호출방식만
// 유지하는 얇은 래퍼.
function fmtPhone(el) {
  el.value = formatPhoneDigits(el.value.replace(/\D/g,''));
}

// 견적 확정: "이 견적 내용(사이즈/금액)이 더 이상 안 바뀐다"는 걸 명시하는 기능.
// 대시보드의 "계약상태"(가견적/계약됨/미계약)와는 별개 개념 —
// 계약상태는 "고객이 계약금을 냈는지", 이 확정은 "견적 세부내용이 확정됐는지"를 나타냄.
// (선혜님 워크플로우: 실측 후 확정견적서를 고객과 조율 → 더 안 바뀌면 [확정] 클릭)
// 2026-09-15: 이 값은 이제 window._estEditState.estimateConfirmedAt로 통합
// 관리됨(est-save.js에서 초기화) - 여기서 별도 선언하지 않음.
// 2026-09-08(선혜님 지적 - "확정이 되더라도 수정이 되고, 수정후 저장을
// 해도 확정이 풀리지 않는다는거야 확정이 되면 수정이 안되어야 하는거
// 아니야" → "확정이 되면 아예 수정이 안되게 막아주고 수정을 원하면 확정을
// 한번 더 클릭해서 풀리면 수정이 되게"): 원래(8/19 이전)는 수정하면 확정이
// 조용히 자동으로 풀리는 방식이었는데, 그때 선혜님이 "수정해도 확정 표시는
// 유지"로 결정하시면서 감시 로직 자체를 제거함 - 근데 확정 버튼의 안내
// 문구는 그대로 "수정하면 확정이 자동으로 취소됩니다"로 남아있어서 실제
// 동작과 정반대인 채로 방치되어 있었음(진짜 버그). 이번엔 "확정하면 아예
// 수정 자체를 막고, 확정을 다시 눌러야 풀리는" 더 엄격한 방식으로 확정
// 지음 - 고객정보/커튼·블라인드/레일·시공비/AS폼 섹션 전체의 입력창·
// 선택창·버튼(추가/복사/삭제 등)을 disabled 처리.
function lockEstimateForm(locked) {
  var lockableIds = ['lockable-customer-info', 'lockable-products', 'lockable-rail-svc', 'est-summary', 'as-form-section'];
  lockableIds.forEach(function(id) {
    var section = document.getElementById(id);
    if (!section) return;
    section.querySelectorAll('input, select, button, textarea').forEach(function(el) {
      el.disabled = locked;
    });
    section.classList.toggle('estimate-locked', locked);
  });
  // 2026-09-08(선혜님 발견 - "발주서는 아예 쓸 수가 없는 구조야" 논의 중
  // "실제로 원단/거래처는 계약(확정견적)된 후에야 정해진다"는 실제 업무
  // 흐름 확인): 원단명/거래처/가공소/컬러/레일거래처(.inner-fields) 칸은
  // 애초에 print-hide(고객용 견적서 출력물엔 안 보이는 순수 내부 발주용
  // 정보)로 설계되어 있었음 - 확정 버튼의 문구("이 견적 내용(사이즈·금액)을
  // 확정할까요")도 정확히 "고객에게 보여줄 견적 내용"을 잠그는 것이지
  // "내부 발주정보"까지 포함하는 게 아니었는데, 방금 전(같은 세션) 만든
  // 잠금 로직이 실수로 이 내부정보 칸까지 같이 잠가버려서 - 확정(계약) 후에
  // 원단/거래처를 정하는 실제 업무 흐름 자체가 막히는 정반대 상황이 될
  // 뻔했음. 견적 확정 여부와 무관하게 항상 입력 가능해야 하므로 잠금
  // 대상에서 제외.
  document.querySelectorAll('.inner-fields').forEach(function(wrap) {
    wrap.querySelectorAll('input, select, button, textarea').forEach(function(el) {
      el.disabled = false;
    });
  });
  // 2026-12-24: 끈길이·하단바를 '발주정보' 묶음에서 제품 줄로 옮겼으므로, 전처럼 확정 뒤에도 고칠 수 있게 함
  document.querySelectorAll('.b-cord-length, .b-bottom-bar').forEach(function(el) { (/** @type {HTMLInputElement} */ (el)).disabled = false; });
  // 2026-09-11(선혜님 지적 - "고객이 확정된 뒤에 시공일자를 바꾸면
  // 견적서에는 수정이 또 안되네"): 실측/시공 예정일도 원단/거래처와
  // 정확히 같은 이유(계약 확정 후에도 실제 일정은 얼마든지 바뀔 수
  // 있음 - 일정 변경, 지연 등)로 잠금 대상에서 빠져야 하는데, 확정
  // 잠금 섹션(lockable-customer-info) 안에 함께 있어서 실수로 같이
  // 잠기고 있었음.
  document.querySelectorAll('.schedule-fields').forEach(function(wrap) {
    wrap.querySelectorAll('input, select, button, textarea').forEach(function(el) {
      el.disabled = false;
    });
  });
  // 위 action-bar 예외처리와 마찬가지로, action-bar도 계속 활성 유지.
  var actionBar = document.querySelector('.action-bar');
  if (actionBar) {
    actionBar.querySelectorAll('input, select, button, textarea').forEach(function(el) {
      el.disabled = false;
    });
    actionBar.classList.remove('estimate-locked');
  }
}

// 2026-10-10(선혜님 - "수정 중 확정이 풀렸는데 누가/왜 풀었는지 알 수 없다"): 확정을 풀 때 사유를 반드시 고르게 하고,
// 누가·언제·왜를 서버 영수증(estSendReceipt)에 남김. 이미 입금이 있으면 "금액을 바꾸면 총액과 입금이 안 맞을 수 있다"고 경고만 함
// (정당한 수정은 막지 않음 - 시험라·시험서 같은 경우). 사유 목록은 설계 문서(입금원장 범위조정) 기준.
var EST_UNCONFIRM_REASONS = ['고객 요청(제품·수량 변경)', '금액 오류 수정', '일정·시공 조건 변경', '실수로 확정함', '기타'];
function estAskUnconfirmReason(paidAmount, onDone) {
  var old = document.getElementById('est-unconfirm-modal'); if (old) old.remove();
  var wrap = document.createElement('div');
  wrap.id = 'est-unconfirm-modal'; wrap.className = 'print-hide';
  wrap.setAttribute('style', 'position:fixed;inset:0;z-index:10000;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;padding:16px');
  var box = document.createElement('div');
  box.setAttribute('style', 'background:#fff;border-radius:12px;max-width:380px;width:100%;padding:18px;font-size:14px;line-height:1.5;color:#222');
  var h = document.createElement('div'); h.textContent = '확정을 취소할까요?'; h.setAttribute('style', 'font-weight:700;font-size:16px;margin-bottom:6px');
  box.appendChild(h);
  var sub = document.createElement('div'); sub.textContent = '다시 수정할 수 있는 상태로 돌아갑니다. 취소하는 이유를 선택해 주세요.'; sub.setAttribute('style', 'color:#555;margin-bottom:10px');
  box.appendChild(sub);
  if (paidAmount > 0) {
    var warn = document.createElement('div');
    warn.id = 'est-unconfirm-paid-warn';
    warn.textContent = '⚠ 이미 ' + paidAmount.toLocaleString() + '원이 입금됐어요. 금액을 바꾸면 총액과 입금이 안 맞을 수 있으니, 수정 후 결제 내용도 꼭 확인해 주세요.';
    warn.setAttribute('style', 'background:#FFF3D6;color:#8A5A00;border-radius:8px;padding:8px 10px;margin-bottom:10px;font-size:13px');
    box.appendChild(warn);
  }
  var picked = '';
  var radios = document.createElement('div');
  EST_UNCONFIRM_REASONS.forEach(function (r) {
    var lab = document.createElement('label'); lab.setAttribute('style', 'display:flex;gap:8px;align-items:center;min-height:36px;cursor:pointer');
    var inp = document.createElement('input'); inp.type = 'radio'; inp.name = 'est-unconfirm-reason'; inp.value = r;
    inp.addEventListener('change', function () { picked = r; err.textContent = ''; memo.style.display = (r === '기타') ? 'block' : 'none'; });
    lab.appendChild(inp); lab.appendChild(document.createTextNode(r)); radios.appendChild(lab);
  });
  box.appendChild(radios);
  var memo = document.createElement('textarea'); memo.id = 'est-unconfirm-memo'; memo.placeholder = '기타 사유를 적어 주세요(필수)'; memo.rows = 2;
  memo.setAttribute('style', 'display:none;width:100%;box-sizing:border-box;margin-top:6px;padding:8px;border:1px solid #ccc;border-radius:8px;font-family:inherit;font-size:13px');
  box.appendChild(memo);
  var err = document.createElement('div'); err.id = 'est-unconfirm-err'; err.setAttribute('style', 'color:#B3261E;font-size:12px;min-height:16px;margin-top:6px');
  box.appendChild(err);
  var row = document.createElement('div'); row.setAttribute('style', 'display:flex;gap:8px;justify-content:flex-end;margin-top:8px');
  var cancel = document.createElement('button'); cancel.type = 'button'; cancel.textContent = '그대로 두기'; cancel.id = 'est-unconfirm-cancel';
  cancel.setAttribute('style', 'min-height:40px;padding:0 14px;border:1px solid #ccc;background:#fff;border-radius:8px;font-size:14px;cursor:pointer');
  cancel.onclick = function () { wrap.remove(); };
  var ok = document.createElement('button'); ok.type = 'button'; ok.textContent = '확정 취소'; ok.id = 'est-unconfirm-ok';
  ok.setAttribute('style', 'min-height:40px;padding:0 14px;border:none;background:#222;color:#fff;border-radius:8px;font-size:14px;font-weight:700;cursor:pointer');
  ok.onclick = function () {
    if (!picked) { err.textContent = '이유를 선택해 주세요.'; return; }
    var m = String(memo.value || '').trim();
    if (picked === '기타' && !m) { err.textContent = '기타를 고르면 사유를 적어야 해요.'; memo.focus(); return; }
    wrap.remove(); onDone(picked, m);
  };
  row.appendChild(cancel); row.appendChild(ok); box.appendChild(row);
  wrap.appendChild(box); document.body.appendChild(wrap);
}
// 2026-10-17(선혜님 - "확정견적서를 눌러도 자꾸 가견적서로 바뀐다", 시험너 사례. DB 이력 조사 결과 그 견적서는 한 번도 확정으로
// 저장된 적이 없었고, 다른 견적서들은 사유 기록 없이 확정이 풀린 흔적이 3건 있었음): 확정 버튼은 지금까지 "화면 메모리"만 바꾸고
// 저장 버튼을 따로 눌러야 DB에 들어갔는데 안내는 "확정됐습니다"라서 저장된 것처럼 보였음.
// → 이미 DB에 있는 견적서는 확정/해제를 누르는 순간 확정 칸만 바로 서버에 저장하고(내가 본 updated_at일 때만 = 동시수정 보호),
//   실패하면 화면도 원래대로 되돌려 "확정된 것처럼 보이는데 실제론 아닌" 상태를 만들지 않음.
// 반환: 'ok'(저장됨) | 'unsaved'(아직 DB에 없는 새 견적서 - 저장 때 함께 들어감) | 'conflict'(그 사이 다른 곳에서 먼저 수정됨) | 'error'
function estPersistConfirmState(newConfirmedAt, onDone, unconfirmReason) {
  var st = window._estEditState;
  var id = st.editingEstDbId;
  if (!id) { onDone('unsaved'); return; }
  var lock = st.editingEstUpdatedAt || null;
  var url = SUPABASE_URL + '/rest/v1/estimates?id=eq.' + encodeURIComponent(id) + (lock ? '&updated_at=eq.' + encodeURIComponent(lock) : '') + '&select=updated_at,confirmed_at';
  var finished = false;
  function done(res) { if (finished) return; finished = true; onDone(res); }
  // 2026-10-17: 확정을 "풀 때"는 사유도 함께 보냄 - DB의 확정 보호(estimates_confirm_guard)가 사유 없는 해제를 거부하고,
  // 확정/해제 기록(estimate_confirm_log)에 사유를 남김. 아직 그 DB 칸(unconfirm_reason)이 없던 시기에도 동작하도록,
  // "칸이 없다"는 오류(400)면 사유 없이 한 번 더 보냄.
  function send(withReason) {
    try {
      var x = new XMLHttpRequest();
      x.open('PATCH', url, true);
      x.setRequestHeader('apikey', SUPABASE_KEY);
      x.setRequestHeader('Authorization', 'Bearer ' + (typeof getAuthToken === 'function' ? getAuthToken() : SUPABASE_KEY));
      x.setRequestHeader('Content-Type', 'application/json');
      x.setRequestHeader('Prefer', 'return=representation');
      x.timeout = 15000;
      x.onload = function () {
        if (withReason && x.status === 400 && String(x.responseText || '').indexOf('unconfirm_reason') !== -1) { send(false); return; }
        if (!(x.status >= 200 && x.status < 300)) { done('error'); return; }
        var rows = null; try { rows = JSON.parse(x.responseText); } catch (e) { rows = null; }
        if (!Array.isArray(rows)) { done('error'); return; }
        if (rows.length === 0) { done('conflict'); return; }
        if (rows[0].updated_at) { st.editingEstUpdatedAt = rows[0].updated_at; st.lockSource = 'confirm'; st.lockSetAt = Date.now(); }
        try { var lr0 = /** @type {any} */ (window._estLoadedRow); if (lr0) lr0.confirmed_at = newConfirmedAt || null; } catch (e2) {}
        done('ok');
      };
      x.onerror = function () { done('error'); };
      x.ontimeout = function () { done('error'); };
      var body = { confirmed_at: newConfirmedAt || null, estimate_status: newConfirmedAt ? 'final' : 'ga' };
      if (!newConfirmedAt && withReason && unconfirmReason) body.unconfirm_reason = String(unconfirmReason).slice(0, 300);
      x.send(JSON.stringify(body));
    } catch (e) { done('error'); }
  }
  send(true);
}
// 2026-11-20(N-204, 선혜님 '확정을 눌러도 금액이 바뀌는 게 말이 안 돼'): 확정하기 직전에 서버에 저장된 금액(estimates.price)을 다시 읽어 화면 합계와 같은지 확인.
// 다르면 확정하지 않고 알려 줌(확정이 '저장돼 있던 다른 금액'을 고정해 버리는 일을 막음). 서버 금액을 못 읽어도 확정하지 않음.
function estVerifyStoredTotalThen(proceed, rc) {
  var id = window._estEditState && window._estEditState.editingEstDbId;
  var screenTotal = Number(String((document.getElementById('sum-total') || {}).textContent || '').replace(/[^0-9]/g, ''));
  if (!id) { proceed(); return; }
  var done = false;
  function finish(fn) { if (done) return; done = true; fn(); }
  try {
    var x = new XMLHttpRequest();
    x.open('GET', SUPABASE_URL + '/rest/v1/estimates?id=eq.' + encodeURIComponent(id) + '&select=price', true);
    x.setRequestHeader('apikey', SUPABASE_KEY);
    x.setRequestHeader('Authorization', 'Bearer ' + (typeof getAuthToken === 'function' ? getAuthToken() : SUPABASE_KEY));
    x.timeout = 15000;
    x.onload = function () {
      var rows = null; try { rows = JSON.parse(x.responseText); } catch (e) { rows = null; }
      if (!(x.status >= 200 && x.status < 300) || !Array.isArray(rows) || rows.length === 0) { finish(function () { rc('verify-failed', {}); showToast('⚠️ 서버에 저장된 금액을 확인하지 못해 확정하지 않았어요 — 네트워크를 확인하고 다시 시도해주세요'); }); return; }
      var stored = Number(rows[0].price);
      if (!isNaN(stored) && stored !== screenTotal) {
        finish(function () { rc('blocked-total-mismatch', { screen_total: screenTotal, stored_total: stored }); showToast('⚠️ 화면 합계(' + screenTotal.toLocaleString() + '원)와 서버에 저장된 금액(' + stored.toLocaleString() + '원)이 달라서 확정하지 않았어요 — 저장 버튼을 먼저 누른 뒤 다시 확정해 주세요'); });
        return;
      }
      finish(proceed);
    };
    x.onerror = function () { finish(function () { rc('verify-failed', {}); showToast('⚠️ 서버에 저장된 금액을 확인하지 못해 확정하지 않았어요 — 네트워크를 확인하고 다시 시도해주세요'); }); };
    x.ontimeout = x.onerror;
    x.send();
  } catch (e) { finish(function () { rc('verify-failed', {}); showToast('⚠️ 서버에 저장된 금액을 확인하지 못해 확정하지 않았어요'); }); }
}
function toggleConfirmEstimate() {
  if (window._estEditState.estimateConfirmedAt) {
    var lr = /** @type {any} */ (window._estLoadedRow) || {};
    var paid = (Number(lr.deposit_amount) || 0) + (Number(lr.balance_amount) || 0);
    estAskUnconfirmReason(paid, function (reason, memoTxt) {
      var prevConfirmedAt = window._estEditState.estimateConfirmedAt;
      window._estEditState.estimateConfirmedAt = null;
      lockEstimateForm(false);
      renderConfirmBadge();
      if (typeof calcTotal === 'function') calcTotal();
      estPersistConfirmState(null, function (res) {
        if (res === 'ok' || res === 'unsaved') {
          try { if (typeof estSendReceipt === 'function') estSendReceipt('unconfirm', reason, { reason: reason, memo: memoTxt || null, paid_amount: paid, stored_price: Number(lr.price) || null, persisted: res }); } catch (e) {}
          showToast(res === 'ok' ? '견적 확정이 취소됐습니다(저장됨) — 다시 수정 가능합니다' : '견적 확정이 취소됐습니다 — 다시 수정 가능합니다');
        } else {
          // 서버에 못 올렸으면 화면도 확정 상태로 되돌림(화면과 DB가 다르게 남지 않게)
          window._estEditState.estimateConfirmedAt = prevConfirmedAt;
          lockEstimateForm(true);
          renderConfirmBadge();
          if (typeof calcTotal === 'function') calcTotal();
          showToast(res === 'conflict'
            ? '⚠️ 그 사이 다른 곳에서 이 견적서가 먼저 수정됐어요 — 새로고침해서 최신 상태를 확인한 뒤 다시 시도해주세요(확정은 그대로 유지)'
            : '⚠️ 확정 취소를 서버에 저장하지 못했어요 — 네트워크를 확인하고 다시 시도해주세요(확정은 그대로 유지)');
        }
      }, reason + (memoTxt ? ': ' + memoTxt : ''));
    });
    return;
  } else {
    // 2026-10-20: 확정 시도는 지금까지 서버에 아무 기록이 없어서 "눌렀는데 안 됐다"를 나중에 확인할 방법이 없었음 → 누른 것·취소·결과를 영수증으로 남김
    var _rc = function (o, extra) { try { if (typeof estSendReceipt === 'function') estSendReceipt('confirm', o, extra || {}); } catch (e) {} };
    _rc('click', { tab: (typeof currentTab !== 'undefined' ? currentTab : null), edit_id: !!window._estEditState.editingEstDbId });
    if (!confirm('이 견적 내용(사이즈·금액)을 확정할까요?\n확정하면 수정할 수 없게 잠깁니다. 다시 수정하려면 확정을 한번 더 눌러 해제하세요.')) { _rc('dialog-cancel'); return; }
    var _persistConfirm = function () {
      var newAt = new Date().toISOString();
      window._estEditState.estimateConfirmedAt = newAt;
      lockEstimateForm(true);
      estPersistConfirmState(newAt, function (res) {
        _rc('result-' + res);
        if (res === 'ok') {
          showToast('견적이 확정·저장됐습니다 — 수정하려면 확정을 다시 눌러 해제하세요');
        } else if (res === 'unsaved') {
          showToast('⚠️ 아직 저장 전이에요 — 아래 저장 버튼을 눌러야 확정이 반영됩니다');
        } else {
          window._estEditState.estimateConfirmedAt = null;
          lockEstimateForm(false);
          renderConfirmBadge();
          if (typeof calcTotal === 'function') calcTotal();
          showToast(res === 'conflict'
            ? '⚠️ 그 사이 다른 곳에서 이 견적서가 먼저 수정됐어요 — 새로고침해서 최신 상태를 확인한 뒤 다시 확정해주세요'
            : '⚠️ 확정을 서버에 저장하지 못했어요 — 네트워크를 확인하고 다시 시도해주세요(확정되지 않았습니다)');
        }
      });
      renderConfirmBadge();
      if (typeof calcTotal === 'function') calcTotal();
    };
    // 2026-11-20(N-204): 확정 표시는 '확정 시각·상태'만 서버에 보내서, 화면에서 고친 내용(행·금액)이 저장 안 된 채 확정돼 열면 옛 금액이 보였음.
    // 저장된 견적에서 수정이 남아 있으면 먼저 저장 → 서버에 저장된 금액이 화면 합계와 같은지 확인 → 같을 때만 확정.
    if (window._estEditState.editingEstDbId && typeof estimateNeedsSave === 'function' && estimateNeedsSave()) {
      showToast('저장하고 확정할게요…');
      window._estAfterSave = function (outcome) {
        if (outcome === 'server') { _rc('saved-then-confirm'); estVerifyStoredTotalThen(_persistConfirm, _rc); return; }
        if (outcome === 'invalid') { _rc('blocked-invalid'); return; } // 저장 쪽에서 이미 안내가 떴음 — 고치고 다시 누르면 됨
        _rc('save-failed');
        showToast('⚠️ 저장하지 못해 확정하지 않았어요 — 네트워크를 확인하고 다시 시도해주세요');
      };
      saveEstimate();
      return;
    }
    if (window._estEditState.editingEstDbId) { estVerifyStoredTotalThen(_persistConfirm, _rc); return; }
    _persistConfirm();
    return;
  }
  renderConfirmBadge();
  if (typeof calcTotal === 'function') calcTotal(); // 저장 전이라도 상태를 즉시 반영
}

// 2026-10-20: "최종 견적서 탭을 보고 있는데 확정은 안 된 상태 + 고객명 있음"인지. 경고·확인창 표시용일 뿐, 확정 여부 판단에는 쓰지 않음(확정의 기준은 estimateConfirmedAt 하나).
function estIsFinalTabUnconfirmed() {
  var nm = /** @type {HTMLInputElement|null} */ (document.getElementById('c-name'));
  return typeof currentTab !== 'undefined' && currentTab === 'final' && !(window._estEditState && window._estEditState.estimateConfirmedAt) && !!(nm && nm.value && nm.value.trim());
}

function renderConfirmBadge() {
  // 2026-08-26: 예전엔 배지(표시 전용, 확정시에만 보임)와 버튼(탭줄의
  // 액션, 항상 보임)이 따로 있었는데, 이제 hd-confirm-badge 하나가 표시+
  // 클릭 액션을 겸함(A안). 미확정=연한 테두리만, 확정=진한 배경으로 채움.
  // 2026-09-08: 견적서를 불러오는 모든 지점(4곳)에서 renderConfirmBadge가
  // 호출되니, 잠금 처리도 여기 한 곳에 포함시켜서 이미 확정된 견적서를
  // 열었을 때 바로 잠긴 상태로 보이게 함 - 호출부마다 따로 안 챙겨도 됨.
  if (typeof lockEstimateForm === 'function') lockEstimateForm(!!window._estEditState.estimateConfirmedAt);
  var badge = document.getElementById('hd-confirm-badge');
  if (!badge) return;
  if (window._estEditState.estimateConfirmedAt) {
    var d = new Date(window._estEditState.estimateConfirmedAt);
    var dateStr = d.getFullYear() + '.' + (d.getMonth()+1) + '.' + d.getDate();
    badge.textContent = '✓ 확정됨 (' + dateStr + ')';
    badge.style.background = '#3B6D11';
    badge.style.borderColor = '#3B6D11';
    badge.style.color = '#EAF3DE';
  } else if (typeof currentTab !== 'undefined' && currentTab === 'final') {
    // 최종견적서 탭을 보고 있는데 확정이 안 된 상태 - 눈에 띄게 표시(눌러서 확정)
    badge.textContent = '⚠ 확정 안 됨 — 눌러서 확정';
    badge.style.background = '#E67E22';
    badge.style.borderColor = '#E67E22';
    badge.style.color = '#fff';
  } else {
    badge.textContent = '✓ 확정';
    badge.style.background = 'transparent';
    badge.style.borderColor = 'rgba(255,255,255,0.25)';
    badge.style.color = 'rgba(255,255,255,0.5)';
  }
}

// 2026-08-19(선혜님 확인): 견적 내용을 수정해도 "확정" 표시가 자동으로 취소되지
// 않도록 함 — 예전엔 사이즈/금액 입력이 바뀌면 확정이 조용히 풀렸는데, 선혜님이
// "수정해도 확정 표시 그대로 유지"로 확정하셔서 이 감시 로직 자체를 제거함.

// 2026-12-19 N-375 (코드 구조 2단계 첫 시험 대상): 견적서 상단 가견적/최종·고객유형 5개 버튼의 인라인 onclick을 없애고 여기서 한 번에 연결.
// 버튼은 html에 이미 있고(이 파일은 body 아래쪽에서 로드됨) 동작은 예전과 같다(setStatus/setCustType 호출).
(function () {
  function bindTop(id, fn) { var el = document.getElementById(id); if (el) el.addEventListener('click', fn); }
  bindTop('status-ga', function () { setStatus('ga'); });
  bindTop('status-final', function () { setStatus('final'); });
  bindTop('type-new', function () { setCustType('new'); });
  bindTop('type-rebuy', function () { setCustType('rebuy'); });
  bindTop('type-as', function () { setCustType('as'); });
})();
