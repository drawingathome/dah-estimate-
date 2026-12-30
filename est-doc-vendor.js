/* ══════════════════════════════════════════════════
   DAH 견적서 앱 — 거래처별 발주서 문서 생성
   (buildVendorDocForOne, getVendorInfoIssues,
    applyVendorArrivalDefaults, collectVendorGroups,
    buildVendorHTML, openVendorOrderPicker, printForVendor,
    wireVendorNameEdit)
   2026-09-16: est-documents.js에서 분리됨(위 est-doc-customer.js
   상단 설명 참고).
   ══════════════════════════════════════════════════ */

// 총 수량: 모든 줄이 "숫자+같은 단위"로 읽힐 때만 더해서 보여줌(하나라도 못 읽으면 틀린 합계를 내지 않고 줄을 숨김)
function dahVendorQtySum(texts) {
  var unit = null, sum = 0;
  for (var i = 0; i < texts.length; i++) {
    var m = String(texts[i] == null ? '' : texts[i]).trim().match(/^([0-9]+(?:\.[0-9]+)?)\s*(마|개|조|세트|EA|ea)?(?:\s*\(.*\))?$/);
    if (!m || (unit !== null && (m[2] || '') !== unit)) return '';
    unit = m[2] || ''; sum += parseFloat(m[1]);
  }
  return texts.length ? (Math.round(sum * 100) / 100) + unit : '';
}
function dahVendorTotalRow(items, cols) {
  var total = dahVendorQtySum(items.map(function(it){ return it.qty; }));
  return '<tfoot class="pv-qty-total"' + (total ? '' : ' style="display:none"') + '><tr style="border-top:2px solid #2E2A26">'
    + '<td colspan="' + (cols - 1) + '" style="padding:10px 6px;font-weight:500;font-size:15px">총 수량</td>'
    + '<td class="pv-qty-sum" style="padding:10px 6px;text-align:right;font-weight:600;font-size:17px">' + escHtml(total) + '</td></tr></tfoot>';
}
// 수량 칸을 손으로 고치면 총 수량도 다시 계산
document.addEventListener('input', function(e) {
  var cell = e.target instanceof Element ? e.target.closest('.pv-qty') : null;
  var table = cell ? cell.closest('table') : null;
  var foot = table ? /** @type {HTMLElement|null} */ (table.querySelector('.pv-qty-total')) : null;
  if (!table || !foot) return;
  var total = dahVendorQtySum(Array.prototype.map.call(table.querySelectorAll('.pv-qty'), function(td){ return td.textContent; }));
  var sumCell = foot.querySelector('.pv-qty-sum');
  if (sumCell) sumCell.textContent = total;
  foot.style.display = total ? '' : 'none';
});

