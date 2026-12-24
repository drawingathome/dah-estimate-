/* ══════════════════════════════════════════════════
   DAH 견적서 앱 — 발주서: 거래처 정보 입력 모달 + 발주서 선택/인쇄
   2026-09-24(선혜님 - "해야하잖아" - 큰 파일 쪼개기 계속): est-doc-
   vendor.js(1,163줄)가 너무 커서, "UI(모달/인쇄)" 부분만 분리함.
   collectVendorGroups/buildVendorHTML/buildVendorDocForOne(데이터
   수집·문서생성)은 est-doc-vendor.js에 그대로 남음 - 순수 전역
   스크립트라 이 파일에서 그 함수들을 자유롭게 호출해도 문제없음.
   ══════════════════════════════════════════════════ */


// 2026-09-11(선혜님 지적 - "견적서 앱에서 하단에 발주서를 누르면 똑같애
// 위에 이미지랑 루트가 완전히 다른데 둘 중 하나만 살리던가 연결되게
// 하던가"): 대시보드 "발주 현황"에서는 카테고리 하나씩 골라 상세 발주서로
// 들어가는데, 견적서 앱 안의 이 버튼만 예전처럼 전부 다 한 번에 보여주는
// 별개 경로로 남아있었음 - 서로 다른 두 입구가 서로 다른 결과를 주는
// 상태였음. 이 버튼도 똑같이 "어떤 발주서를 볼지" 먼저 고르게 해서
// 대시보드 체크리스트와 똑같은 사고방식으로 통일 - 다만 "전체 보기"
// 선택지는 남겨서, 정말 한 번에 다 보고 싶을 때(급한 발주 등)는 여전히
// 가능하게 함.
// ══════════════════════════════════════════════════
// 2026-09-17(GitHub Issue #5 - "다음 세션 작업" 2026-09-09 확정 설계):
// 발주서가 사실상 못 쓰는 구조였음 - 원단/거래처 입력칸(.c-vendor,
// .b-vendor)이 .inner-fields(display:none) 안에 숨어있어서, 행마다
// "펼치기" 버튼을 눌러야만 보이는 아주 작은 칸이었음. 그래서 실제로는
// 아무도 안 채우고 넘어가는 경우가 많았음(이미 발생한 문제: 블라인드에
// 가공소 이름이 잘못 붙던 버그, 원단명 두 개가 헷갈리던 문제 등).
//
// 핵심 설계 원칙(이슈에 명시된 그대로 지킴): 이 팝업은 별도 데이터
// 구조를 만들지 않고, 입력한 값을 그대로 원래 화면의 실제 input
// (.c-vendor/.b-vendor)에 반영만 함 - 그래서 기존 발주서 생성 코드
// (collectVendorGroups/buildVendorHTML/printForVendor)는 한 줄도
// 안 건드려도 그대로 작동함.
// ══════════════════════════════════════════════════
function openVendorInfoInputModal() {
  var curtainRows = Array.from(document.querySelectorAll('#curtain-body tr'));
  var blindRows = Array.from(document.querySelectorAll('#blind-body tr'));

  if (curtainRows.length === 0 && blindRows.length === 0) {
    alert('발주할 커튼/블라인드 항목이 없어요.');
    return;
  }

  var existing = document.getElementById('vendor-info-input-modal');
  if (existing) existing.remove();

  var ov = document.createElement('div');
  ov.id = 'vendor-info-input-modal';
  ov.className = 'print-hide';
  ov.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:#F5F2EE;z-index:10000;overflow-y:auto;display:flex;flex-direction:column';

  var nav = document.createElement('div');
  nav.style.cssText = 'position:sticky;top:0;z-index:10001;background:#282828;padding:0 24px;display:flex;align-items:center;justify-content:space-between;height:52px;flex-shrink:0';
  var navLabel = document.createElement('span');
  navLabel.textContent = '발주 정보 입력';
  navLabel.style.cssText = 'color:rgba(255,255,255,0.9);font-size:13px;font-weight:700;white-space:nowrap';
  var closeBtn = document.createElement('button');
  closeBtn.textContent = '✕ 닫기';
  closeBtn.onclick = function(){ ov.remove(); };
  closeBtn.style.cssText = 'padding:7px 16px;background:rgba(255,255,255,0.1);color:#fff;border:1px solid rgba(255,255,255,0.2);border-radius:4px;cursor:pointer;font-size:11px;font-family:inherit;white-space:nowrap';
  nav.appendChild(navLabel); nav.appendChild(closeBtn);

  var content = document.createElement('div');
  content.style.cssText = 'flex:1;padding:20px 16px 60px;display:flex;justify-content:center';
  var wrap = document.createElement('div');
  wrap.style.cssText = 'width:100%;max-width:560px';

  var card = document.createElement('div');
  card.style.cssText = 'background:#fff;border-radius:12px;padding:20px;margin-bottom:16px';

  // 가공소(제작)/레일·부자재 자동배정 안내 - 커튼은 예외 없이 항상
  // 제작을 거침(선혜님 확인: "커튼은 무조건 제작을 해애해") - 항목별
  // 체크박스 없이 통째로 자동 배정, 등록된 거래처가 1곳뿐일 때만 자동.
  if (curtainRows.length > 0) {
    var prodName = (typeof getAutoProductionVendorName === 'function') ? getAutoProductionVendorName() : '';
    var materialName = (typeof getAutoMaterialVendorName === 'function') ? getAutoMaterialVendorName() : '';
    var infoBox = document.createElement('div');
    infoBox.style.cssText = 'font-size:12px;color:var(--sub);line-height:1.7;margin-bottom:16px;padding:10px 12px;background:#F5F2EE;border-radius:8px';
    infoBox.innerHTML =
      '제작(가공소): ' + (prodName ? '<b style="color:#282828">'+escHtml(prodName)+'</b> (자동배정)' : '거래처 관리에 production 카테고리 거래처를 등록해주세요') + '<br>' +
      '레일·부자재: ' + (materialName ? '<b style="color:#282828">'+escHtml(materialName)+'</b> (자동배정)' : '해당 항목이 있으면 거래처 관리에서 material 카테고리로 등록해주세요');
    card.appendChild(infoBox);
  }

  var rowInputs = [];

  function addSectionTitle(text) {
    var t = document.createElement('div');
    t.textContent = text;
    t.style.cssText = 'font-size:13px;font-weight:700;color:#282828;margin:14px 0 8px';
    card.appendChild(t);
  }
  function addRow(labelHtml, inputEl) {
    var row = document.createElement('div');
    row.style.cssText = 'display:flex;align-items:center;gap:10px;padding:9px 0;border-bottom:1px solid var(--border)';
    var label = document.createElement('div');
    label.style.cssText = 'flex:1;font-size:12px;color:#282828;min-width:0;line-height:1.4';
    label.innerHTML = labelHtml;
    inputEl.style.cssText += ';width:130px;padding:8px 10px;border:1px solid var(--border);border-radius:6px;font-size:13px;font-family:inherit;flex-shrink:0;box-sizing:border-box';
    row.appendChild(label); row.appendChild(inputEl);
    card.appendChild(row);
  }

  // 2026-12-24(선혜님 - "발주정보 빼자"): 제품 줄의 '발주정보' 버튼을 없애고 그 칸들을 이 창에서 입력.
  // 값은 지금까지와 똑같이 제품 줄의 숨은 칸에 저장되므로, 전에 적은 값이 그대로 보이고 저장·발주서 동작은 같음.
  function addExtras(tr, defs) {
    var grid = document.createElement('div');
    grid.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:8px 0 12px';
    defs.forEach(function(d) {
      var real = tr.querySelector('.' + d[0]);
      if (!real) return;
      var lab = document.createElement('label');
      lab.style.cssText = 'font-size:12px;color:var(--sub);display:flex;flex-direction:column;gap:3px;min-width:0';
      lab.appendChild(document.createTextNode(d[1]));
      var el = document.createElement('input');
      if (real.type === 'checkbox') {
        el.type = 'checkbox'; el.checked = real.checked;
        el.style.cssText = 'width:22px;height:22px;margin:8px 0;accent-color:#2E2A26';
      } else {
        el.type = 'text'; el.value = real.value;
        if (real.getAttribute('list')) el.setAttribute('list', real.getAttribute('list'));
        el.style.cssText = 'width:100%;min-height:44px;padding:0 10px;border:1px solid var(--border);border-radius:8px;font-size:13px;font-family:inherit;box-sizing:border-box';
      }
      el.setAttribute('data-extra', d[0]);
      lab.appendChild(el); grid.appendChild(lab);
      rowInputs.push({ tr: tr, field: d[0], input: el, onlyIfChanged: true });
    });
    card.appendChild(grid);
  }

  if (curtainRows.length > 0) {
    addSectionTitle('커튼 — 원단 거래처 (항목마다 다를 수 있어요)');
    curtainRows.forEach(function(tr) {
      var space = tr.querySelector('.space-inp')?.value || '';
      var name = tr.querySelector('.c-display-name')?.value || '';
      var mw = tr.querySelector('.mw')?.value || '';
      var mh = tr.querySelector('.mh')?.value || '';
      var currentVendor = tr.querySelector('.c-vendor')?.value || '';
      var labelHtml = '<b>'+escHtml(space||'—')+'</b> ' + escHtml(name||'') + (mw&&mh ? ' <span style="color:var(--sub)">'+escHtml(mw)+'×'+escHtml(mh)+'</span>' : '');
      var input = document.createElement('input');
      input.type = 'text';
      input.setAttribute('list', 'fabric-vendor-list');
      input.placeholder = '원단 거래처';
      input.value = currentVendor;
      addRow(labelHtml, input);
      rowInputs.push({ tr: tr, field: 'c-vendor', input: input });
      addExtras(tr, [['c-fabric','원단명'],['c-color','컬러'],['c-yardage','원단량'],['c-fabric-unit-price','마당 단가'],['c-rail-vendor','레일·부자재 거래처'],['c-shape-process','형상가공']]);
    });
  }

  if (blindRows.length > 0) {
    addSectionTitle('블라인드 — 거래처 (필수 선택)');
    var blindVendors = (Array.isArray(window._dahVendorListRaw) ? window._dahVendorListRaw : []).filter(function(v) {
      return v && Array.isArray(v.categories) && v.categories.indexOf('blind') >= 0;
    });
    blindRows.forEach(function(tr) {
      var space = tr.querySelector('.space-inp')?.value || '';
      var name = tr.querySelector('.b-display-name')?.value || '';
      var bmw = tr.querySelector('.bmw')?.value || '';
      var bmh = tr.querySelector('.bmh')?.value || '';
      var currentVendor = tr.querySelector('.b-vendor')?.value || '';
      var labelHtml = '<b>'+escHtml(space||'—')+'</b> ' + escHtml(name||'') + (bmw&&bmh ? ' <span style="color:var(--sub)">'+escHtml(bmw)+'×'+escHtml(bmh)+'</span>' : '');
      var select = document.createElement('select');
      select.required = true;
      var optsHtml = '<option value="">거래처 선택</option>';
      blindVendors.forEach(function(v) {
        optsHtml += '<option value="'+escHtml(v.name||'')+'">'+escHtml(v.name||'')+'</option>';
      });
      select.innerHTML = optsHtml;
      if (currentVendor) select.value = currentVendor;
      addRow(labelHtml, select);
      rowInputs.push({ tr: tr, field: 'b-vendor', input: select });
      addExtras(tr, [['b-fabric','원단명'],['b-color','컬러'],['b-comment','코멘트']]);
    });
  }

  wrap.appendChild(card);

  var confirmBtn = document.createElement('button');
  confirmBtn.textContent = '확인 → 발주서 만들기';
  confirmBtn.style.cssText = 'width:100%;padding:12px;background:#282828;color:#fff;border:none;border-radius:8px;font-size:13px;font-weight:700;font-family:inherit;cursor:pointer';
  confirmBtn.onclick = function() {
    // 핵심 설계 원칙: 팝업 값을 원래 화면의 실제 input에 그대로 반영.
    // 새 데이터 구조를 만들지 않아서 기존 발주서 생성 코드는 그대로 작동함.
    rowInputs.forEach(function(ri) {
      var realInput = ri.tr.querySelector('.' + ri.field);
      if (realInput) {
        if (ri.onlyIfChanged) {
          var isBox = realInput.type === 'checkbox';
          if (isBox ? realInput.checked === ri.input.checked : realInput.value === ri.input.value) return;
          if (isBox) realInput.checked = ri.input.checked; else realInput.value = ri.input.value;
          realInput.dispatchEvent(new Event('input', { bubbles: true }));
          realInput.dispatchEvent(new Event('change', { bubbles: true }));
          return;
        }
        realInput.value = ri.input.value;
        realInput.dispatchEvent(new Event('change', { bubbles: true }));
      }
    });
    ov.remove();
    openVendorOrderPicker();
  };
  wrap.appendChild(confirmBtn);

  content.appendChild(wrap);
  ov.appendChild(nav);
  ov.appendChild(content);
  document.body.appendChild(ov);
}