function buildVendorDocForOne(vendor, groupItems, cName, cStaff, extraNote, today, arrivalDate, arrivalLocation) {
  // 2026-09-14("코드 모두 정리해" 중 발견): 원단/레일/블라인드 드롭다운
  // 칸을 만드는 코드가 3곳에 거의 똑같이 복사돼 있었음 - 바로 오늘
  // 하루 종일 반복됐던 "한 카테고리만 고치고 나머지를 깜빡하는" 사고의
  // 구조적 원인이 될 수 있는 패턴이라, 공용 함수 하나로 합침. 이제
  // 드롭다운 스타일/옵션 구성을 바꾸려면 이 함수 한 곳만 고치면 3개
  // 카테고리에 전부 반영됨(체크리스트 35번 - 카테고리는 항상 세트).
  function buildVendorSelectCell(it, idx, vendorOptions) {
    if (!it.sourceRow || !it.vendorField) return escHtml(it.vendor||'—');
    var opts = '<option value="">선택</option>' + vendorOptions.map(function(name){
      return '<option value="'+escHtml(name)+'"'+(name===it.vendor?' selected':'')+'>'+escHtml(name)+'</option>';
    }).join('') + '<option value="__custom__">+ 직접 입력</option>';
    return '<select class="pv-item-vendor-select" data-item-idx="'+idx+'" style="font-size:12px;padding:2px;border:1px solid '+(it.vendor?'#EEE6DC':'#E4483A')+';border-radius:4px;color:'+(it.vendor?'#282828':'#C0392B')+'">'+opts+'</select>';
  }
  // 2026-11-14(N-137 ⑤, N-151 기본값 D3): 색상은 별도 칸 없이 '원단명 (색상)'으로 합쳐 표시. 색상이 비었거나 '—'이면 그대로, 원단명에 이미 색상이 들어 있으면 중복해서 붙이지 않음.
  function nameWithColor(it) {
    var name = String(it.product == null ? '' : it.product);
    var col = String(it.color == null ? '' : it.color).trim();
    if (!col || col === '—' || col === '-') return name;
    if (name.indexOf(col) >= 0) return name;
    return name + ' (' + col + ')';
  }
  function vendorOptionsFor(category) {
    return (Array.isArray(window._dahVendorListRaw) ? window._dahVendorListRaw : [])
      .filter(function(v){ return v && Array.isArray(v.categories) && v.categories.indexOf(category) >= 0; })
      .map(function(v){ return v.name; });
  }
  // 2026-09-09(선혜님 지시 - "모든 발주서에는 하단에 비고 칸을 만들어서
  // 코멘트 남길 수 있게 하자" + "발주 페이지 자체를 수정할 수 있게":
  // data-vendor로 이 문서가 어느 거래처 것인지 표시해서, 인쇄 버튼을
  // 눌러 최종 저장할 때 화면에서 이 블록을 다시 찾아 수정된 내용
  // 그대로(비고 포함) 저장할 수 있게 함 - 실측/시공 의뢰서가 이미 쓰던
  // "미리보기에서 고친 뒤 인쇄 버튼 눌러야 최종 저장" 방식과 동일.
  var out = '<div class="pv-wrap" data-vendor="'+escHtml(vendor)+'" style="max-width:720px;margin:0 auto;background:#fff;padding:32px 28px;color:#2E2A26;-webkit-print-color-adjust:exact;print-color-adjust:exact">';

  // 2026-12-25 새 디자인: 로고 왼쪽·제목 오른쪽·굵은 줄. 로고는 실제 이미지(DAH_LOGO_B64) 그대로.
  out += '<div style="display:flex;justify-content:space-between;align-items:flex-end;gap:12px;border-bottom:3px solid #2E2A26;padding-bottom:10px">'
      +'<img class="pv-logo" style="height:28px;display:block;object-fit:contain;max-width:55%" src="'+DAH_LOGO_B64+'" alt="드로잉엣홈">'
      +'<div style="font-size:24px;font-weight:600;letter-spacing:6px;white-space:nowrap">발주서</div>'
      +'</div>';

  // 2026-09-11(선혜님 지적 - "발주서 포멧이 마음에 안들어 그냥 길게
  // 하지 말고 표를 만든상태서 수정을 하게 하는건 어때??"): 세로로 6줄
  // 쌓이던 flexbox 나열 방식을 실제 테두리 있는 표(3행 2열)로 재구성 -
  // 훨씬 컴팩트하고, 처음 참고로 보여주신 실제 발주서 양식과도 더
  // 비슷한 형태. 각 값 칸은 여전히 클릭해서 직접 수정 가능(contenteditable).
  function infoTableRow(label1, val1, editable1, label2, val2, editable2, emphasize, extraClass2) {
    var cellStyle = 'padding:8px 10px;border:1px solid #EEE6DC;font-size:13px';
    var labelStyle = cellStyle + ';background:#FAF7F5;color:#8E8078;white-space:nowrap;width:1%';
    // 2026-09-11(선혜님 지적 - "도착일과 도착장소는 굵은 폰트를 사용해주고"):
    // 실제로 가장 중요한 정보(언제·어디로 보내야 하는지)만 굵게 강조하고
    // 나머지(요청일/발주처/업체명/담당자)는 일반 굵기로 낮춰서 대비를 줌.
    var valStyle = cellStyle + (emphasize ? ';font-weight:500' : ';font-weight:400');
    return '<tr>'
      + '<td style="'+labelStyle+'">'+label1+'</td>'
      + '<td style="'+valStyle+'"'+(editable1?' contenteditable="true" class="pv-editable-field"':'')+'>'+val1+'</td>'
      + '<td style="'+labelStyle+'">'+label2+'</td>'
      + '<td style="'+valStyle+'"'+(editable2?' contenteditable="true" class="pv-editable-field'+(extraClass2?' '+extraClass2:'')+'"':'')+'>'+val2+'</td>'
      + '</tr>';
  }
  // 2026-11-06(선혜님 - "블라인드 발주서 상단: 요청일/도착일/업체명/고객명 // 발주처/도착장소/담당자"): 블라인드만 상단 구성을 바꿈.
  // 고객명은 표 안 맨 끝 칸에서 상단으로 올리고, 거래처는 상단 '발주처' 한 곳만 남김(표 안 거래처 칸은 미지정일 때만 표시).
  // 2026-11-14(N-137 ⑬, 선혜님 '모두 진행해 승인'): 이 상단 구성(요청일·도착일·업체명·고객명 // 발주처·도착장소·담당자)을 블라인드뿐 아니라 원단·레일·캔가공소 발주서에도 똑같이 적용(4종 양식·용어 통일).
  var isBlindDoc = groupItems.length > 0 && groupItems[0].orderCategory === 'blind';
  var isAssignedVendorDoc = !(!vendor || vendor.indexOf('미지정') === 0);
  if (true) {
    var _cs = 'padding:8px;border:1px solid #D9D6D3;font-size:13px';
    var _ls = _cs + ';background:#F4F3F1;color:#625D57;white-space:nowrap;width:1%';
    var _vs = _cs + ';font-weight:400';
    var _vsb = _cs + ';font-weight:500';
    var _arrive = _cs + ';font-weight:500;font-size:15px';   // 도착일·도착장소는 가장 눈에 띄게
    var _ed = function(v, extra, bold, span, style) {
      return '<td style="' + (style || (bold ? _vsb : _vs)) + '"' + (span ? ' colspan="' + span + '"' : '') + ' contenteditable="true" class="pv-editable-field' + (extra ? ' ' + extra : '') + '">' + v + '</td>';
    };
    // 좁은 화면(모바일)에서는 8칸이 한 줄에 안 들어가 '고객명'이 잘리므로, 두 쌍(라벨+값)씩 줄바꿈되게 함. 인쇄·PC(넓은 화면)는 그대로.
    out += '<style>.pv-doc-info td.pv-arrive{border-bottom:3px solid #C1F525!important}@media (max-width:560px){.pv-wrap:not(.pv-pdf-capture) .pv-blind-info,.pv-wrap:not(.pv-pdf-capture) .pv-blind-info tbody{display:block}.pv-wrap:not(.pv-pdf-capture) .pv-blind-info tr{display:grid;grid-template-columns:5.6em 1fr 5.6em 1fr}.pv-wrap:not(.pv-pdf-capture) .pv-blind-info td{width:auto!important;min-width:0;word-break:keep-all;overflow-wrap:anywhere}'
      + '.pv-wrap:not(.pv-pdf-capture) .pv-blind-info tr:last-child td:nth-child(1){grid-area:1/1}.pv-wrap:not(.pv-pdf-capture) .pv-blind-info tr:last-child td:nth-child(2){grid-area:1/2}'
      + '.pv-wrap:not(.pv-pdf-capture) .pv-blind-info tr:last-child td:nth-child(5){grid-area:1/3}.pv-wrap:not(.pv-pdf-capture) .pv-blind-info tr:last-child td:nth-child(6){grid-area:1/4}'
      + '.pv-wrap:not(.pv-pdf-capture) .pv-blind-info tr:last-child td:nth-child(3){grid-area:2/1}.pv-wrap:not(.pv-pdf-capture) .pv-blind-info tr:last-child td:nth-child(4){grid-area:2/2/auto/span 3}}</style>';
    out += '<table class="pv-blind-info pv-doc-info" style="width:100%;border-collapse:collapse;margin-top:var(--sp-6);padding-top:16px">'
      + '<tr>'
      + '<td style="' + _ls + '">요청일</td>' + _ed(today, '', false)
      + '<td style="' + _ls + '">도착일</td>' + _ed(arrivalDate||'협의', 'pv-arrive', true, 0, _arrive)
      + '<td style="' + _ls + '">업체명</td><td style="' + _vs + '">드로잉엣홈</td>'
      + '<td style="' + _ls + '">고객명</td>' + _ed(cName||'—', '', true)
      + '</tr><tr>'
      + '<td style="' + _ls + '">발주처</td>' + _ed(escHtml(vendor), 'pv-vendor-name-field', false)
      + '<td style="' + _ls + '">도착장소</td>' + _ed(escHtml(arrivalLocation||'서울 서초구 사평대로 53길 64 1층 드로잉엣홈'), 'pv-arrive', true, 3, _arrive)
      + '<td style="' + _ls + '">담당자</td><td style="' + _vs + '">' + (cStaff||'—') + '</td>'
      + '</tr></table>';
  }

  out += '<div style="margin-top:10px;font-size:11px;color:#625D57">*아래와 같이 발주 합니다.</div>';
  // 2026-09-14(선혜님 - "아래 항목의 거래처를 정해달라는데 어떻게
  // 정하는데??"로 발견): 이 문서(발주서) 전체에 "클릭하면 고칠 수
  // 있어요" 안내가 아예 없었음 - 실측/시공 의뢰서엔 있던 게 여기만
  // 빠져있었음. 위쪽(요청일/발주처 등)과 아래쪽(품목표) 전부 눌러서
  // 고칠 수 있다는 걸 문서 전체 기준으로 한 번 안내.
  out += '<div class="print-hide" style="text-align:center;font-size:11px;color:#625D57;margin-top:4px"><span class="dah-ic dah-ic-edit" aria-hidden="true"></span>위·아래 내용 전부 클릭하면 직접 고칠 수 있어요</div>';

  // 2026-09-11(선혜님 지시 - "화면 자체를 없애고 최종 발주서에서 바로
  // 수정"): 거래처를 아직 안 정한 항목("미지정")을 화면 전환 없이도
  // 바로 알아챌 수 있도록 경고 색으로 눈에 띄게 표시.
  var isUnassigned = (!vendor || vendor.indexOf('미지정') === 0);
  // 2026-11-06: 블라인드는 거래처가 정해졌으면 상단 '발주처'와 중복이라 배너를 만들지 않음(미지정일 때만 경고 배너).
  if (isUnassigned)
  out += '<div class="pv-unassigned-banner print-hide" style="margin-top:var(--sp-5);padding:8px 14px;background:'+(isUnassigned?'#FBEAE7':'#F5F2EE')+';font-size:13px;font-weight:500;color:'+(isUnassigned?'#C0392B':'#282828')+'">'+(isUnassigned?dahIconHtml('warn')+escHtml(vendor||'거래처 미지정')+' — 아래 항목의 거래처를 정해주세요':'거래처: '+escHtml(vendor))+'</div>';
  // 2026-09-14(선혜님 - "아래 항목의 거래처를 정해달라는데 어떻게
  // 정하는데??"로 발견): 경고 문구는 "정해주세요"라고만 하지, 실제로
  // 어떻게(클릭해서 직접 타이핑) 정하는 건지 이 문서 어디에도 안내가
  // 없었음 - 발주서(printForVendor) 문서엔 실측/시공 의뢰서에 있는
  // "클릭하면 고칠 수 있어요" 안내 자체가 애초에 없었음. "미지정" 상태일
  // 때는 특히 구체적으로 안내.
  if (isUnassigned) {
    out += '<div class="print-hide" style="font-size:11px;color:#C0392B;margin-top:4px"><span class="dah-ic dah-ic-edit" aria-hidden="true"></span>아래 표의 "거래처" 칸(빨간 글씨나 드롭다운)을 눌러서 직접 정하면 돼요</div>';
  }
  // 2026-09-11(선혜님이 실제 캔가공소 발주서 양식 확인해주심): 원단/
  // 부자재/블라인드는 공통 테이블(위치·품명·제품정보·사이즈·내용·수량·
  // 고객명)로 충분한데, 캔가공소(제작) 발주는 완전히 다른 정보(제작
  // 사이즈, 형상가공 여부, 하단시접, 원단정보-거래처+코드+마수)가
  // 필요해서 별도 테이블 구조로 분기.
  var isProduction = groupItems.length > 0 && groupItems[0].orderCategory === 'production';
  // 2026-09-11(선혜님 지시 - "목성은 제품정도 / 사이즈 / 내용 빼도
  // 될꺼 같은데??"): 레일(material) 항목은 product 칸에 이미 "N자
  // 조절레일(타공형)"로 필요한 정보가 다 들어있고, 제품정보/사이즈/
  // 내용은 항상 "—"(빈 값)만 나오는 무의미한 칸이었음 - 위치/품명/
  // 수량/고객명만 남긴 축소된 테이블로 분기.
  var isMaterial = groupItems.length > 0 && groupItems[0].orderCategory === 'material';
  var isBlind = groupItems.length > 0 && groupItems[0].orderCategory === 'blind';
  if (isProduction) {
    // 2026-09-11(발주서 하나하나 점검하다 발견 - 8개 칸짜리 캔가공소 표가
    // 모바일 실사용 폭(390px)보다 넓어서 "고객"/"원단정보" 칸이 화면
    // 밖으로 밀려 안 보이던 문제): 칸 안쪽 여백/글자크기를 살짝 줄이고,
    // 그래도 안 들어가는 경우를 대비해 표만 좌우로 스크롤되는 감싸는 칸을
    // 추가(제목·비고 등 나머지 화면은 그대로 고정).
    out += '<div class="pv-order-table-scroll" style="overflow-x:auto;-webkit-overflow-scrolling:touch">';
    out += '<table style="width:100%;border-collapse:collapse;font-size:11px">'
        +'<thead><tr style="border-top:2px solid #2E2A26;border-bottom:2px solid #2E2A26;background:#F4F3F1">'
        +'<th style="text-align:left;padding:6px 4px">공간</th>'
        +'<th style="text-align:left;padding:6px 4px">원단(품명)</th>'
        +'<th style="text-align:center;padding:6px 4px">제작사이즈</th>'
        +'<th style="text-align:center;padding:6px 4px">형상가공</th>'
        +'<th style="text-align:center;padding:6px 4px">하단시접</th>'
        +'<th style="text-align:left;padding:6px 4px">내용</th>'
        +'<th style="text-align:left;padding:6px 4px">원단정보</th>'
        +'</tr></thead><tbody>';
    // 2026-12-07 N-254(윤정자 발주서: 공간 칸만 서로 바뀌고 사이즈는 그대로 인쇄됨): 공간·원단·제작사이즈는 견적서가 기준 → 칸에 표시를 달아(data-ed) 고치면 노란 칸+인쇄/발주완료 차단
    groupItems.forEach(function(it, idx){
      out += '<tr style="border-bottom:1px solid #D9D6D3">'
          +'<td class="pv-editable-field" contenteditable="true" data-ed="pspace" data-ed-idx="'+idx+'" style="padding:6px 4px">'+escHtml(it.space)+'</td>'
          +'<td class="pv-editable-field" contenteditable="true" data-ed="pname" data-ed-idx="'+idx+'" style="padding:6px 4px">'+escHtml(nameWithColor(it))+'</td>'
          +'<td class="pv-editable-field" contenteditable="true" data-ed="psize" data-ed-idx="'+idx+'" style="padding:6px 4px;text-align:center;font-weight:500">'+escHtml(it.fabSize||it.size)+'</td>'
          +'<td class="pv-editable-field" contenteditable="true" style="padding:6px 4px;text-align:center">'+(it.shapeProcess?'O':'X')+'</td>'
          +'<td class="pv-editable-field" contenteditable="true" style="padding:6px 4px;text-align:center">'+escHtml(it.hemType||'—')+'</td>'
          +'<td class="pv-editable-field" contenteditable="true" style="padding:6px 4px">'+escHtml(it.content)+'</td>'
          +'<td class="pv-editable-field" contenteditable="true" data-fi="1"'+(it.infoRow ? ' data-ed="pinfo" data-ed-idx="'+idx+'"' : '')+' style="padding:6px 4px">'+escHtml(it.fabricInfo||'—')+'</td>'
          +'</tr>';
    });
    out += '</tbody></table></div>';
    out += '<div class="print-hide pv-swipe" style="font-size:11px;color:#625D57;margin-top:2px">← 표를 옆으로 밀면 나머지 항목(원단정보)이 보입니다</div>';
  } else if (isMaterial) {
    // 2026-09-14(선혜님 지적 - "발주처를 직접 안쓰고 선택하게 해야지"):
    // 원단은 거래처가 매번 다양해서 자유 텍스트로 남겼지만, 레일/자재는
    // 이미 거래처 관리에 "자재" 카테고리로 등록해두는 시스템이 있음
    // (목성/솜피 등) - 블라인드와 똑같이 실제 등록된 거래처 중에서
    // 드롭다운으로 바로 고르게 함. 목록에 없는 곳이면 "+ 직접 입력"으로
    // 예외 처리.
    var materialVendorOptions = vendorOptionsFor('material');
    out += '<table style="width:100%;border-collapse:collapse;font-size:12px">'
        +'<thead><tr style="border-top:2px solid #2E2A26;border-bottom:2px solid #2E2A26;background:#F4F3F1">'
        +'<th style="text-align:left;padding:8px 6px">위치</th>'
        +'<th style="text-align:left;padding:8px 6px">품명</th>'
        +(isUnassigned ? '<th style="text-align:left;padding:8px 6px">거래처</th>' : '')
        +'<th style="text-align:right;padding:8px 6px">수량</th>'
        +'</tr></thead><tbody>';
    groupItems.forEach(function(it, idx){
      var vendorCellHtml = buildVendorSelectCell(it, idx, materialVendorOptions);
      out += '<tr style="border-bottom:1px solid #D9D6D3">'
          +'<td class="pv-editable-field" contenteditable="true" style="padding:8px 6px">'+escHtml(it.space)+'</td>'
          +'<td class="pv-editable-field" contenteditable="true" style="padding:8px 6px">'+escHtml(it.product)+'</td>'
          +(isUnassigned ? '<td style="padding:8px 6px">'+vendorCellHtml+'</td>' : '')
          +'<td class="pv-editable-field pv-qty" contenteditable="true" style="padding:8px 6px;text-align:right;font-weight:500">'+escHtml(it.qty)+'</td>'
          +'</tr>';
    });
    out += '</tbody>' + dahVendorTotalRow(groupItems, isUnassigned ? 3 : 2) + '</table>';
  } else if (isBlind) {
    // 2026-09-11(선혜님이 실제 윈텍/덱스터 발주서 양식 보여주심 - "넣을
    // 부분이 보이지??"): 실제 거래처 발주서엔 시스템(블라인드 종류)/
    // 손잡이방향/끈길이/하단바/코멘트가 각자 칸으로 나뉘어 있는데, 지금까진
    // 원단(커튼) 표를 그대로 재사용해서 "제품정보"(색상)만 있고 저 다섯
    // 정보는 "내용" 한 칸에 뭉쳐서 나가거나 아예 빠져있었음 - 블라인드
    // 전용 표로 분리해서 실제 양식과 동일한 칸 구성으로 재구성.
    // 2026-09-14(선혜님이 레일 발주서 캡처로 "된거니????" 확인해주심 -
    // 원단/레일과 똑같이 블라인드도 항목별 거래처 칸이 빠져있었음): 다만
    // 블라인드 거래처는 <select>라 자유 텍스트로는 등록 안 된 이름이면
    // 거부되므로(다른 곳과 동일 규칙), 문서 안에 실제 드롭다운을 그대로
    // 넣어서 등록된 거래처 중에서 바로 고를 수 있게 함.
    var blindVendorOptions = vendorOptionsFor('blind');
    // 2026-11-06(선혜님): 표 안 '거래처' 칸은 상단 '발주처'와 중복이라 뺌. 다만 거래처가 아직 '미지정'일 때는 항목별로 정해야 하므로 그때만 표시.
    var showItemVendor = (!vendor || vendor.indexOf('미지정') === 0);
    // 같은 위치(공간)는 한 번만 적고 칸 병합: 처음 나온 순서대로 같은 위치끼리 모아서 보여 줌(idx는 원래 순서 유지 — 거래처 선택 연결용).
    // N-137⑭(독립 검토): 끼워 넣기(splice)로 순서를 만들면 뒤쪽 위치의 기억 번호가 밀려 거실·안방이 섞여 들어올 때 rowspan이 틀림 → 위치별로 모은 뒤 처음 나온 순서대로 펼치는 방식으로 교체. 위치는 앞뒤 공백을 지우고 비교.
    var _groups = [], _byKey = {};
    groupItems.forEach(function(it, idx){
      var key = String(it.space == null ? '' : it.space).trim();
      if (key === '') { _groups.push({ key: '', idxs: [idx] }); return; }
      if (_byKey[key] === undefined) { _byKey[key] = _groups.length; _groups.push({ key: key, idxs: [idx] }); }
      else _groups[_byKey[key]].idxs.push(idx);
    });
    var _order = [];
    _groups.forEach(function(g){
      g.idxs.forEach(function(idx, n){ _order.push({ idx: idx, span: g.idxs.length, first: n === 0 }); });
    });
    out += '<div class="pv-order-table-scroll" style="overflow-x:auto;-webkit-overflow-scrolling:touch">';
    out += '<table class="pv-blind-table" style="width:100%;border-collapse:collapse;font-size:11px">'
        +'<thead><tr style="border-top:2px solid #2E2A26;border-bottom:2px solid #2E2A26;background:#F4F3F1">'
        +'<th style="text-align:left;padding:6px 4px">위치</th>'
        +'<th style="text-align:left;padding:6px 4px">원단명</th>'
        +(showItemVendor ? '<th style="text-align:left;padding:6px 4px">거래처</th>' : '')
        +'<th style="text-align:left;padding:6px 4px">시스템</th>'
        +'<th style="text-align:center;padding:6px 4px">사이즈</th>'
        +'<th style="text-align:right;padding:6px 4px">수량</th>'
        +'<th style="text-align:center;padding:6px 4px">손잡이방향</th>'
        +'<th style="text-align:center;padding:6px 4px">끈길이</th>'
        +'<th style="text-align:center;padding:6px 4px">하단바</th>'
        +'<th style="text-align:left;padding:6px 4px">코멘트</th>'
        +'</tr></thead><tbody>';
    _order.forEach(function(o){
      var it = groupItems[o.idx], idx = o.idx;
      var spaceCell = o.first
        ? '<td class="pv-editable-field" contenteditable="true" rowspan="'+o.span+'" style="padding:6px 4px;vertical-align:middle;font-weight:500;border-right:1px solid #EEE6DC">'+escHtml(it.space)+'</td>'
        : '';
      out += '<tr style="border-bottom:1px solid #D9D6D3">'
          +spaceCell
          +'<td class="pv-editable-field" contenteditable="true" data-ed="name" data-ed-idx="'+idx+'" style="padding:6px 4px">'+escHtml(nameWithColor(it))+'</td>'
          +(showItemVendor ? '<td style="padding:6px 4px">'+buildVendorSelectCell(it, idx, blindVendorOptions)+'</td>' : '')
          +'<td class="pv-editable-field" contenteditable="true" style="padding:6px 4px">'+escHtml(it.kind)+'</td>'
          +'<td class="pv-editable-field" contenteditable="true" data-ed="size" data-ed-idx="'+idx+'" style="padding:6px 4px;text-align:center">'+escHtml(it.size)+'</td>'
          +'<td class="pv-editable-field" contenteditable="true" data-ed="qty" data-ed-idx="'+idx+'" style="padding:6px 4px;text-align:right;font-weight:500">'+escHtml(it.qty)+'</td>'
          +'<td class="pv-editable-field" contenteditable="true" data-ed="handle" data-ed-idx="'+idx+'" style="padding:6px 4px;text-align:center">'+escHtml(it.handle)+'</td>'
          +'<td class="pv-editable-field" contenteditable="true" data-ed="cord" data-ed-idx="'+idx+'" style="padding:6px 4px;text-align:center">'+escHtml(it.cordLength)+'</td>'
          +'<td class="pv-editable-field" contenteditable="true" data-ed="bar" data-ed-idx="'+idx+'" style="padding:6px 4px;text-align:center">'+escHtml(it.bottomBar)+'</td>'
          +'<td class="pv-editable-field" contenteditable="true" data-ed="comment" data-ed-idx="'+idx+'" style="padding:6px 4px">'+escHtml(it.comment)+'</td>'
          +'</tr>';
    });
    out += '</tbody></table></div>';
    out += '<div class="print-hide pv-swipe" style="font-size:11px;color:#625D57;margin-top:2px">← 표를 옆으로 밀면 나머지 항목(손잡이방향/끈길이/하단바/코멘트)이 보입니다</div>';
  } else {
  // 2026-09-12(선혜님 지적 - "원단명 / 몇 마 정도만 나오면 돼, 품명 사이즈
  // 내용 등이 필요한게 아니야 공간도 필요없어"): 원단 발주서는 material
  // (레일)이 이미 그랬던 것처럼 실제로 필요한 칸(원단명/수량/고객명)만
  // 남기고, 공간·제품정보·사이즈·내용처럼 원단 발주에는 의미 없는 칸
  // (전부 "—"만 찍히던 칸)은 제거. it.product가 이미 원단명(fabric 코드
  // 또는 없으면 고객용 제품명)이고, it.qty에 마수+예상금액이 이미 포함돼
  // 있어 그대로 씀.
  // 2026-09-14(선혜님 지적 - "원단이 업체마다 다 다를 수 있어 이렇게
  // 만들면 안될꺼 같은데?"): "미지정(원단)" 한 그룹 안에 서로 다른
  // 원단(예: 이븐/시소코/에센셜/클라우디오)이 섞여 있는데, 지금까지는
  // 표 위쪽 "발주처" 칸 하나만 고칠 수 있어서 전부 같은 거래처로
  // 몰아넣게 되는 구조였음(방금 확인 팝업으로 실수는 막았지만,애초에
  // 각기 다른 원단마다 실제로 다른 업체에서 사입하는 게 정상인데 표에서
  // 그걸 표현할 방법 자체가 없었음). 항목별로 거래처를 각자 지정할 수
  // 있게 "거래처" 칸을 새로 추가 - 여기서 고치면 그 항목의 원본 커튼
  // 행에만 반영되고(전체 일괄 확인창 없이), 원단명이 같은 항목은 값이
  // 자동으로 같이 채워지지 않고 각자 따로 입력해야 함(의도적).
  // 2026-09-14(선혜님 지시 - "원단도 드롭다운되게끔 해~ 블라인드처럼"):
  // 자유 텍스트 대신 레일/블라인드와 동일하게 등록된 원단(fabric)
  // 카테고리 거래처 드롭다운으로 통일. 목록에 없으면 "+ 직접 입력".
  var fabricVendorOptions = vendorOptionsFor('fabric');
  out += '<table style="width:100%;border-collapse:collapse;font-size:13px">'
      +'<thead><tr style="border-top:2px solid #2E2A26;border-bottom:2px solid #2E2A26;background:#F4F3F1">'
      +'<th style="text-align:left;padding:8px 6px">원단명</th>'
      +(isUnassigned ? '<th style="text-align:left;padding:8px 6px">거래처</th>' : '')
      +'<th style="text-align:right;padding:8px 6px">수량</th>'
      +'</tr></thead><tbody>';
  groupItems.forEach(function(it, idx){
    var vendorCellHtml = buildVendorSelectCell(it, idx, fabricVendorOptions);
    out += '<tr style="border-bottom:1px solid #D9D6D3">'
        +'<td class="pv-editable-field" contenteditable="true"'+(it.yardageField ? ' data-ed="fname" data-ed-idx="'+idx+'"' : '')+' style="padding:8px 6px">'+escHtml(nameWithColor(it))+'</td>'
        +(isUnassigned ? '<td style="padding:8px 6px">'+vendorCellHtml+'</td>' : '')
        +'<td class="pv-editable-field pv-qty" contenteditable="true"'+(it.yardageField ? ' data-ed="fqty" data-ed-idx="'+idx+'"' : '')+' style="padding:8px 6px;text-align:right;font-weight:500">'+escHtml(it.qty)+'</td>'
        +'</tr>';
  });
  out += '</tbody>' + dahVendorTotalRow(groupItems, isUnassigned ? 3 : 2) + '</table>';
  }

  out += '<div style="margin-top:18px;border:1px solid #2E2A26;border-radius:8px">'
      +'<div style="padding:8px 12px;border-bottom:1px solid #D9D6D3;font-size:13px;font-weight:500"><span style="display:inline-block;width:6px;height:14px;background:#C1F525;margin-right:8px;vertical-align:-2px"></span>코멘트</div>';
  out += '<div class="pv-vendor-note-editable" contenteditable="true" style="min-height:44px;font-size:15px;color:#2E2A26;font-weight:500;line-height:1.6;white-space:pre-wrap;outline:none;padding:10px 12px" data-placeholder="비고(클릭해서 직접 입력)">'+escHtml(extraNote||'')+'</div>';

  out += '</div>';   // 코멘트 상자 닫기

  out += '</div>';
  return out;
}

// 2026-09-09(선혜님 지시 - "발주서 버튼 누르고 발주정보 입력하는건 좋아"로
// 확정된 설계): 지금까지 원단명/거래처/컬러 칸이 커튼 행마다 작고 촘촘하게
// 우겨넣어져 있어서(inner-fields, 클릭해서 펼쳐야 보임) 실제로 아무도
// 안 채우고 있었음(오늘 하루 여러 번 재현·확인된 문제) - "발주서" 버튼을
// 누르면 이 별도의 큰 팝업이 먼저 뜨고, 시공요청서와 같은 표 형태로
// 위치/사이즈/제품명을 보여주면서 원단·블라인드 거래처만 크고 편하게
// 입력받음. 핵심 설계 원칙: 이 팝업은 별도 데이터 구조가 아니라, 견적서
// 화면(같은 DOM)의 실제 입력창(.c-vendor, .b-vendor)에 직접 연결된
// "창구"일 뿐 - 여기서 입력하는 즉시 원본 값이 갱신되므로, 발주서를
// 실제로 만드는 코드(collectVendorGroups 등)는 전혀 안 건드려도 그대로
// 작동함.
// 2026-09-11(선혜님 지시 - "화면 자체를 없애고 최종 발주서에서 바로
// 수정"): "발주 정보 입력"/"거래처별 희망 도착일" 두 중간 화면을 완전히
// 없앰 - 이미 발주서 문서 자체가 전부 클릭해서 바로 수정 가능(요청일/
// 도착일/도착장소/품목/비고 전부)하기 때문에, 확인 화면을 거치지 않고
// 발주서 버튼을 누르면 바로 최종 문서로 이동. 거래처 미지정 항목은
// 문서에서 빨간색으로 눈에 띄게 표시되고, 원단거래처 오입력은 문서 상단
// 배너로 알려줌(printForVendor 참고) - 화면 전환이 없어졌다고 확인 기능
// 자체가 없어진 게 아니라, 확인을 "가로막는 별도 화면"에서 "결과물 위에
// 바로 보이는 표시"로 옮긴 것.
function getVendorInfoIssues() {
  var missingVendorSpaces = [];
  document.querySelectorAll('#blind-body tr').forEach(function(tr){
    var vendorSel = tr.querySelector('.b-vendor');
    var fabric = tr.querySelector('.b-fabric')?.value || '';
    if (vendorSel && !vendorSel.value && fabric) {
      missingVendorSpaces.push(tr.querySelector('.space-inp')?.value || '(위치 미입력)');
    }
  });
  var confusedFabricSpaces = [];
  if (Array.isArray(window._dahVendorListRaw)) {
    var productionNames = window._dahVendorListRaw.filter(function(v){
      return v && Array.isArray(v.categories) && v.categories.indexOf('production') >= 0;
    }).map(function(v){ return v.name; });
    document.querySelectorAll('#curtain-body tr').forEach(function(tr){
      var vendorVal = tr.querySelector('.c-vendor')?.value || '';
      if (vendorVal && productionNames.indexOf(vendorVal) >= 0) {
        confusedFabricSpaces.push(tr.querySelector('.space-inp')?.value || '(위치 미입력)');
      }
    });
  }
  return { missingVendorSpaces: missingVendorSpaces, confusedFabricSpaces: confusedFabricSpaces };
}