function openVendorOrderPicker() {
  var existing = document.getElementById('vendor-order-picker');
  if (existing) existing.remove();
  var ov = document.createElement('div');
  ov.id = 'vendor-order-picker';
  ov.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.4);z-index:9998;display:flex;align-items:flex-end;justify-content:center';
  ov.onclick = function(e){ if (dahIsBackdropClick(e, ov)) ov.remove(); };
  var sheet = document.createElement('div');
  sheet.style.cssText = 'background:#fff;border-radius:16px 16px 0 0;width:100%;max-width:480px;padding:20px;box-sizing:border-box';
  sheet.innerHTML = '<div style="font-size:15px;font-weight:700;margin-bottom:14px">어떤 발주서를 보시겠어요?</div>';
  var options = DAH_ORDER_DEFS.map(function(d){ return { key: d.key, label: d.docTitle }; }); // 2026-11-15 N-165 P3: 이름은 shared-order-defs.js 한 곳
  options.push({ key: null, label: '전체 보기 (다 같이)' });
  options.forEach(function(opt){
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = opt.label;
    btn.style.cssText = 'display:block;width:100%;text-align:left;padding:14px 12px;background:none;border:none;border-bottom:1px solid #EEE6DC;font-size:14px;font-family:inherit;cursor:pointer;color:#282828';
    btn.onclick = function(){ ov.remove(); printForVendor(opt.key || undefined); };
    sheet.appendChild(btn);
  });
  var cancelBtn = document.createElement('button');
  cancelBtn.type = 'button';
  cancelBtn.textContent = '취소';
  cancelBtn.style.cssText = 'display:block;width:100%;text-align:center;padding:14px 12px;background:none;border:none;font-size:14px;font-family:inherit;cursor:pointer;color:#B0A99F;margin-top:6px';
  cancelBtn.onclick = function(){ ov.remove(); };
  sheet.appendChild(cancelBtn);
  ov.appendChild(sheet);
  document.body.appendChild(ov);
}