// 거래처별 기본 도착 소요일수/기본 도착장소(거래처 관리 화면에서 등록)를
// 자동으로 채움 - 원래 "거래처별 희망 도착일" 화면이 열릴 때 하던 일을
// 화면 없이 그대로 수행. 이미 이번 발주에서 값이 있으면(직접 수정했으면)
// 그 값을 우선시함.
// 2026-09-11(선혜님 지시 - "주소는 기본적으로 캔가공소야"): 원단(fabric)
// 발주는 어느 원단업체에서 사입하든 실제로는 항상 캔가공소로 바로
// 배송돼야 함(DAH 사무실이 아니라 제작하는 곳으로) - 원단 그룹은 그
// 원단업체 자신의 기본주소가 아니라 캔가공소의 등록된 주소를 기본값으로 씀.
// 2026-09-12(선혜님 지적 - "레일, 블라인드도 마찬가지로 도착지 캔가공소로
// 수정하라고 했을껀데 누락된거야??"): 실제로 이 로직이 fabric에만 걸려
// 있었고 material(레일)/blind는 각자 거래처 자신의 주소로 빠지고 있던
// 진짜 누락이었음 — 세 카테고리 다 캔가공소 도착으로 통일.
function applyVendorArrivalDefaults(groups) {
  window._vendorArrivalDates = window._vendorArrivalDates || {};
  window._vendorArrivalLocations = window._vendorArrivalLocations || {};
  var DEFAULT_LOCATION = '서울 서초구 사평대로 53길 64 1층 드로잉엣홈';
  function findVendorMeta(name) {
    if (!Array.isArray(window._dahVendorListRaw)) return null;
    return window._dahVendorListRaw.find(function(v){ return v && v.name === name; }) || null;
  }
  Object.keys(groups || {}).forEach(function(vendor){
    var groupItems = groups[vendor] || [];
    var cat = groupItems.length > 0 ? groupItems[0].orderCategory : null;
    var goesToProduction = cat === 'fabric' || cat === 'material' || cat === 'blind';
    var meta = findVendorMeta(vendor);
    var productionMeta = goesToProduction ? findVendorMeta(getAutoProductionVendorName()) : null;
    if (!window._vendorArrivalDates[vendor] && meta && meta.defaultArrivalDays) {
      var d = new Date();
      d.setDate(d.getDate() + parseInt(meta.defaultArrivalDays, 10));
      window._vendorArrivalDates[vendor] = dahLocalYmd(d); // 2026-11-12(N-137 ⑩): UTC 말고 한국시간 날짜
    }
    if (!window._vendorArrivalLocations[vendor]) {
      // 2026-09-12(선혜님 지시 - "캔가공소의 도착장소는: 시공팀 시공
      // (유지철 팀장님)으로 표시해줘" 이어서 "디테라 등 원단 8곳→캔가공소,
      // 윈텍/덱스터/헌터더글라스/목성/솜피(레일·블라인드)→캔가공소 유지철
      // 팀장님"): production 카테고리 자신(완성품이 나가는 곳)/원단이
      // 들어가는 곳/레일·블라인드가 들어가는 곳, 이렇게 세 가지가 전부
      // 서로 다른 표시라 별개 필드 3개로 분리(defaultLocation 하나를
      // 공유하면 지난번처럼 서로 덮어써버리는 문제가 재발함).
      var isProductionGroup = cat === 'production';
      var isFabricGroup = cat === 'fabric';
      var isRailOrBlindGroup = cat === 'material' || cat === 'blind';
      // 2026-09-12(선혜님 지시 - "캔가공소에서 제작을 해서 도착장소가
      // 바뀔 수도 있어 다른 시공팀장님이 시공할 수 있음"): "시공팀 시공
      // (유지철 팀장님)"을 거래처 설정에 고정값으로 박아두면, 다른
      // 시공팀장이 맡는 건에서도 항상 유지철 팀장님으로 잘못 나감.
      // 마침 견적서에 이미 건별로 시공팀장 이름을 넣는 칸(#c-installer-name,
      // 시공 의뢰서에 쓰는 것과 동일한 값)이 있어서, 그 값을 그대로
      // 가져다 써서 건마다 실제 담당 팀장 이름이 반영되게 함. 아직 시공팀장을
      // 안 정한 이른 단계면 이름 없이 "시공팀 시공"만 표시.
      var installerNameEl = (typeof document !== 'undefined') ? document.getElementById('c-installer-name') : null;
      var installerName = installerNameEl ? installerNameEl.value.trim() : '';
      window._vendorArrivalLocations[vendor] = (isProductionGroup && (installerName ? ('시공팀 시공 (' + installerName + ')') : '시공팀 시공'))
        || (isFabricGroup && productionMeta && productionMeta.fabricArrivalLabel)
        || (isRailOrBlindGroup && productionMeta && productionMeta.railBlindArrivalLabel)
        || (meta && meta.defaultLocation)
        || DEFAULT_LOCATION;
    }
  });
}