// 2026-11-14(N-137 ③): 저장할 거래처 이름 = 발주서 상단 '발주처' 칸의 현재 값. 비었거나 '여러 거래처'(항목별로 다를 때 화면용 표시)면 처음 이름표(data-vendor)를 그대로 씀.
function _savedVendorName(block) {
  var attr = block.getAttribute('data-vendor') || '';
  var f = block.querySelector('.pv-vendor-name-field');
  var t = f ? (f.textContent || '').trim() : '';
  if (!t || t === '여러 거래처') return attr;
  return t;
}
function printForVendor(categoryFilter) {
  // 2026-12-07 N-256(구미진님: 견적서를 저장하지 않은 채 실측요청서까지 만들고 닫아서, 고객 주소만 남고 견적서는 없었음): 발주서를 만들기 전에 견적서가 저장돼 있는지 확인.
  // 저장이 필요한 상태면 먼저 저장하고(서버가 받았을 때만) 이어서 만든다. 못 올리면 '그래도 계속할까요?'로 물어봄(인쇄·PDF와 같은 흐름).
  if (true && !(/** @type {any} */ (window))._dahDocSaveGate && typeof estimateNeedsSave === 'function' && typeof ensureEstimateSavedThen === 'function' && estimateNeedsSave()) {
    ensureEstimateSavedThen(function () { (/** @type {any} */ (window))._dahDocSaveGate = true; try { printForVendor(categoryFilter); } finally { (/** @type {any} */ (window))._dahDocSaveGate = false; } });
    return;
  }
  calcTotal();
  // 2026-09-09(선혜님 지적 - "이거는 왜 이렇게 미리 알림으로 띄우는거야??
  // ... 니가 디테일하게 보지 않은거 같애!!"): 실측/시공(printRequest)은
  // 큰 팝업으로 개선했으면서, 발주서(printForVendor)는 예전 window.prompt()
  // 방식이 그대로 남아있었음 - 게다가 이미 각 거래처 문서마다 직접 수정
  // 가능한 비고 칸(.pv-vendor-note-editable, 발주서 페이지 자체 수정
  // 개선 때 만듦)이 있어서 이 prompt는 완전히 중복이었음. 미리보기가
  // 뜨기도 전에 불쑥 끼어드는 것도 방금 만든 팝업→미리보기 흐름을
  // 방해했음 - 완전 제거.
  var extraNote = '';
  // 2026-09-11(선혜님 지시 - "화면 자체를 없애고 최종 발주서에서 바로
  // 수정"): 예전엔 "거래처별 희망 도착일" 화면에서 사람이 확인 버튼을
  // 눌러야 기본값이 채워졌는데, 이제 그 화면이 없어졌으니 문서를 만들기
  // 직전에 여기서 바로 기본값을 채움.
  // 2026-09-11(선혜님 지시 - "발주 하는 이 부분이 정말 신경이 많이
  // 쓰이는데 이 방법이 최선인지는 모르겠어" + 대시보드 "발주 현황"
  // 체크리스트와 연결하기로 결정): categoryFilter가 있으면(체크리스트에서
  // "원단 발주"처럼 카테고리 하나를 눌러서 들어온 경우) 그 카테고리만
  // 걸러서 보여줌 - 없으면(견적서 앱 안의 기존 "발주서" 버튼) 전부 다 보여주는
  // 기존 동작 그대로 유지.
  var precollected = collectVendorGroups(categoryFilter);
  applyVendorArrivalDefaults(precollected.groups);
  var html = buildVendorHTML(extraNote, window._vendorArrivalDates || {}, window._vendorArrivalLocations || {}, categoryFilter);
  // 2026-09-09(선혜님 지시 - "발주 페이지 자체를 수정할 수 있게도
  // 적용이 되어있니??" → "이제 발주서도 보기 화면에서 직접 고칠 수
  // 있게(실측/시공과 동일하게)"): 예전엔 미리보기가 뜨기도 전에 이
  // 시점(함수 시작 직후)에 구글드라이브 저장 + order_status 갱신이
  // 이미 끝나버려서, 미리보기에서 비고를 고쳐도 이미 저장된 파일엔
  // 반영이 안 됐음(고칠 수도 없었음 - contenteditable 자체가 없었음).
  // 실측/시공 의뢰서가 이미 8/26에 이렇게 개선됐던 것과 동일하게,
  // 저장을 "인쇄/PDF저장" 버튼을 실제로 눌러 최종 확정하는 시점으로
  // 미룸(아래 printBtn.onclick 참고) - 그때 화면에 떠 있는(수정됐을
  // 수 있는) 최신 내용을 그대로 저장.

  var existing = document.getElementById('pv-overlay');
  if(existing) existing.remove();

  var ov = document.createElement('div');
  ov.id = 'pv-overlay';
  ov.style.cssText = [
    'position:fixed;top:0;left:0;width:100%;height:100%',
    'background:#F5F2EE;z-index:9999;overflow-y:auto;overflow-x:auto',
    'display:flex;flex-direction:column'
  ].join(';');

  var nav = document.createElement('div');
  nav.className = 'print-hide';
  nav.style.cssText = [
    'position:sticky;top:0;z-index:10001',
    'background:#282828;padding:0 24px',
    'display:flex;align-items:center;justify-content:space-between',
    'height:52px;flex-shrink:0'
  ].join(';');
  var navLabel = document.createElement('span');
  var CATEGORY_TITLE = dahOrderMap('docTitle'); // 2026-11-15 N-165 P3: shared-order-defs.js 한 곳
  navLabel.textContent = categoryFilter ? (CATEGORY_TITLE[categoryFilter] || '발주서') : '발주서 — 거래처별 원단 발주 목록';
  navLabel.style.cssText = 'color:rgba(255,255,255,0.6);font-size:11px;font-weight:600;letter-spacing:0.3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0;flex:1 1 auto;margin-right:8px';
  var navBtns = document.createElement('div');
  navBtns.style.cssText = 'display:flex;gap:var(--sp-2);flex-shrink:0';
  var closeBtn = document.createElement('button');
  closeBtn.textContent = '✕ 닫기';
  closeBtn.onclick = function(){
    var _diffN = dahCountDiffCells(document.getElementById('pv-overlay'));
    if (_diffN > 0 && !window.confirm('원본(견적서)과 다르게 인쇄될 칸이 ' + _diffN + '개 있어요(노란 칸).\n사이즈·수량·원단명 같은 칸은 견적서에는 반영되지 않고, 이 발주서를 다시 열 때 고친 내용만 불러와요.\n닫을까요?')) return;
    dahVendorSaveDocEdits(inner); // 2026-11-28 N-233: 고친 칸 저장
    dahSaveEstimateIfVendorEdited(); // 2026-11-28 N-233: 견적서로 되돌려 쓴 칸이 있으면 견적서도 저장
    document.getElementById('pv-overlay').remove();
    document.body.style.overflow = '';
    document.body.classList.remove('preview-open');
  };
  closeBtn.style.cssText = 'padding:7px 16px;background:rgba(255,255,255,0.1);color:#fff;border:1px solid rgba(255,255,255,0.2);border-radius:4px;cursor:pointer;font-size:11px;font-family:inherit;white-space:nowrap;flex-shrink:0';
  // 2026-11-07 N-138: 인쇄·완료 전 오발주 점검. 막을 것(미지정·필수 칸 비어 있음)은 막고, 선금이 확인 안 된 경우만 확인창으로 묻는다.
  function vendorOrderGuard(collected) {
    // 2026-12-08 N-267(선혜님 '이거 수정할 수 있어야지'): 공간·원단·사이즈를 발주서에서 직접 고칠 수 있어야 함.
    // 막는 대신 '견적서와 다르게 나간다'를 확인창으로 한 번 더 묻고, 확인하면 진행(고친 내용은 발주 기록에 남고 발주 현황에 '발주서 수정 있음'으로 표시됨).
    var _sd = dahStructDiffCells(inner);
    if (_sd.length) {
      var _lines = _sd.slice(0, 6).map(function(td){ return '· ' + String(td.getAttribute('data-orig') || '').trim() + '  →  ' + String(td.textContent || '').trim(); });
      var _m = '발주서에서 직접 고친 칸이 ' + _sd.length + '개 있어요(노란 칸).\n' + _lines.join('\n') + (_sd.length > 6 ? '\n … 외 ' + (_sd.length - 6) + '개' : '') + '\n\n이 내용은 견적서에는 반영되지 않고, 발주서에만 이렇게 나가요(발주 기록에 남아요).\n그대로 진행할까요?';
      if (!window.confirm(_m)) return false;
    }
    var chk = getVendorOrderBlockers(collected.groups);
    if (chk.errors.length) {
      var msg = '발주 전에 확인해 주세요 — ' + chk.errors.slice(0, 3).join(' / ') + (chk.errors.length > 3 ? ' 외 ' + (chk.errors.length - 3) + '건' : '');
      if (typeof showToast === 'function') showToast(msg); else window.alert(msg);
      return false;
    }
    var dep = /** @type {HTMLInputElement|null} */ (document.getElementById('deposit-input'));
    var depNum = dep ? Number(String(dep.value || '').replace(/[^0-9.]/g, '')) : 0;
    var depositOk = !!dep && depNum > 0 && dep.dataset.depositSource === 'real';
    if (!depositOk) {
      return window.confirm('선금(계약금) 입금이 확인되지 않은 고객이에요.\n계약 전 고객은 보통 발주하지 않아요. 그래도 발주서를 처리할까요?');
    }
    return true;
  }
  var printBtn = document.createElement('button');
  printBtn.textContent = '인쇄 / PDF 저장';
  printBtn.onclick = function() {
    if (!vendorOrderGuard(collectVendorGroups(categoryFilter))) return;
    try {
      var collected2 = collectVendorGroups(categoryFilter);
      if (collected2.itemCount > 0) {
        inner.querySelectorAll('[data-vendor]').forEach(function(vendorBlock){
          var vendor = _savedVendorName(vendorBlock); // 2026-11-14 N-137 ③: 인쇄 중 발주처를 고쳤다면 처음 이름표(미지정/기타) 대신 고친 값으로 저장 이름·폴더를 정함
          saveDocumentToDrive(vendorCategory(vendor), collected2.cName || '미지정고객', vendor, vendorBlock.outerHTML, collected2.cStaff);
        });
        updateOrderStatusFromVendorGroups(collected2.groups, dahVendorPatchWithInfo(dahVendorDocEditsPatch(inner), inner)); // 2026-11-28 N-233·N-236: 고친 칸도 같은 저장에 실음
        dahSaveEstimateIfVendorEdited(); // 2026-11-28 N-218
        // 2026-09-10(선혜님 - "예상되는 부분을 좀 더 파볼까??"로 발견):
        // 발주를 실제로 완료해도 화면의 "업무처리" 카드가 페이지를
        // 새로고침하기 전까지 "아직 없음"으로 그대로 남아있었음 -
        // renderWorkStatusCards()가 페이지 로드시 딱 한 번만 실행되고
        // 있었음. 서버 저장이 비동기라 살짝 지연 후 다시 그림.
        if (typeof renderWorkStatusCards === 'function') setTimeout(renderWorkStatusCards, 800);
      }
    } catch (eSaveVendor) { console.warn('발주서 드라이브 저장 실패:', eSaveVendor); typeof reportClientError==='function' && reportClientError('발주서 드라이브 저장 실패: ' + (eSaveVendor && eSaveVendor.message || eSaveVendor), eSaveVendor && eSaveVendor.stack); }
    openPdfModal();
  };
  printBtn.style.cssText = 'padding:7px 18px;background:#282828;color:#fff;border:none;border-radius:4px;cursor:pointer;font-size:11px;font-weight:700;font-family:inherit;white-space:nowrap;flex-shrink:0';
  // 2026-09-11(선혜님 - "근데 발주는 바로 캡쳐해서 처리하는데"로 발견):
  // 방금 "완료 표시는 인쇄/PDF저장 눌렀을 때만 자동으로"라고 통일했는데,
  // 실제로는 이 화면을 캡쳐(스크린샷)해서 카톡 등으로 바로 보내는 게
  // 실제 업무 방식이라 "인쇄/PDF저장" 버튼 자체를 거의 안 쓰는 경우가
  // 많았음 - 그러면 체크박스를 손으로 못 누르게 막아놓은 상태에서
  // 완료 표시할 방법이 아예 없어짐. "인쇄/PDF저장"과 똑같이 완료 처리만
  // 해주는 별도 버튼을 추가 - 캡쳐로 보내고 나서 이 버튼 하나만 누르면 됨.
  var doneBtn = document.createElement('button');
  doneBtn.textContent = '✓ 발주완료 표시';
  doneBtn.onclick = function() {
    var collected3 = collectVendorGroups(categoryFilter);
    if (collected3.itemCount === 0) { if (typeof showToast === 'function') showToast('완료 처리할 항목이 없어요'); return; }
    if (!vendorOrderGuard(collected3)) return;
    // 2026-12-12 N-327(독립 검수): 예전엔 서버 응답을 기다리지 않고 바로 '완료 처리됨'을 띄워, 저장이 실패해도 완료로 보였음 → 서버가 받은 뒤에만 '완료 처리됨', 실패하면 다시 누를 수 있게 되돌림(실패 안내는 updateOrderStatus가 띄움)
    var _doneTimer = null; var _doneSettled = false;
    var _doneFinish = function(ok) {
      if (_doneSettled) return; _doneSettled = true; try { clearTimeout(_doneTimer); } catch (eC) {}
      if (ok) { doneBtn.textContent = '✓ 완료 처리됨'; doneBtn.disabled = true; doneBtn.style.opacity = '0.6'; if (typeof renderWorkStatusCards === 'function') setTimeout(renderWorkStatusCards, 300); }
      else { doneBtn.textContent = '✓ 발주완료 표시'; doneBtn.disabled = false; doneBtn.style.opacity = '1'; }
    };
    var _donePatch = dahVendorPatchWithInfo(dahVendorDocEditsPatch(inner), inner); // 건수 감소 확인창(N-326)에서 취소하면 null
    if (_donePatch === false) return;
    doneBtn.textContent = '저장 중…'; doneBtn.disabled = true; doneBtn.style.opacity = '0.6';
    _doneTimer = setTimeout(function(){ _doneFinish(false); }, 40000);
    updateOrderStatusFromVendorGroups(collected3.groups, _donePatch, _doneFinish); // 2026-11-28 N-233·N-236
    dahSaveEstimateIfVendorEdited(); // 2026-11-28 N-218: 발주서에서 고친 값(마수·원단코드·손잡이 등)이 있으면 견적서도 저장
    if (typeof renderWorkStatusCards === 'function') setTimeout(renderWorkStatusCards, 800);
  };
  doneBtn.style.cssText = 'padding:7px 14px;background:none;color:#fff;border:1px solid rgba(255,255,255,0.3);border-radius:4px;cursor:pointer;font-size:11px;font-weight:700;font-family:inherit;white-space:nowrap;flex-shrink:0';
  navBtns.appendChild(closeBtn);
  navBtns.appendChild(doneBtn);
  navBtns.appendChild(printBtn);
  // 2026-10-29(H-37): 폰(600px 이하)에선 제목을 줄이고 막대·버튼 여백을 줄여 "발.."처럼 잘리지 않게 함
  if (window.innerWidth <= 600) {
    navLabel.textContent = categoryFilter ? (CATEGORY_TITLE[categoryFilter] || '발주서').replace(' 발주서', '') : '발주서';
    nav.style.padding = '0 10px';
    navBtns.style.gap = '6px';
    navBtns.querySelectorAll('button').forEach(function(b){ b.style.padding = '7px 9px'; });
  }
  nav.appendChild(navLabel);
  nav.appendChild(navBtns);

  var content = document.createElement('div');
  content.style.cssText = 'flex:1;padding:32px 20px 60px;display:flex;flex-direction:column;align-items:center';
  // 2026-09-11(선혜님 지시 - "화면 자체를 없애고 최종 발주서에서 바로
  // 수정"): 예전엔 "원단 거래처 칸에 가공소 이름을 넣었다" 같은 실수를
  // 별도 확인화면에서 confirm()으로 막았는데, 그 화면을 없앤 대신 문서
  // 맨 위에 눈에 띄는 배너로 알려줌 - 막지는 않되(발주서는 그대로 보임)
  // 바로 알아채고 고칠 수 있게.
  var issues = getVendorInfoIssues();
  if (issues.confusedFabricSpaces.length > 0) {
    var warnBanner = document.createElement('div');
    warnBanner.className = 'print-hide';
    warnBanner.style.cssText = 'width:100%;max-width:640px;background:#FBEAE7;border:1px solid #E4483A;border-radius:8px;padding:12px 14px;margin-bottom:14px;font-size:12px;color:#C0392B;line-height:1.6';
    warnBanner.textContent = '⚠️ 원단 거래처 칸에 가공소 이름이 들어간 항목이 있어요: ' + issues.confusedFabricSpaces.join(', ') + ' — 가공소는 자동으로 처리되니, 원단 거래처 칸에는 실제 원단 매입처를 입력해주세요.';
    content.appendChild(warnBanner);
  }
  var inner = document.createElement('div');
  inner.style.cssText = 'width:100%;max-width:640px';
  inner.innerHTML = html;
  content.appendChild(inner);
  // 2026-09-11(선혜님 지적 - "미지정을 고쳐도 원본엔 저장이 안 된다" +
  // "이게 베스트니?? 전문업체 기준으로" 평가 후 1순위로 확정): 발주서
  // 문서의 "발주처" 칸을 고치면, 화면(인쇄용)만 바뀌는 게 아니라 그
  // 항목들이 나온 실제 견적서 행(원단/레일 거래처 입력칸, 블라인드
  // 거래처 선택칸)까지 값이 반영되도록 연결. 이래야 다음에 다시 열어도
  // "미지정"으로 되돌아가지 않음.
  wireVendorNameEdit(inner, precollected.groups);
  wireVendorFieldEdit(inner, precollected.groups); // 2026-11-15 N-159 ④
  dahVendorMarkBase(inner); (/** @type {any} */ (window))._dahVendorSavedEditCount = 0; (/** @type {any} */ (window))._dahVendorKeptStale = []; (/** @type {any} */ (window))._dahVendorLoadedSig = ''; (/** @type {any} */ (window))._dahVendorRestoreState = 'pending'; dahVendorRestoreEdits(inner, content); // 2026-11-28 N-233

  ov.appendChild(nav);
  ov.appendChild(content);
  document.body.appendChild(ov);
  document.body.style.overflow = 'hidden';
  document.body.classList.add('preview-open');
}