// 2026-11-07 N-138(전문업체 D3·오발주 안전장치): 발주서를 인쇄·완료하기 전에 "이대로 나가면 오발주가 되는 것"을 한 곳에서 판정.
// errors = 막음(거래처 미지정, 블라인드 사이즈·손잡이 비어 있음, 품명 비어 있음) / 선금 확인은 UI에서 확인창(견적서 앱의 계약금 칸은 '예정 금액'일 수 있어 막지 않고 묻기만 함).
function getVendorOrderBlockers(groups) {
  var errors = [];
  Object.keys(groups || {}).forEach(function(k){
    var arr = groups[k] || [];
    if (k.indexOf('미지정') === 0 && arr.length) errors.push('거래처가 정해지지 않은 항목이 ' + arr.length + '개 있어요 (' + k + ')');
    arr.forEach(function(it){
      var label = ((it.space && it.space !== '—') ? it.space + ' ' : '') + ((it.product && it.product !== '—') ? it.product : '');
      label = label || '항목';
      if (it.orderCategory === 'blind') {
        if (!it.size || it.size === '—') errors.push(label + ': 사이즈가 비어 있어요');
        if (!it.handle || it.handle === '—') errors.push(label + ': 손잡이 방향을 골라 주세요');
      }
      if (it.orderCategory === 'fabric' && (!it.qty || it.qty === '—')) errors.push(label + ': 원단 마수(수량)가 비어 있어요'); // 2026-11-12(N-137 ⑪)
      // 2026-11-20(N-199): 제작(캔가공소) 발주에 가로×세로·폭수가 비어 있거나, 레일 발주에 자 수가 없으면(가로 미입력) 그대로 나가던 것을 막음
      if (it.orderCategory === 'production') {
        if (!it.size || it.size === '—') errors.push(label + ': 제작 사이즈(가로×세로)가 비어 있어요');
        if (!it.qty || it.qty === '—') errors.push(label + ': 제작 폭수가 비어 있어요');
        if (it.needsPick && it.needsPick.length) errors.push(label + ': ' + it.needsPick.join('·') + '을 골라 주세요'); // 2026-12-26: '선택' 그대로면 제작처에 빈 칸으로 나가므로 막음
      }
      if (it.orderCategory === 'material' && /조절레일/.test(it.product || '') && !/\d+자/.test(it.product || '')) errors.push(label + ': 레일 가로 길이가 비어 있어 몇 자인지 알 수 없어요');
      if (!it.product || it.product === '—') errors.push((it.space && it.space !== '—' ? it.space : '항목') + ': 품명이 비어 있어요');
    });
  });
  return { errors: errors.filter(function(e, i){ return errors.indexOf(e) === i; }) };
}
function collectVendorGroups(categoryFilter) {
  var cName  = escHtml(document.getElementById('c-name')?.value||'');
  var cStaff = escHtml(document.getElementById('c-staff')?.value||'장선혜');

  var items = [];
  // 2026-11-14(N-137 ⑦): 커튼 행이 있는데 제작·레일 발주가 조건 때문에 만들어지지 않은 경우를 기록해, 서류에서 조용히 사라지지 않고 이유를 알려 줌.
  var skipped = { production: false, material: false, productionVendorCount: 0 };
  document.querySelectorAll('#curtain-body tr').forEach(function(tr){
    var fabric = tr.querySelector('.c-fabric')?.value || '';
    var vendor = tr.querySelector('.c-vendor')?.value || '';
    var color  = tr.querySelector('.c-color')?.value || '';
    var railVendorCheck = tr.querySelector('.c-rail-vendor')?.value || '';
    var space  = tr.querySelector('.space-inp')?.value || '';
    var mw     = tr.querySelector('.mw')?.value || '';
    var mh     = tr.querySelector('.mh')?.value || '';
    var pnum   = tr.querySelector('.pnum')?.value || '';
    var displayNameCheck = tr.querySelector('.c-display-name')?.value || '';
    // 2026-09-01(선혜님 지적 — "발주서(거래처별) 클릭하고 목성을 적으니
    // '거래처 또는 원단명이 입력된 항목이 없습니다'가 뜬다"로 발견, 실제
    // 프로덕션 재현): 목성은 실제로 원단(fabric)이 아니라 레일/부자재
    // 거래처라 "레일 거래처" 칸에 입력하는 게 자연스러운데, 이 조기 return
    // 조건이 fabric/vendor(원단쪽)만 확인해서, 원단은 안 채우고 레일거래처만
    // 채운 행은 이 시점에 통째로 걸러져(return) 그 아래(611번대)에 이미
    // 있던 railVendor 처리 코드에 도달하지도 못하고 있었음 - 조건에
    // railVendor도 포함해서 이 행이 계속 처리되게 함.
    // 2026-09-11(선혜님 발견 - 시험파님 사례: "왜 발주서에는 거실 2개
    // 안방 2개 되지??" 확인 과정에서 실제로는 정반대의 더 심각한 문제를
    // 발견함): 원단거래처를 아직 안 정했거나 고객이 직접 원단을 대는
    // 경우(fabric/vendor 둘 다 빈값), 캔가공소 제작 발주는 원단거래처와
    // 무관하게 항상 필요한데도 이 조건 때문에 행 자체가 통째로 걸러져서
    // 캔가공소 발주서에서 완전히 빠지고 있었음 - "커튼은 무조건 제작을
    // 해야 한다"는 원래 설계 의도(위 2026-09-09 참고)와 어긋남. 실제
    // 커튼이 입력된 행인지(제품명/사이즈 존재)까지 조건에 포함해서, 원단
    // 거래처가 비어있어도 제작 발주는 정상적으로 생성되게 함.
    if(!fabric && !vendor && !railVendorCheck && !displayNameCheck && !mw && !mh) return;
    var pleat  = (tr.querySelector('.pleat-type')?.value || '').replace('형','');
    var open   = (tr.querySelector('.open-type')?.value || '').replace('형','');
    var heightAdjust = parseFloat(tr.querySelector('.height-adjust')?.value);
    if (isNaN(heightAdjust)) heightAdjust = -3;
    var fh = (mh && parseFloat(mh) > 0) ? (parseFloat(mh) + heightAdjust) : null;
    // 2026-09-09(선혜님 지시 - "커튼은 무조건 제작을 해애해 담만 가공소는
    // 차 후에 바꿀 수 있어"): 예전엔 "가공소" 체크박스로 이 항목이
    // 원단(fabric) 발주인지 제작(production) 발주인지 양자택일로
    // 나눴는데, 실제로는 커튼 하나가 원단 매입 + 제작 의뢰 둘 다 항상
    // 필요한 별개의 두 발주임 - 체크박스 없이, 원단거래처가 있으면
    // 원단 발주를, 등록된 가공소가 있으면 제작 발주를 각각 독립적으로 생성.
    var displayName = displayNameCheck;
    var hemType = tr.querySelector('.hem-type')?.value || '';
    var yardage = tr.querySelector('.c-yardage')?.value || '';
    var shapeProcess = tr.querySelector('.c-shape-process')?.checked || false;
    var fabricUnitPrice = tr.querySelector('.c-fabric-unit-price')?.value || '';
    // 2026-09-11(선혜님 확인 - "원단도 레일처럼 항상 DAH가 사입해서
    // 발주하지"): 캔가공소(제작)/레일과 동일하게, 원단도 거래처를 아직
    // 안 정했어도 실제 커튼이면 항상 발주가 나가야 함 - 예전엔 원단
    // 거래처를 입력해야만 이 블록 자체가 실행됐는데, 이제 항상 실행하고
    // 거래처가 없으면 "미지정(원단)"으로 표시.
    // 2026-09-11(선혜님 지시 - "관련되게 원단 발주서까지도 그 가격이
    // 뜨게 해야 하는데"): 원단량(마수)에 단가를 곱한 총액을 수량 칸에
    // 함께 표시 - 원단업체 발주서에서 바로 예상 금액을 확인할 수 있게.
    var yardageNum = parseFloat(String(yardage).replace(/[^0-9.]/g, ''));
    var unitPriceNum = parseFloat(String(fabricUnitPrice).replace(/[^0-9.]/g, ''));
    var fabricTotal = (yardageNum && unitPriceNum) ? Math.round(yardageNum * unitPriceNum) : null;
    // 2026-11-12(N-137 ⑪): 마수가 비었을 때 폭 개수('3폭')를 수량으로 내보내면 원단 거래처에 단위가 다른 수량이 나감 → 비워 두고(—) 아래 오발주 점검이 막는다.
    var qtyDisplay = yardage || '—';
    if (fabricTotal !== null) qtyDisplay += ' (' + fabricTotal.toLocaleString() + '원)';
    // 2026-11-20(N-199, 선혜님 결정 "레일만 행은 원단·제작 발주에서 빼기"): 품명이 '레일만'이고 원단 코드가 없는 행은 레일만 주문하는 행이라 원단·제작 발주 대상이 아님(레일 발주는 아래에서 그대로 만들어짐).
    var railOnlyRow = !fabric && String(displayName).replace(/\s/g, '') === '레일만';
    if (!railOnlyRow) items.push({
      space: space||'—', product: fabric||displayName||'—', color: color||'—',
      size: '—', fabSize: null,
      content:[pleat, open].filter(Boolean).join(' ')||'—',
      qty: qtyDisplay,
      vendor: vendor,
      orderCategory: 'fabric',
      sourceRow: tr, vendorField: '.c-vendor',
      // 2026-11-28 N-218: 발주서 원단 표의 마수·원단코드를 고치면 견적서의 '원단량'·'원단코드' 칸에 되돌려 쓰기 위한 원본 값(그 사이 바뀌었는지 비교용)
      rawYardage: yardage, rawFabric: fabric, yardageField: '.c-yardage', codeField: '.c-fabric'
    });
    var autoProductionVendor = getAutoProductionVendorName();
    if (!autoProductionVendor && !railOnlyRow) {
      skipped.production = true;
      skipped.productionVendorCount = (Array.isArray(window._dahVendorListRaw) ? window._dahVendorListRaw : []).filter(function(v){ return v && Array.isArray(v.categories) && v.categories.indexOf('production') >= 0; }).length;
    }
    if (autoProductionVendor && !railOnlyRow) {
      // 2026-09-11(선혜님이 실제 캔가공소 발주서 양식 확인해주심): 지금까지
      // "품명" 자리에 원단코드(fabric)를 넣고 있었는데, 실제 양식은 제품명
      // (displayName)이 들어가야 함 - 원단코드는 거래처+마수와 함께 별도
      // "원단정보" 칸으로 빠짐(fabricInfo). 하단시접(hemType)/형상가공
      // (shapeProcess)도 실제 양식에 필요한 정보라 추가.
      items.push({
        space: space||'—', product: displayName||'—', color: color||'—',
        size: (mw&&mh)?(mw+'×'+mh):'—',
        fabSize: (mw && fh!==null) ? (mw+'×'+fh.toFixed(1).replace(/\.0$/,'')) : null,
        content:[pleat, open].filter(Boolean).join(' ')||'—',
        qty: pnum?(pnum+'폭'):'—',
        vendor: autoProductionVendor,
        orderCategory: 'production',
        needsPick: [['.pleat-type','주름'],['.open-type','개폐'],['.hem-type','시접']].filter(function(p){ var s = /** @type {HTMLSelectElement|null} */ (tr.querySelector(p[0])); return !!s && !s.value; }).map(function(p){ return p[1]; }),
        hemType: hemType || '—',
        shapeProcess: shapeProcess,
        fabricInfo: [vendor||'캔', fabric, yardage].filter(Boolean).join(' ') || '—',
        // 2026-12-15 N-342(선혜님 승인 '맞아요, 같이 바뀌게'): 제작 발주서 원단정보 칸 끝의 'N마'를 고치면 견적서 원단량(.c-yardage)에도 되돌려 쓰기 위한 원본 행·값(그 사이 바뀌었는지 비교용). sourceRow는 거래처 편집용이라 따로 둠.
        infoRow: tr, infoYardageField: '.c-yardage', rawYardage: yardage, rawFabric: fabric, infoVendor: vendor||''
        // 2026-09-11: 캔가공소(제작) 거래처는 견적서 행마다 고르는 게 아니라
        // 거래처 설정에서 등록한 전역 값(getAutoProductionVendorName)이라
        // sourceRow를 안 붙임 - 문서에서 편집해도 어느 행을 고쳐야 할지
        // 알 수 없고, 설정에서 고치는 게 맞는 값이라 편집 대상에서 제외.
      });
    }
    // 2026-08-10: 레일(전동 등) 거래처가 매번 다를 수 있어 견적서마다 입력
    // 가능하게 함 - 원단과 별개 항목으로 발주서에 반영(선혜님 확인).
    // 2026-09-11(선혜님 지적 - "우리 실측시공할때 그 부분 넣는데?? 견적서에
    // 이미 떠있잖아 레일이 얼마나 필요한지"): 레일거래처를 직접 입력해야만
    // 발주가 뜨던 기존 방식은 캔가공소(제작)와 똑같은 문제였음 - 레일도
    // 커튼을 달려면 항상 필요한데, 거래처를 아직 안 정했다고 발주서에서
    // 아예 빠지고 있었음. 다만 "시공 안함(배송)"을 선택한 경우(지역
    // 미선택)엔 원래도 레일/레일시공비 자체를 계산에서 뺐던 기존 규칙이
    // 있어(est-product-calc.js 참고 - 배송만 하는 건은 레일도 DAH가
    // 사는 게 아니라서) 이 경우는 그대로 제외. 지역이 선택돼 있으면
    // (시공 서비스 있음) 레일거래처가 비어있어도 "미지정"으로 발주서에
    // 나오게 해서, 캔가공소/블라인드와 동일하게 눈에 띄게 함.
    var hasInstallService = (document.getElementById('c-region')?.value || '') !== '';
    var railVendor = tr.querySelector('.c-rail-vendor')?.value || '';
    if (!hasInstallService) skipped.material = true;
    if (hasInstallService) {
      // 2026-09-11(선혜님 - "우리가 레일 계산할때 -자 조절레일로 적는거
      // 아니야? 그 내용을 적으면 되잖아"): 발주서에 "레일"이라고만 막연히
      // 적던 것을, 실제로 시공비 계산에 이미 쓰던 것과 정확히 같은 방식
      // (자 단위 환산 + "조절레일(타공형)")으로 통일.
      var railJa = mw ? calcRailJa(parseFloat(mw)) : null;
      items.push({
        space: space||'—', product: (railJa ? railJa+'자 ' : '') + '조절레일(타공형)' + (heightAdjust <= -5 ? ' (전동)' : ''), color: '—',
        size: '—', fabSize: null,
        content: '—', qty: '1개', vendor: railVendor,
        orderCategory: 'material',
        sourceRow: tr, vendorField: '.c-rail-vendor'
      });
    }
  });

  document.querySelectorAll('#blind-body tr').forEach(function(tr){
    var fabric = tr.querySelector('.b-fabric')?.value || '';
    var vendor = tr.querySelector('.b-vendor')?.value || '';
    var color  = tr.querySelector('.b-color')?.value || '';
    var cordLength = tr.querySelector('.b-cord-length')?.value || '';
    // 2026-09-11(선혜님이 실제 윈텍/덱스터 발주서 양식 보여주심 - "넣을
    // 부분이 보이지??"): 실제 발주서엔 시스템(종류)/손잡이방향/끈길이/
    // 하단바/코멘트가 전부 각자 칸으로 나뉘어 있는데, 지금까지는 "내용"
    // 한 칸에 뭉쳐서 표시하고 있었음 - 각 칸을 그대로 살려서 전달.
    var bottomBar = tr.querySelector('.b-bottom-bar')?.value || '';
    var comment = tr.querySelector('.b-comment')?.value || '';
    var bmw   = tr.querySelector('.bmw')?.value || '';
    var bmh   = tr.querySelector('.bmh')?.value || '';
    var displayNameCheck = tr.querySelector('.b-display-name')?.value || '';
    // 2026-09-11(선혜님 발견 - "지금은 캔가공소만 뜨잖아": 커튼과 완전히
    // 같은 모양의 문제가 블라인드에도 있었음. 시험파님 실제 데이터로
    // 재확인 - 블라인드 4개 항목 전부 fabric/vendor가 비어있어서
    // (제품명/사이즈는 있는데) 이 조기 return에 걸려 발주서에서 통째로
    // 빠지고 있었음. 커튼의 "제작은 원단거래처와 무관하게 항상 필요"와는
    // 다른 이유지만 결과는 같음 - 거래처를 아직 안 정했어도 실제 블라인드
    // 항목(제품명/사이즈 존재)이면 일단 "미지정" 그룹으로 발주서에 나오게
    // 해서, 방금 만든 "⚠️ 거래처 미지정" 경고로 눈에 띄게 하고 그 자리에서
    // 거래처를 채워 넣을 수 있게 함(지금까진 아예 안 보여서 채울 기회조차
    // 없었음).
    if(!fabric && !vendor && !displayNameCheck && !bmw && !bmh) return;
    var space = tr.querySelector('.space-inp')?.value || '';
    var handle= tr.querySelector('.handle-dir')?.value || '';
    var kind  = tr.querySelector('.blind-kind')?.value || '';
    var opt   = tr.querySelector('.blind-opt')?.value || '';
    items.push({
      // 2026-09-11(선혜님 발견 - "지금은 캔가공소만 뜨잖아" 확인 과정에서
      // 함께 발견): 원단명(fabric) 칸이 비어있으면 품명 자체가 "—"로만
      // 나와서 뭘 주문해야 하는지조차 안 보였음 - 캔가공소 표가 이미
      // displayName(고객용 제품명)으로 이 문제를 해결했던 것과 동일하게,
      // fabric이 비어있으면 displayName으로 대신 보여줌.
      space: space||'—', product: fabric||displayNameCheck||'—', color: color||'—',
      size:(bmw&&bmh)?(bmw+'×'+bmh):'—',
      kind: kind||'—',
      handle: handle ? ((handle==='기타'||handle==='노코드')?handle:handle+'잡이') : '—',
      cordLength: cordLength||'—',
      bottomBar: bottomBar||'—',
      comment: [opt, comment].filter(Boolean).join(' / ')||'—',
      qty: '1개',
      // 2026-11-15 N-159 ④: 발주서에서 고친 손잡이·끈길이·하단바·코멘트를 원본 행에 되돌려 쓰기 위한 처음 값(충돌 확인용)
      rawHandle: handle, rawCord: cordLength, rawBar: bottomBar, rawComment: comment, rawOpt: opt,
      vendor: vendor,
      orderCategory: 'blind',
      sourceRow: tr, vendorField: '.b-vendor', vendorIsSelect: true
    });
  });

  var groups = {};
  // 2026-09-11(선혜님 지적으로 발견 - 레일도 캔가공소처럼 거래처 없어도
  // "미지정"으로 뜨게 하면서 생긴 문제): 블라인드와 레일이 동시에 거래처
  // 미지정이면 둘 다 같은 "미지정" 그룹에 섞여 들어가는데, buildVendorDocForOne이
  // 그룹의 첫 항목 orderCategory 하나로만 표 형태를 정하기 때문에 섞이면
  // 한쪽 항목이 엉뚱한 칸 구성으로 깨져 보임 - 카테고리별로 별도의
  // "미지정(카테고리)" 그룹으로 분리.
  var CATEGORY_LABEL = dahOrderMap('noticeName'); // 2026-11-15 N-165 P3: shared-order-defs.js 한 곳
  // 2026-09-11(선혜님 지시 - "발주 하는 이 부분이 정말 신경이 많이 쓰이는데
  // 이 방법이 최선인지는 모르겠어" + 대시보드 "발주 현황" 체크리스트 캡처
  // 보여주심): 원단/제작/블라인드/자재(레일)를 한 번에 다 쏟아내는 대신,
  // 체크리스트 항목 하나를 눌러 그 카테고리만 볼 수 있도록 필터 지원.
  // categoryFilter가 없으면(기존 "발주서" 버튼) 전부 다 보여주는 기존 동작 유지.
  var filteredItems = categoryFilter ? items.filter(function(it){ return it.orderCategory === categoryFilter; }) : items;
  filteredItems.forEach(function(it){
    var key = it.vendor || ('미지정(' + (CATEGORY_LABEL[it.orderCategory] || '기타') + ')');
    if(!groups[key]) groups[key] = [];
    groups[key].push(it);
  });
  // 2026-09-04(선혜님 지시 - "공간별로 나오게 해줘"): 화면에 입력한 순서
  // 그대로 나열되고 있었는데, 같은 공간(거실/안방 등) 품목끼리 모여서
  // 보이는 게 실무에서 훨씬 보기 편함 - 각 거래처 그룹 안에서 공간 기준
  // 정렬(같은 공간끼리는 원래 입력 순서 그대로 유지되도록 안정 정렬).
  // 2026-10-21: 가나다순을 버리고 고객용 견적서·의뢰서와 같은 층 순서(est-space-order.js: 1층→2층→…→지하)로 통일.
  Object.keys(groups).forEach(function(key){
    var _vOrd = /** @type {any} */ (globalThis).estSpaceOrderMap ? /** @type {any} */ (globalThis).estSpaceOrderMap(groups[key].map(function(it){ return it.space || ''; })) : null;
    groups[key].forEach(function(it, i){ it.__i = i; });
    groups[key].sort(function(a, b){
      if (!_vOrd) return (a.space||'').localeCompare(b.space||'', 'ko');
      return ((_vOrd[a.space||''] - _vOrd[b.space||'']) || (a.__i - b.__i));
    });
  });

  return { groups: groups, cName: cName, cStaff: cStaff, itemCount: filteredItems.length, skipped: skipped };
}

// 2026-11-14(N-137 ⑦): 만들어지지 않은 발주서(캔가공소 제작·레일)가 있으면 그 이유를 발주서 위에 알림으로 보여 줌(인쇄에는 안 찍힘).
function getVendorSkippedNotices(skipped, categoryFilter) {
  if (!skipped) return '';
  var box = 'class="print-hide" style="max-width:720px;margin:0 auto 10px;padding:10px 14px;background:#FBEAE7;color:#C0392B;font-size:12px;font-weight:500;line-height:1.6;border-radius:6px"';
  var out = '';
  if (skipped.production && (!categoryFilter || categoryFilter === 'production')) {
    out += '<div ' + box + '>' + dahIconHtml('warn') + '캔가공소(제작) 발주서가 만들어지지 않았어요 — 거래처 설정에 "제작" 거래처가 정확히 1곳 등록돼 있어야 자동으로 만들어져요 (지금 ' + skipped.productionVendorCount + '곳)</div>';
  }
  if (skipped.material && (!categoryFilter || categoryFilter === 'material')) {
    out += '<div ' + box + '>' + dahIconHtml('warn') + '레일 발주서가 만들어지지 않았어요 — 견적서에 지역(시공 서비스)이 선택되지 않아 시공 없는 배송 건으로 보고 레일을 뺐어요</div>';
  }
  return out;
}
function buildVendorHTML(extraNote, arrivalDatesByVendor, arrivalLocationsByVendor, categoryFilter) {
  // 2026-09-17(선혜님 - "쌍둥이 함수 확인" 재점검으로 발견): today()라는
  // 1줄짜리 래퍼(formatKoreanDate()만 그대로 호출)가 est-doc-customer.js와
  // 이 파일에 똑같이 중복 정의돼 있었음(est-documents.js를 3개로 나눌 때
  // 각자 안에 있던 내부 헬퍼가 그대로 복사됨) - 내용이 완전히 같고 위험도는
  // 낮았지만, 굳이 감쌀 필요 없이 formatKoreanDate()를 직접 불러 정리.
  var collected = collectVendorGroups(categoryFilter);
  var skipNotes = getVendorSkippedNotices(collected.skipped, categoryFilter);

  if(collected.itemCount === 0) {
    var emptyMsgByCategory = dahOrderMap('emptyName'); // 2026-11-15 N-165 P3
    var emptyMsg = categoryFilter ? (emptyMsgByCategory[categoryFilter] || '해당') + ' 발주가 필요한 항목이 없어요.' : '거래처 또는 원단명이 입력된 항목이 없습니다.<br>커튼/블라인드 입력창의 "거래처" 필드를 채운 후 다시 시도해주세요.';
    return '<div class="pv-wrap" style="max-width:720px;margin:0 auto;padding:60px 20px;text-align:center;color:#B0A99F;font-size:13px">'+emptyMsg+(skipNotes ? '<div style="margin-top:14px;color:#C0392B;font-weight:500;line-height:1.7">'+skipNotes.replace(/<div[^>]*>/g,'').replace(/<\/div>/g,'<br>')+'</div>' : '')+'</div>';
  }

  var todayStr = formatKoreanDate();
  var vendors = Object.keys(collected.groups);
  var out = skipNotes;
  vendors.forEach(function(vendor, i){
    var vendorArrivalRaw = arrivalDatesByVendor ? arrivalDatesByVendor[vendor] : '';
    var vendorArrivalStr = vendorArrivalRaw ? formatKoreanDate(new Date(vendorArrivalRaw+'T00:00:00')) : '';
    var vendorLocation = arrivalLocationsByVendor ? arrivalLocationsByVendor[vendor] : '';
    out += '<div style="' + (i > 0 ? 'page-break-before:always;margin-top:40px;' : '') + '">';
    out += buildVendorDocForOne(vendor, collected.groups[vendor], collected.cName, collected.cStaff, i === vendors.length - 1 ? extraNote : null, todayStr, vendorArrivalStr, vendorLocation);
    out += '</div>';
  });
  return out;
}