// 2026-09-11(선혜님 지적 - "미지정을 고쳐도 원본엔 저장이 안 된다" +
// "전문업체 기준으로 업무효율성 평가해봐" 후 1순위 개선사항으로 확정):
// 발주서 문서의 "발주처" 칸은 지금까지 contenteditable이긴 해도 화면
// 표시만 바뀌고 실제 데이터(견적서의 원단/레일 거래처 입력칸, 블라인드
// 거래처 선택칸)에는 반영이 안 됐음 - 다음에 다시 열면 도로 "미지정"으로
// 나오는 원인이었음. groups(collectVendorGroups가 만든, 각 항목의
// 원본 행(sourceRow)까지 담고 있는 객체)를 받아서, "발주처" 칸을 실제로
// 고치면 그 그룹에 속한 모든 항목의 원본 행까지 값을 밀어넣어줌.
// 2026-11-15 N-159 ④(선혜님 결정 2: "직접 닫을 때까지 유지"): "지금 저장" 알림은 6초 뒤 저절로 사라지면
// 저장을 깜빡하기 쉬워서, 선혜님이 ✕나 "지금 저장"을 누를 때까지 유지. 한 번에 하나만 보이게 같은 자리 재사용.
// 2026-11-28 N-233(선혜님: "모든 발주서는 직접 열어서 수정하고 있는데 수정완료 저장이 제대로 안 되어 있는 거 같은데"): 발주서에서 직접 고친 칸을
// 닫기·인쇄·발주완료 때 customers.order_status.orderSnap.docEdits에 저장(글자만, 금액 없음)하고, 다시 열면 복원.
// 칸 위치(번호)+처음 글자(b)가 같을 때만 자동 복원 — 견적이 바뀐 칸은 덮지 않고 '이전에 고친 내용 불러오기' 안내만.
function dahVendorEditCells(root) {
  return Array.prototype.slice.call(root.querySelectorAll('[data-vendor] [contenteditable="true"]'));
}
function dahVendorMarkBase(root) {
  dahVendorEditCells(root).forEach(function(el){ /** @type {any} */ (el)._pvBase = String(el.innerText || '').trim(); });
}
// 2026-12-07 N-261 1단계(줄 무결성): 고친 칸을 '몇 번째 칸'이 아니라 '그 줄(줄 안 모든 칸의 처음 글자)'에 붙여 저장한다.
// 견적서에 줄이 추가·삭제·이동돼 칸 번호가 밀려도 다른 줄로 넘어가지 않게 함(예전: 번호+처음 글자만 맞으면 엉뚱한 줄에 들어감).
function dahVendorHash(str) {
  var h = 5381;
  for (var i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}
// 각 고칠 수 있는 칸의 줄 표시: {k: 줄 표시(문서 칸 + 줄 안 처음 글자 해시), c: 줄 안 칸 순서, n: 같은 줄이 여러 개일 때 몇 번째}
function dahVendorCellKeys(root) {
  var cells = dahVendorEditCells(root); var seen = {}; var seen2 = {}; var seen3 = {};
  // 2026-12-22 N-415(선혜님: 블라인드 발주서에서 원단명(노란 칸)+끈길이를 고쳤는데 다시 열면 끈길이만 남음): 끈길이·손잡이·하단바·코멘트·원단 마수/원단코드처럼
  // 견적서로 되돌려 쓰는 칸은 저장 뒤 '처음 글자'가 바뀐다. 줄 표시(k)에 그 글자가 들어 있으면 다시 열 때 줄 표시가 달라져 같은 줄의 다른 고침(원단명)이 못 붙었다.
  // 그래서 되돌려 쓰는 칸을 뺀 줄 표시(k2)를 함께 저장하고, k가 안 맞으면 k2로 찾는다.
  var WB = /^(handle|cord|bar|comment|fname|fqty|pinfo)$/;
  return cells.map(function(el){
    var tr = el.closest ? el.closest('tr') : null;
    var blk = el.closest('[data-vendor]'); var vname = blk ? String(blk.getAttribute('data-vendor') || '') : '';
    if (!tr) { // 표 밖의 자유 글 칸(발주 비고 문구 등): 줄이 없으므로 '발주처 + 칸 종류 + 몇 번째'로 구분
      var fk = dahVendorHash(vname + '#free#' + String(el.className || '')); var fs = fk + ':-1'; seen[fs] = (seen[fs] || 0) + 1;
      return { k: fk, c: -1, n: seen[fs], k2: fk, n2: seen[fs], k3: fk, n3: seen[fs] };
    }
    var parts = []; var parts2 = [];
    Array.prototype.forEach.call(tr.children, function(td){
      if (td.querySelector && td.querySelector('select,input,button')) { parts.push(''); parts2.push(''); return; }
      var b = /** @type {any} */ (td)._pvBase;
      var t = typeof b === 'string' ? b : String(td.textContent || '').trim();
      parts.push(t);
      var ed = td.getAttribute ? String(td.getAttribute('data-ed') || '') : '';
      parts2.push(WB.test(ed) ? '' : t);
    });
    var c = Array.prototype.indexOf.call(tr.children, el);
    var k = dahVendorHash(vname + '#' + parts.join('|'));
    var k2 = dahVendorHash(vname + '#' + parts2.join('|'));
    var sk = k + ':' + c; seen[sk] = (seen[sk] || 0) + 1;
    var sk2 = k2 + ':' + c; seen2[sk2] = (seen2[sk2] || 0) + 1;
    // 2026-12-22 N-415 쌍둥이: 발주서에서 '거래처'를 바꾸면(견적서로 되돌려 씀) 그 줄이 다른 거래처 블록으로 옮겨가 줄 표시가 달라진다 → 거래처 이름도 뺀 k3
    var k3 = dahVendorHash('#' + parts2.join('|'));
    var sk3 = k3 + ':' + c; seen3[sk3] = (seen3[sk3] || 0) + 1;
    return { k: k, c: c, n: seen[sk], k2: k2, n2: seen2[sk2], k3: k3, n3: seen3[sk3] };
  });
}
function dahVendorCollectEdits(root) {
  var items = []; var keys = dahVendorCellKeys(root);
  dahVendorEditCells(root).forEach(function(el, i){
    var b = /** @type {any} */ (el)._pvBase; var v = String(el.innerText || '').trim();
    if (typeof b === 'string' && v !== b && v.length <= 2000) {
      var it = { i: i, b: b, v: v }; var kk = keys[i];
      if (kk) { it.k = kk.k; it.c = kk.c; it.n = kk.n; it.k2 = kk.k2; it.n2 = kk.n2; it.k3 = kk.k3; it.n3 = kk.n3; }
      items.push(it);
    }
  });
  return items;
}
// 고친 칸 저장용 patch를 만든다(없으면 null). 발주완료·인쇄 버튼은 이 patch를 발주 기록과 '한 번에' 저장(2026-11-28 N-236: 두 번 나눠 쓰면 서로 덮을 수 있음)
function dahVendorEditsSig(list) { // N-314 M-A: 서버에서 읽은 고침과 같은지 비교하는 표시(순서 무관)
  return (list || []).map(function(it){ return [it.k || '', it.c, it.n, it.i, it.b, it.v].join('|'); }).sort().join('\n');
}
function dahVendorDocEditsPatch(root) {
  try {
    var items = dahVendorCollectEdits(root);
    var had = (/** @type {any} */ (window))._dahVendorSavedEditCount || 0;
    // 2026-12-12 N-312(선혜님: 장지윤 발주서 고친 내용이 저장했는데 사라짐): 견적이 바뀌어 화면에 못 넣은 '예전에 고친 내용'(복원 때 stale)은 지우지 않고 함께 저장한다.
    // 같은 줄·칸(k·c·n)을 이번에 새로 고쳤으면 새 값이 이기고(예전 것은 뺌), 줄 표시 없는 예전 기록은 같은 칸 번호(i)를 새로 고친 경우만 뺀다.
    // N-314: 서버 기록을 아직 못 불러왔거나 실패했으면 고친 칸을 서버에 쓰지 않는다(옛 고침을 덮을 수 있음). 화면 값은 그대로이고 안내만 띄운다.
    var rs = (/** @type {any} */ (window))._dahVendorRestoreState;
    var curCid = window._estEditState && window._estEditState.estSaveCustomerId;
    if (rs === 'pending' || rs === 'failed' || (curCid && String(curCid) !== String((/** @type {any} */ (window))._dahVendorRestoreCid))) { // N-314 M1: 열 때 없던 고객 번호가 나중에 생기면 서버 기록을 안 읽은 것이므로 막음
      if (items.length > 0 && typeof dahShowVendorSavedToast === 'function') { try { dahShowVendorSavedToast('서버에서 이전에 고친 내용을 아직 불러오지 못해, 이번에 고친 칸은 저장하지 않았어요. 잠시 뒤 발주서를 다시 열어 고쳐 주세요.', true); } catch (eT) {} }
      return null;
    }
    var kept = (/** @type {any} */ (window))._dahVendorKeptStale || [];
    if (kept.length) {
      var have = {}; var haveI = {};
      items.forEach(function(it){ if (it.k) have[it.k + '|' + it.c + '|' + it.n] = 1; haveI[it.i] = 1; });
      kept.forEach(function(it){
        if (it.k ? have[it.k + '|' + it.c + '|' + it.n] : haveI[it.i]) return;
        items.push(it);
      });
    }
    if (items.length === 0 && had === 0) return null;
    // 2026-12-12 N-326(독립 검수): 서버에 저장돼 있던 고침 건수보다 줄어드는 저장은 확인 없이 내보내지 않는다(12-12 장지윤 건: 8→3→0건으로 줄어든 저장이 조용히 나감). 취소하면 false를 돌려줘 서버 값을 그대로 둔다.
    if (had > 0 && items.length < had) {
      var okShrink = true;
      try { okShrink = window.confirm('발주서에서 고친 내용이 서버에 저장된 ' + had + '건에서 ' + items.length + '건으로 줄어요.\n\n[확인] 줄어든 대로 저장\n[취소] 서버에 있는 고친 내용을 그대로 두고 저장 안 함'); } catch (eConf) { okShrink = false; }
      if (!okShrink) return false;
    }
    // N-314 M-A: 서버에 있던 고침과 완전히 같으면(고친 게 없음) 서버에 다시 쓰지 않음(마지막 수정 시각·수정자·알림이 괜히 바뀌는 것 방지)
    if (items.length > 0 && (/** @type {any} */ (window))._dahVendorLoadedSig && dahVendorEditsSig(items) === (/** @type {any} */ (window))._dahVendorLoadedSig) return null;
    (/** @type {any} */ (window))._dahVendorSavedEditCount = items.length;
    return { docEdits: { kind: 'vendor', items: items.slice(0, 200) } };
  } catch (e) { typeof reportClientError==='function' && reportClientError('발주서 고친 칸 모으기 실패: ' + (e && e.message || e)); return null; }
}
// 2026-12-12 N-328 안1(선혜님 승인 '안1만'): 제작 발주서에서 '원단정보' 칸을 고쳤으면, 발주 기록(orderSnap)의 그 줄 원단정보(i)에도 고친 글자를 넣는다.
// 발주 거래처 이름표(data-vendor)별로 '원래 글자(b)·고친 글자(v)'를 순서대로 모아 둔다(고친 게 하나도 없으면 null). 반영은 est-utils.js dahApplyEditedFabricInfo가 줄 수·원래 글자가 맞을 때만 함.
function dahVendorInfoCellEdits(root) {
  try {
    var out = {}; var any = false;
    Array.prototype.forEach.call(root.querySelectorAll('[data-vendor]'), function(block){
      var key = String(block.getAttribute('data-vendor') || '');
      var cs = block.querySelectorAll('[data-fi="1"]'); if (!cs.length) return;
      if (!out[key]) out[key] = [];
      Array.prototype.forEach.call(cs, function(el){
        var b = /** @type {any} */ (el)._pvBase; var v = String(el.innerText || '').trim();
        if (typeof b !== 'string') b = v;
        if (v !== b) any = true;
        out[key].push({ b: b, v: v });
      });
    });
    return any ? out : null;
  } catch (e) { typeof reportClientError==='function' && reportClientError('발주서 원단정보 칸 모으기 실패: ' + (e && e.message || e)); return null; }
}
// 발주서 고친 칸 patch(없으면 null, 취소면 false)에 원단정보 고침을 덧붙인다. 취소(false)는 그대로 돌려줌.
function dahVendorPatchWithInfo(patch, root) {
  if (patch === false) return false;
  var info = dahVendorInfoCellEdits(root);
  if (!info) return patch;
  return Object.assign({}, patch || {}, { infoCells: info });
}
function dahVendorSaveDocEdits(root) {
  try {
    var patch = dahVendorDocEditsPatch(root);
    if (patch && typeof updateOrderStatus === 'function') updateOrderStatus({}, undefined, patch);
  } catch (e) { typeof reportClientError==='function' && reportClientError('발주서 고친 칸 저장 실패: ' + (e && e.message || e)); }
}
function dahVendorRestoreEdits(root, content, tries) {
  var cid = window._estEditState && window._estEditState.estSaveCustomerId;
  // 2026-12-12 N-314(N-312 검수 높음): 서버 기록을 '불러오는 중/실패'인 채 저장하면 서버의 옛 고침이 통째로 덮이므로 상태를 둔다(done일 때만 고친 칸 저장).
  var fail = function () { if (!root.isConnected) return; if ((tries || 0) < 2) setTimeout(function(){ if (root.isConnected) dahVendorRestoreEdits(root, content, (tries || 0) + 1); }, 800); else (/** @type {any} */ (window))._dahVendorRestoreState = 'failed'; };
  if (!tries) (/** @type {any} */ (window))._dahVendorRestoreCid = cid || ''; // N-314 M1: 열 때의 고객 번호 기억
  if (!cid || typeof SUPABASE_URL === 'undefined') { (/** @type {any} */ (window))._dahVendorRestoreState = 'done'; return; }
  try {
    var x = new XMLHttpRequest();
    x.open('GET', SUPABASE_URL + '/rest/v1/customers?id=eq.' + encodeURIComponent(cid) + '&select=order_status', true);
    x.timeout = 6000;
    x.setRequestHeader('apikey', SUPABASE_KEY);
    x.setRequestHeader('Authorization', 'Bearer ' + (typeof getAuthToken === 'function' ? getAuthToken() : SUPABASE_KEY));
    x.onerror = fail; x.ontimeout = fail;
    x.onload = function () {
      try {
        if (x.status < 200 || x.status >= 300) { fail(); return; }
        var rows = JSON.parse(x.responseText || '[]'); var os = rows && rows[0] && rows[0].order_status;
        var de = os && os.orderSnap && os.orderSnap.docEdits; var items = de && de.items;
        if (cid && rows && rows.length === 0) { fail(); return; } // N-314 L2: 고객 id가 있는데 행이 안 보이면(권한·토큰 문제 가능) 완료로 보지 않음
        if (!items || !items.length || !root.isConnected) { if (root.isConnected) (/** @type {any} */ (window))._dahVendorRestoreState = 'done'; return; }
        (/** @type {any} */ (window))._dahVendorSavedEditCount = items.length; (/** @type {any} */ (window))._dahVendorLoadedSig = dahVendorEditsSig(items);
        var cells = dahVendorEditCells(root); var stale = []; var legacyKeep = []; var structSkipped = 0; var ckeys = dahVendorCellKeys(root);
        items.forEach(function(it){
          if (it.k) {
            // 2026-12-07 N-261: 줄 표시(k·c·n)가 같은 칸에만 넣는다 — 줄이 바뀌었거나 없어졌으면 넣지 않고 안내만
            var idx = -1;
            for (var q = 0; q < cells.length; q++) { var ck = ckeys[q]; if (ck && ck.k === it.k && ck.c === it.c && ck.n === it.n) { idx = q; break; } }
            // 2026-12-22 N-415: 되돌려 쓴 칸(끈길이 등)의 글자가 바뀌어 k가 안 맞으면, 되돌려 쓰는 칸을 뺀 k2로 같은 줄을 찾는다
            if (idx < 0 && it.k2) { for (var q2 = 0; q2 < cells.length; q2++) { var ck2 = ckeys[q2]; if (ck2 && ck2.k2 === it.k2 && ck2.c === it.c && ck2.n2 === it.n2) { idx = q2; break; } } }
            // 2026-12-27 N-429(독립 검수 [4]): 거래처 이름 없는 k3는 블록을 가로질러 같을 수 있으므로 '문서에 딱 한 칸'일 때만 같은 줄로 본다(여럿이면 안내만)
            if (idx < 0 && it.k3) { var h3 = []; for (var q4 = 0; q4 < cells.length; q4++) { var ck4 = ckeys[q4]; if (ck4 && ck4.k3 === it.k3 && ck4.c === it.c) h3.push(q4); } if (h3.length === 1) idx = h3[0]; }
            // 2026-12-27 N-429 [3]: 아래 예전 기록 fallback은 공간·원단·사이즈 칸을 제외한다(N-254 규칙과 같게)
            // 예전에 저장된 기록(k2 없음): 같은 칸 위치(c)에서 처음 글자(b)가 같은 칸이 문서에 딱 하나일 때만 같은 칸으로 본다(여럿이면 엉뚱한 줄 방지로 안내만)
            if (idx < 0 && !it.k2) { var hits = []; for (var q3 = 0; q3 < cells.length; q3++) { var ck3 = ckeys[q3]; if (ck3 && ck3.c === it.c && it.c >= 0 && /** @type {any} */ (cells[q3])._pvBase === it.b && !/^(pspace|pname|psize)$/.test(cells[q3].getAttribute('data-ed') || '')) hits.push(q3); } if (hits.length === 1) idx = hits[0]; }
            var el2 = idx >= 0 ? cells[idx] : null;
            // 견적서에 이미 같은 값이 들어 있으면(끈길이처럼 되돌려 쓴 칸) 넣을 것도 안내할 것도 없다
            if (el2 && String(el2.innerText || '').trim() === it.v && it.v !== it.b) return;
            // 2026-12-08 N-268(선혜님 '저거는 저장도 안 되는 상황'): 줄 표시(k·c·n)까지 정확히 같은 공간·원단·사이즈 칸은 고친 값을 되살린다(줄이 바뀌었으면 위에서 못 찾아 stale 안내). 노란 칸 표시도 다시 켬.
            if (el2 && String(el2.innerText || '').trim() === it.b && it.b === /** @type {any} */ (el2)._pvBase) {
              el2.innerText = it.v;
              if (/^(pspace|pname|psize)$/.test(el2.getAttribute('data-ed') || '')) { try { el2.dispatchEvent(new Event('focusout', { bubbles: true })); } catch (eF) {} }
            }
            else stale.push(it);
            return;
          }
          // 줄 표시 없이 저장돼 있던 예전 기록: 칸 번호만으로는 어느 줄인지 알 수 없어 자동으로 넣지 않음(아래 안내에서 확인 후 넣기)
          var el = cells[it.i];
          if (el && /^(pspace|pname|psize)$/.test(el.getAttribute('data-ed') || '')) { structSkipped++; legacyKeep.push(it); return; } // 2026-12-07 N-254: 공간·원단·사이즈는 견적서가 기준 — 예전에 고친 값을 자동으로 넣지 않음
          stale.push(it);
        });
        (/** @type {any} */ (window))._dahVendorKeptStale = stale.concat(legacyKeep); // N-312: 못 넣은 옛 고침은 다음 저장 때 지우지 않고 함께 저장
        if (structSkipped) {
          var bar2 = document.createElement('div');
          bar2.style.cssText = 'width:100%;max-width:640px;background:#FDECEA;border:1px solid #C0392B;border-radius:8px;padding:10px 14px;margin-bottom:12px;font-size:12px;color:#8E2A1F;line-height:1.6';
          bar2.textContent = '줄 표시 없이 저장돼 있던 예전 공간·원단·사이즈 수정 ' + structSkipped + '건은 어느 줄인지 알 수 없어 넣지 않았어요. 필요하면 이 발주서에서 다시 고쳐 주세요(고친 칸은 이제 줄 기준으로 저장·복원돼요).';
          content.insertBefore(bar2, content.firstChild);
        }
        if (stale.length) {
          var bar = document.createElement('div');
          bar.style.cssText = 'width:100%;max-width:640px;background:#FFF8E1;border:1px solid #E0B94A;border-radius:8px;padding:10px 14px;margin-bottom:12px;font-size:12px;color:#7A5B00;line-height:1.6';
          bar.appendChild(document.createTextNode('이전에 고친 내용 ' + stale.length + '건은 견적이 바뀌어 자동으로 넣지 않았어요. '));
          var btn = document.createElement('button'); btn.textContent = '이전에 고친 내용 불러오기';
          btn.style.cssText = 'padding:4px 10px;border:1px solid #C99700;background:#fff;border-radius:4px;cursor:pointer;font-size:12px';
          btn.onclick = function(){ var cs = dahVendorEditCells(root); stale.forEach(function(it){ if (!it.k && cs[it.i] && String(cs[it.i].innerText || '').trim() === it.b) cs[it.i].innerText = it.v; }); bar.remove(); }; // 2026-12-07 N-261: 줄 표시 없는 예전 기록만, 처음 글자가 같은 칸에만
          if (stale.some(function(it){ return !it.k; })) bar.appendChild(btn);
          var lost = stale.filter(function(it){ return it.k; }).map(function(it){ return '"' + it.b + '" → "' + it.v + '"'; }).slice(0, 5);
          if (lost.length) bar.appendChild(document.createTextNode(' (그 줄이 바뀌었거나 없어져 넣지 못한 값: ' + lost.join(', ') + ')'));
          content.insertBefore(bar, content.firstChild);
        }
        if (root.isConnected) (/** @type {any} */ (window))._dahVendorRestoreState = 'done'; // N-314 M2: 복원 처리가 끝까지 간 뒤에만 완료(중간에 예외가 나면 fail 쪽으로)
      } catch (e) { if ((/** @type {any} */ (window))._dahVendorRestoreState !== 'done') fail(); }
    };
    x.send();
  } catch (e) { (/** @type {any} */ (window))._dahVendorRestoreState = 'failed'; }
}
// 2026-11-28 N-218(선혜님: "발주 때 고친 값은 저장되어야 해"): 발주서에서 견적서로 되돌려 쓴 값이 있으면((/** @type {any} */ (window))._dahVendorPendingWrites) 발주완료 때 견적서 저장을 함께 실행. 한 번 저장하면 카운트를 비움.
function dahSaveEstimateIfVendorEdited() {
  var n = (/** @type {any} */ (window))._dahVendorPendingWrites || 0;
  if (n <= 0) return false;
  (/** @type {any} */ (window))._dahVendorPendingWrites = 0;
  if (typeof saveEstimate === 'function') { try { saveEstimate(); return true; } catch (e) { console.warn('발주완료 때 견적서 저장 실패:', e); } }
  return false;
}
function dahShowVendorSavedToast(msg, noSaveBtn) {
  var old = document.getElementById('pv-saved-toast');
  if (old) old.remove();
  var toast = document.createElement('div');
  toast.id = 'pv-saved-toast';
  toast.className = 'print-hide';
  toast.style.cssText = 'position:fixed;bottom:20px;left:50%;transform:translateX(-50%);background:#282828;color:#fff;padding:10px 16px;border-radius:20px;font-size:12px;z-index:10001;display:flex;align-items:center;gap:10px;width:max-content;max-width:calc(100vw - 24px);box-sizing:border-box;box-shadow:0 4px 14px rgba(0,0,0,0.25)';
  var msgSpan = document.createElement('span');
  msgSpan.textContent = msg;
  var saveBtn = document.createElement('button');
  saveBtn.textContent = '지금 저장';
  saveBtn.style.cssText = 'background:#fff;color:#282828;border:none;border-radius:14px;padding:4px 10px;font-size:11px;font-weight:700;cursor:pointer;font-family:inherit;white-space:nowrap';
  saveBtn.onclick = function(){
    toast.remove();
    if (typeof saveEstimate === 'function') saveEstimate();
  };
  var xBtn = document.createElement('button');
  xBtn.textContent = '✕';
  xBtn.setAttribute('aria-label', '알림 닫기');
  xBtn.style.cssText = 'background:none;color:#fff;border:none;font-size:13px;cursor:pointer;padding:2px 4px;font-family:inherit';
  xBtn.onclick = function(){ toast.remove(); };
  toast.appendChild(msgSpan);
  if (!noSaveBtn) toast.appendChild(saveBtn); // N-314 M3: 고친 칸 저장 안내에는 '지금 저장'(견적서 저장)을 달지 않음
  toast.appendChild(xBtn);
  document.body.appendChild(toast);
}

// 2026-11-15 N-159 ④: 블라인드 발주서에서 고친 칸의 처리 규칙(선혜님 결정 1: "A만 저장·B는 표시만").
//  A(원본에 저장): 손잡이·끈길이·하단바·코멘트 — 값이 가격에 영향 없는 칸. 열었을 때의 원본 값이 그대로일 때만 씀(그 사이 견적서가 바뀌었으면 건드리지 않음).
//  B(저장 안 함, 표시만): 사이즈·수량·원단명 — 가격이 바뀔 수 있어 견적서 본문에서만 고치게 함. 고치면 노란 표시 + 닫을 때 경고.
//  C(그 외 칸): 인쇄용 문구일 뿐이라 원래대로 둠.
function dahBlindFieldRules() {
  var A = {
    handle: { sel: '.handle-dir', raw: 'rawHandle' },
    cord:   { sel: '.b-cord-length', raw: 'rawCord' },
    bar:    { sel: '.b-bottom-bar', raw: 'rawBar' },
    comment:{ sel: '.b-comment', raw: 'rawComment' }
  };
  return A;
}
// 화면 글자 → 원본에 넣을 값. null이면 "되돌려 쓸 수 없는 글자"(표시만).
function dahBlindFieldToSource(field, text, item) {
  var t = String(text == null ? '' : text).replace(/\s+/g, ' ').trim();
  if (t === '—') t = '';
  if (field === 'handle') {
    if (t === '') return '';
    var base = (t === '기타' || t === '노코드') ? t : t.replace(/잡이$/, '');
    return (['좌손', '우손', '노코드', '기타'].indexOf(base) >= 0) ? base : null;
  }
  if (field === 'comment') {
    var opt = String(item.rawOpt || '').trim();
    if (!opt) return t;
    if (t === opt) return '';
    if (t.indexOf(opt + ' / ') === 0) return t.slice(opt.length + 3);
    return null; // 옵션 글자를 지웠거나 바꿨으면 어디에 저장할지 알 수 없음 → 표시만
  }
  return t; // cord / bar
}
// 2026-12-15 N-347(N-346 쌍둥이 점검): 발주서 칸 글자는 textContent가 아니라 '보이는 글자'(innerText)로 읽는다. textContent는 줄바꿈(<br>·<div>)으로 적은 칸의 줄 사이를 붙여서
// 'KR217'↵'10.2마'가 '21710.2마'가 되는 식으로 견적서에 잘못 되돌려 써졌음. 줄바꿈은 공백 하나로 바꾼다(줄바꿈이 없는 칸은 예전과 똑같은 글자).
function dahCellText(td) {
  var t = td && td.innerText; if (t == null) t = td ? td.textContent : '';
  return String(t || '').replace(/\s*\n+\s*/g, ' ');
}
function wireVendorFieldEdit(container, groups) {
  var RULES = dahBlindFieldRules();
  var B_FIELDS = { name: 1, size: 1, qty: 1, pspace: 1, pname: 1, psize: 1 }; // 2026-12-07 N-254: 캔가공소 표의 공간·원단·제작사이즈도 포함
  if (!document.getElementById('pv-diff-style')) {
    var st = document.createElement('style');
    st.id = 'pv-diff-style';
    st.textContent = '@media screen{td[data-diff]{background:#FFF3BF !important;outline:1px dashed #C99700}}';
    document.head.appendChild(st);
  }
  function markDiff(td, on, why) {
    if (on) { td.setAttribute('data-diff', '1'); td.title = why; }
    else { td.removeAttribute('data-diff'); td.removeAttribute('title'); }
  }
  container.querySelectorAll('td[data-ed]').forEach(function(td){
    td.setAttribute('data-orig', dahCellText(td));
    td.addEventListener('focusout', function(){
      var block = td.closest('[data-vendor]');
      if (!block) return;
      var groupItems = groups[block.getAttribute('data-vendor')];
      var item = groupItems && groupItems[parseInt(td.getAttribute('data-ed-idx'), 10)];
      var field = td.getAttribute('data-ed');
      var now = dahCellText(td);
      var orig = td.getAttribute('data-orig') || '';
      if (!item) return;
      // 2026-11-28 N-218(선혜님: "마수·원단코드는 발주 때마다 고치는데 저장은 되어야 해"): 원단 발주서 표의 마수(수량)·원단코드(원단명)는 견적서의 '원단량'·'원단코드' 칸에 되돌려 씀. 폭수(견적 수량)·금액 계산과 무관한 칸.
      if (field === 'fname' || field === 'fqty') {
        var fIsQty = field === 'fqty';
        var fInput = /** @type {HTMLInputElement|null} */ (item.sourceRow && item.sourceRow.querySelector(fIsQty ? item.yardageField : item.codeField));
        var fRaw = String((fIsQty ? item.rawYardage : item.rawFabric) == null ? '' : (fIsQty ? item.rawYardage : item.rawFabric));
        var fNow = String(now).replace(/\s+/g, ' ').trim();
        if (fIsQty) { fNow = fNow.replace(/\s*\([\d,]+원\)\s*$/, '').trim(); if (fNow === '—') fNow = ''; }
        else {
          var fCol = String(item.color == null ? '' : item.color).trim();
          if (fCol && fCol !== '—' && fCol !== '-' && fNow.slice(-(fCol.length + 3)) === ' (' + fCol + ')') fNow = fNow.slice(0, fNow.length - fCol.length - 3).trim();
        }
        var fOrigText = String(orig).replace(/\s+/g, ' ').trim();
        if (now.trim() === orig.trim()) { markDiff(td, false); return; }
        if (!fInput) { markDiff(td, true, '원본 칸을 찾지 못해 저장하지 못했어요 — 인쇄용으로만 바뀝니다'); return; }
        if (!fIsQty && fNow === '') { markDiff(td, true, '원단코드를 비우면 견적서에 되돌려 쓸 수 없어요 — 인쇄용으로만 바뀝니다'); return; }
        if (String(fInput.value || '') !== fRaw) {
          markDiff(td, true, '그 사이 견적서의 값이 바뀌어서 덮어쓰지 않았어요 — 인쇄용으로만 바뀝니다');
          dahShowVendorSavedToast('⚠️ 견적서의 값이 그 사이 바뀌어서 이 칸은 원본에 저장하지 않았어요(인쇄용으로만 바뀜).');
          return;
        }
        fInput.value = fNow;
        if (fIsQty) item.rawYardage = fNow; else item.rawFabric = fNow;
        td.setAttribute('data-orig', now);
        markDiff(td, false);
        (/** @type {any} */ (window))._dahVendorPendingWrites = ((/** @type {any} */ (window))._dahVendorPendingWrites || 0) + 1;
        dahShowVendorSavedToast('✅ "' + (item.space || '') + '" 원단 ' + (fIsQty ? '마수' : '원단코드') + '를 견적서에 반영했어요. 저장을 눌러야 확정돼요.');
        return;
      }
      // 2026-12-15 N-342(선혜님: "원단정보 칸 끝의 마수를 고치면 원단 발주서·견적서 원단량도 같이 바뀌게"): 제작 발주서 원단정보 칸 끝의 'N마'를 견적서 원단량(.c-yardage)에 되돌려 씀. 끝이 숫자+마가 아니면 메모로만 두고, 그 사이 견적서 값이 바뀌었으면 덮어쓰지 않고 노랗게 표시(N-218과 같은 안전장치).
      if (field === 'pinfo') {
        // 2026-12-15 N-346(선혜님 실사용: 업체↵제품명↵마수 줄바꿈으로 적으니 원단량이 '21710.2마'처럼 붙어 저장됨 — textContent는 줄바꿈 칸의 줄 사이를 붙임): 칸 글자는 보이는 대로(innerText) 읽고 줄바꿈은 공백 하나로 바꾼다.
        // 형식 '업체 원단명 마수'(견적서가 자동으로 조립하는 순서 그대로)면 원단명은 견적서 원단코드 칸에, 마수는 원단량 칸에 되돌려 쓴다(원단 발주서에도 같이 나옴).
        var pInput = /** @type {HTMLInputElement|null} */ (item.infoRow && item.infoRow.querySelector(item.infoYardageField));
        var pCode = /** @type {HTMLInputElement|null} */ (item.infoRow && item.infoRow.querySelector('.c-fabric'));
        var pRaw = String(item.rawYardage == null ? '' : item.rawYardage);
        var pRawCode = String(item.rawFabric == null ? '' : item.rawFabric);
        var pNow = String(td.innerText || '').replace(/\s+/g, ' ').trim();
        if (pNow === orig.replace(/\s+/g, ' ').trim()) { markDiff(td, false); return; }
        var pm = /(\d+(?:\.\d+)?)\s*마\s*$/.exec(pNow);
        if (!pm || !pInput) { markDiff(td, false); return; }
        var pVal = pm[1] + '마';
        // 원단명(가운데 글자): 맨 앞이 이 줄의 업체 이름과 같고 가운데에 글자가 있을 때만 인식
        var pVendor = String(item.infoVendor || '캔');
        var pHead = pNow.slice(0, pm.index).trim();
        var pCodeNew = null;
        if (pCode && pHead.indexOf(pVendor + ' ') === 0) { var mid = pHead.slice(pVendor.length).trim(); if (mid) pCodeNew = mid; }
        var qtyChange = pVal !== pRaw; var codeChange = pCodeNew !== null && pCodeNew !== pRawCode;
        if (!qtyChange && !codeChange) { markDiff(td, false); return; }
        if ((qtyChange && String(pInput.value || '') !== pRaw) || (codeChange && String(pCode.value || '') !== pRawCode)) {
          markDiff(td, true, '그 사이 견적서의 값이 바뀌어서 덮어쓰지 않았어요 — 이 칸 글자만 바뀝니다');
          dahShowVendorSavedToast('⚠️ 견적서의 값이 그 사이 바뀌어서 원단명·마수는 원본에 저장하지 않았어요(이 칸 글자만 바뀜).');
          return;
        }
        // 2026-12-15 N-345(선혜님: "업체+제품명+마수로 적고 닫았다 다시 열면 일부만 남아"): 견적서 값이 바뀌면 다시 열 때 이 줄의 '처음 글자'(자동 조립 글자)도 바뀌어, 저장된 고침이 '견적이 바뀜'으로 버려진다.
        // 처음 글자(_pvBase)를 새 값 기준(견적서가 자동 조립하는 방식 그대로)으로 미리 바꿔 두어야 다시 열 때 적은 글자가 그대로 복원된다.
        var newCode = codeChange ? pCodeNew : pRawCode;
        /** @type {any} */ (td)._pvBase = [pVendor, newCode, pVal].filter(Boolean).join(' ');
        if (qtyChange) { pInput.value = pVal; item.rawYardage = pVal; }
        if (codeChange) { pCode.value = pCodeNew; item.rawFabric = pCodeNew; }
        td.setAttribute('data-orig', now);
        markDiff(td, false);
        (/** @type {any} */ (window))._dahVendorPendingWrites = ((/** @type {any} */ (window))._dahVendorPendingWrites || 0) + 1;
        dahShowVendorSavedToast('✅ "' + (item.space || '') + '" ' + (codeChange ? '원단명 ' + pCodeNew + ' · ' : '') + '원단량 ' + pVal + '을(를) 견적서에 반영했어요. 저장을 눌러야 확정돼요.');
        return;
      }
      if (B_FIELDS[field]) {
        markDiff(td, now.trim() !== orig.trim(), '견적서 원본과 다르게 인쇄돼요 (저장 안 됨) — 사이즈·수량·원단명은 견적서에서 고쳐 주세요');
        dahRefreshStructBanner(container); // 2026-12-07 N-261 3단계: 화면 캡처로 보내도 보이게 문서 맨 위에 항상 표시
        return;
      }
      var rule = RULES[field];
      if (!rule || !item.sourceRow) return;
      if (now.trim() === orig.trim()) { markDiff(td, false); return; }
      var val = dahBlindFieldToSource(field, now, item);
      if (val === null) { markDiff(td, true, '이 글자는 견적서에 되돌려 저장할 수 없어요 — 인쇄용으로만 바뀝니다'); return; }
      var input = item.sourceRow.querySelector(rule.sel);
      if (!input) { markDiff(td, true, '원본 칸을 찾지 못해 저장하지 못했어요 — 인쇄용으로만 바뀝니다'); return; }
      if (String(input.value || '') !== String(item[rule.raw] || '')) {
        markDiff(td, true, '그 사이 견적서의 값이 바뀌어서 덮어쓰지 않았어요 — 인쇄용으로만 바뀝니다');
        dahShowVendorSavedToast('⚠️ 견적서의 값이 그 사이 바뀌어서 이 칸은 원본에 저장하지 않았어요(인쇄용으로만 바뀜).');
        return;
      }
      if (input.tagName === 'SELECT' && val !== '' && !Array.from(input.options).some(function(o){ return o.value === val; })) {
        markDiff(td, true, '견적서 선택칸에 없는 값이라 저장하지 못했어요 — 인쇄용으로만 바뀝니다');
        return;
      }
      input.value = val;
      item[rule.raw] = val;
      td.setAttribute('data-orig', now);
      markDiff(td, false);
      (/** @type {any} */ (window))._dahVendorPendingWrites = ((/** @type {any} */ (window))._dahVendorPendingWrites || 0) + 1; // N-218: 발주완료 누를 때 견적서 저장 여부 판단용
      dahShowVendorSavedToast('✅ "' + (item.space || '') + '" 항목을 견적서에 반영했어요. 저장을 눌러야 확정돼요.');
    });
  });
}
// 2026-12-07 N-254: 견적서가 기준인 칸(캔가공소 표의 공간·원단·제작사이즈)이 처음 값과 달라졌는지 직접 비교(노란 표시에 기대지 않음)
function dahStructDiffCells(container) {
  var out = [];
  if (!container) return out;
  container.querySelectorAll('td[data-ed="pspace"],td[data-ed="pname"],td[data-ed="psize"]').forEach(function(td){
    if (dahCellText(td).trim() !== String(td.getAttribute('data-orig') || '').trim()) out.push(td);
  });
  return out;
}
// 2026-12-07 N-261 3단계(선혜님: 발주서는 화면 캡처해서 카톡으로 보냄): 견적서와 다른 칸이 있으면 문서 맨 위에 빨간 띠를 항상 보여, 캡처에도 그대로 찍히게 함(없으면 띠 없음).
function dahRefreshStructBanner(container) {
  if (!container) return;
  var n = dahStructDiffCells(container).length;
  var bar = container.querySelector('#pv-diff-banner');
  if (!n) { if (bar) bar.remove(); return; }
  if (!bar) {
    bar = document.createElement('div'); bar.id = 'pv-diff-banner'; bar.className = 'print-hide';
    bar.setAttribute('contenteditable', 'false');
    bar.style.cssText = 'background:#FDECEA;border:2px solid #C0392B;color:#8E2A1F;border-radius:8px;padding:10px 14px;margin-bottom:12px;font-size:13px;font-weight:700;line-height:1.6;text-align:center';
    container.insertBefore(bar, container.firstChild);
  }
  bar.textContent = '✏️ 발주서에서 직접 고친 칸 ' + n + '개 (노란 칸) — 견적서와 다르게 나가요. 견적서에는 반영되지 않아요';
}
// 닫을 때 쓰는 경고용: 원본과 다르게 인쇄될 칸 수
function dahCountDiffCells(container) {
  return container ? container.querySelectorAll('td[data-diff]').length : 0;
}

function wireVendorNameEdit(container, groups) {
  // 2026-09-14(선혜님 - "블라인드는 한번 수정해도 다시 초기화 해버리네"로
  // 발견): 재현해보니 편집 자체는 문제없이 반영되고 있었음 - 진짜 원인은
  // 이 편집이 "지금 열려있는 견적서 화면"에만 반영되고, 실제 저장
  // (saveEstimate)은 완전히 별도 단계였다는 것. 저장을 깜빡하고 창을
  // 닫거나 나중에 다시 열면(특히 대시보드 "상세보기"로 새로 열 때마다
  // 서버에서 새로 불러오므로) 당연히 저장 안 된 예전 값(미지정)으로
  // "초기화된 것처럼" 보임 - 이 토스트에 "지금 저장" 버튼을 바로 붙여서
  // 그 자리에서 바로 저장까지 끝낼 수 있게 함.
  var showVendorSavedToast = dahShowVendorSavedToast; // 2026-11-15 N-159 ④: 6초 뒤 사라지던 토스트를 직접 닫을 때까지 유지(위 최상위 함수)
  // 2026-09-15(선혜님 - "미지정을 지정해도 계속 뜨잖아... 다단다에서는
  // 블라인드 업체명이 보이는데" 로 발견 — 실제로는 데이터는 정확히
  // 저장되고 있었음(시공의뢰서엔 이미 정확히 나오고 있었던 게 그 증거).
  // 진짜 문제는 발주서 화면 위쪽의 "⚠️ 미지정" 경고 배너가 정적으로
  // 한 번만 그려지고, 그 뒤로 항목을 하나씩 고쳐도 전혀 다시 계산이
  // 안 되고 있었다는 것 - 데이터는 맞는데 화면(배너)만 계속 옛날 상태를
  // 보여주고 있었음. 항목을 고칠 때마다 그 그룹의 배너/헤더를 지금
  // 상태 기준으로 다시 그림.
  function refreshBlockBanner(block, groupItems) {
    var banner = block.querySelector('.pv-unassigned-banner');
    if (!banner) return;
    var vendors = groupItems.map(function(it){ return it.vendor || ''; });
    var allAssigned = vendors.length > 0 && vendors.every(function(v){ return !!v; });
    if (allAssigned) {
      var uniqueVendors = vendors.filter(function(v, i, arr){ return arr.indexOf(v) === i; });
      var label = uniqueVendors.length === 1 ? uniqueVendors[0] : '여러 거래처';
      banner.style.background = '#F5F2EE';
      banner.style.color = '#282828';
      banner.textContent = '거래처: ' + label;
      var headerField = block.querySelector('.pv-vendor-name-field');
      if (headerField) headerField.textContent = label;
    } else {
      banner.style.background = '#FBEAE7';
      banner.style.color = '#C0392B';
      banner.textContent = '⚠️ 일부 항목의 거래처가 아직 안 정해졌어요 — 빨간 글씨나 드롭다운을 확인해주세요';
    }
  }
  // 2026-09-14(선혜님 지적 - "된거니????": 레일/블라인드도 원단과 같은
  // 문제가 있었음 발견): 블라인드는 거래처가 <select>라 직접 타이핑하는
  // 방식(.pv-item-vendor-field)이 아니라 문서 안에 진짜 드롭다운
  // (.pv-item-vendor-select)을 넣었음 - 그 값을 고르면 바로 그 항목의
  // 원본 블라인드 행에 반영.
  container.querySelectorAll('.pv-item-vendor-select').forEach(function(sel){
    var block = sel.closest('[data-vendor]');
    if (!block) return;
    var vendorKey = block.getAttribute('data-vendor');
    var groupItems = groups[vendorKey];
    var idx = parseInt(sel.getAttribute('data-item-idx'), 10);
    var item = groupItems && groupItems[idx];
    if (!item || !item.sourceRow || !item.vendorField) return;
    sel.addEventListener('change', function(){
      var input = item.sourceRow.querySelector(item.vendorField);
      if (!input) return;
      var val = sel.value;
      if (val === '__custom__') {
        // 2026-09-14(선혜님 지적 - "발주처를 직접 안쓰고 선택하게 해야지"
        // 로 material도 드롭다운화 - 다만 등록 안 된 새 거래처를 써야
        // 하는 예외 상황도 있어서 "+ 직접 입력"으로 탈출구를 남김).
        val = prompt('거래처 이름을 입력해주세요:', '') || '';
        if (!val) { sel.value = item.vendor || ''; return; }
        var customOpt = document.createElement('option');
        customOpt.value = val; customOpt.textContent = val; customOpt.selected = true;
        sel.insertBefore(customOpt, sel.lastElementChild);
        // 2026-09-14("코드 모두 정리해" 중 공용 함수로 합치면서 발견):
        // 블라인드의 실제 원본 필드(.b-vendor)는 진짜 <select>라서, 여기
        // 등록 안 된 새 이름을 .value로 바로 넣으면 일치하는 <option>이
        // 없어 조용히 빈 값으로 되돌아감(값이 안 들어간 채 성공한 것처럼
        // 보임) - 원본이 실제 <select>일 때는 그쪽에도 같은 옵션을 먼저
        // 추가해야 함. 원단/레일의 원본 필드(<input>)는 이 문제가 없음.
        if (input.tagName === 'SELECT' && !Array.from(input.options).some(function(o){ return o.value === val; })) {
          var srcCustomOpt = document.createElement('option');
          srcCustomOpt.value = val; srcCustomOpt.textContent = val;
          input.appendChild(srcCustomOpt);
        }
      }
      input.value = val;
      item.vendor = val;
      sel.style.borderColor = val ? '#EEE6DC' : '#E4483A';
      sel.style.color = val ? '#282828' : '#C0392B';
      refreshBlockBanner(block, groupItems);
      showVendorSavedToast('✅ "' + (item.space||'') + '" 항목의 거래처를 반영했어요.');
    });
  });

  // 2026-09-14(선혜님 지시 - "원단도 드롭다운되게끔 해~ 블라인드처럼"):
  // 원단도 드롭다운(.pv-item-vendor-select)으로 바뀌면서 이 자유텍스트
  // 입력칸(.pv-item-vendor-field)을 만드는 코드가 더 이상 없음 - 이걸
  // 연결하던 아래 블록은 이제 아무 대상도 못 찾는 죽은 코드라 제거
  // (체크리스트 29번 - 죽은 코드 삭제 시 재스캔).

  var fields = container.querySelectorAll('.pv-vendor-name-field');
  fields.forEach(function(field){
    var block = field.closest('[data-vendor]');
    if (!block) return;
    var vendorKey = block.getAttribute('data-vendor');
    var groupItems = groups[vendorKey];
    if (!groupItems || !groupItems.length) return;
    // 캔가공소(제작)처럼 거래처가 견적서 행이 아니라 설정에서 오는
    // 항목은 여기서 고쳐도 반영할 곳이 없음 - 편집 자체를 막고 안내.
    var editableItems = groupItems.filter(function(it){ return it.sourceRow && it.vendorField; });
    if (editableItems.length === 0) {
      field.setAttribute('contenteditable', 'false');
      field.style.cursor = 'not-allowed';
      field.title = '이 거래처는 [설정 > 거래처 관리]에서 등록된 값이라 여기서는 못 고쳐요.';
      return;
    }
    field.addEventListener('blur', function(){
      var newVal = field.textContent.trim();
      if (newVal === vendorKey || (vendorKey.indexOf('미지정') === 0 && newVal === '')) return;
      // 2026-09-13(선혜님 - "전문업체 기준으로... 직접 다 확인" 요청 중
      // 직접 재현하다 발견): "미지정(원단)"은 실제로 같은 거래처라서
      // 묶인 게 아니라, 그냥 다들 거래처를 아직 안 정해서 우연히 같은
      // 이름표 아래 묶인 것뿐임 - 예를 들어 거실 커튼은 A업체, 안방
      // 커튼은 B업체로 각각 다르게 정해야 하는데, 여기서 한 번에 이름을
      // 바꾸면 서로 무관한 커튼들에 전부 같은 거래처가 조용히 들어가
      // 버림. 실제 거래처(이미 이름이 있던 경우)를 고칠 때는 상관없지만
      // (원래도 같은 거래처였으니), "미지정"에서 시작해서 여러 항목이
      // 걸려있을 땐 몇 개나 바뀌는지 미리 보여주고 확인받음.
      var distinctRows = editableItems.filter(function(it, i, arr){ return arr.indexOf(it) === arr.findIndex(function(x){ return x.sourceRow === it.sourceRow; }); });
      if (vendorKey.indexOf('미지정') === 0 && distinctRows.length > 1) {
        var spaces = distinctRows.map(function(it){ return it.space; }).join(', ');
        if (!confirm('"' + newVal + '"을(를) ' + distinctRows.length + '개 항목(' + spaces + ')에 한꺼번에 적용할까요?\n각자 다른 거래처라면 여기서 한 번에 바꾸지 말고, 견적서 행마다 따로 입력해주세요.')) {
          field.textContent = '';
          return;
        }
      }
      var applied = 0, rejected = 0;
      editableItems.forEach(function(it){
        var input = it.sourceRow.querySelector(it.vendorField);
        if (!input) return;
        if (it.vendorIsSelect) {
          // 2026-09-11: <select>는 등록된 거래처 중 하나로만 값을 바꿀 수
          // 있음 - 목록에 없는 이름을 적으면 선택이 풀려버려서(빈 값)
          // 오히려 원본을 망칠 수 있으므로, 등록된 옵션과 정확히 일치할
          // 때만 반영하고 아니면 거부.
          var matched = Array.from(input.options).some(function(opt){ return opt.value === newVal; });
          if (matched) { input.value = newVal; it.vendor = newVal; applied++; } else { rejected++; }
        } else {
          input.value = newVal;
          it.vendor = newVal;
          applied++;
        }
      });
      if (rejected > 0 && applied === 0) {
        alert('"' + newVal + '"은(는) 등록된 블라인드 거래처가 아니에요.\n거래처 관리에 먼저 등록하거나, 등록된 이름 그대로 입력해주세요.');
        field.textContent = vendorKey.indexOf('미지정') === 0 ? '' : vendorKey;
        return;
      }
      // 2026-09-11: 여기서 값을 바꾸는 건 "지금 열려있는 견적서 화면"까지만
      // 이고, Supabase 저장은 아직 안 된 상태 - 저장을 깜빡하면 다음에
      // 다시 열었을 때 이전 값으로 보임(2026-09-14 "다시 초기화" 지적으로
      // "지금 저장" 버튼을 토스트에 바로 붙임 - showVendorSavedToast 참고).
      // 2026-09-15(선혜님 - "미지정을 지정해도 계속 뜨잖아"로 발견): 값은
      // 정확히 반영되고 있었는데 경고 배너를 다시 계산 안 해서 계속
      // "미지정"으로 보이고 있었음 - 배너/헤더도 지금 상태로 갱신.
      refreshBlockBanner(block, groupItems);
      showVendorSavedToast('✅ 이 견적서의 거래처 칸에 "' + newVal + '"(으)로 반영했어요.');
    });
  });
}


// 이미 선언되어 있는데(실제 로직도 거기서 관리됨) 여기서도 동일하게
// 중복 선언되고 있었음 - 두 파일이 같은 페이지에서 함께 로드되므로
// 전역 변수가 두 곳에서 따로 초기화되는 혼란스러운 구조였음. 중복 제거.

