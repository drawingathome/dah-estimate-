/* ══════════════════════════════════════════════════
   DAH 견적서 앱 — 고객용 견적서 문서 생성
   (buildCustomerHTML, printForCustomer)
   2026-09-16(선혜님 - "넘어가자"로 est-documents.js 분리 진행):
   예전엔 문서 생성 로직 전체(고객용/발주서/실측시공의뢰서)가 하나의
   2100줄짜리 파일에 있었음 - 세 종류가 서로 내부 함수를 부르지 않는
   것을 직접 확인한 뒤 3개 파일로 분리(est-doc-customer.js/
   est-doc-vendor.js/est-doc-request.js). 함수 이름은 전혀 안 바뀌어서
   부르는 쪽 코드는 하나도 안 바뀜 - 파일만 나뉨.
   ══════════════════════════════════════════════════ */

// 2026-11-28 N-225(선혜님 '할인을 제일 많이 보는데, 할인한 게 안 남으면 안 되지' → '그러자'): 고객용 견적서의 할인을 한 줄 합계가 아니라
// 항목별(쿠폰 이름·추가 할인·끝자리 조정)로 보여 줌. 항목 합이 화면의 할인 합계와 다르면(안전장치) 예전처럼 합계 한 줄만 보여 금액이 틀려 보이는 일을 막음.
// 고객에게 보이는 이름: 직접입력→추가 할인, 끝자리 절사→끝자리 조정(내부 용어를 그대로 노출하지 않음).
function dahCustomerDiscountRowsHtml(sumDisc) {
  var total = parseInt(String(sumDisc).replace(/[^0-9]/g, ''), 10) || 0;
  var bd = (window._estEditState && window._estEditState.lastDiscountBreakdown) || [];
  var items = Array.isArray(bd) ? bd.filter(function(d){ return d && d.amount > 0; }) : [];
  var sum = items.reduce(function(a, d){ return a + d.amount; }, 0);
  var single = '<tr><td class="sum-lbl">할인</td><td class="sum-val" style="color:#282828">' + sumDisc + '</td></tr>';
  if (!items.length || sum !== total) return single;
  function nice(l) {
    var t = String(l || '');
    if (t.indexOf('직접입력') === 0) return '추가 할인';
    if (t.indexOf('끝자리 절사') === 0) return '끝자리 조정';
    return t;
  }
  if (items.length === 1) {
    return '<tr><td class="sum-lbl">할인 <span style="font-size:11px;color:#8A7F76">· ' + escHtml(nice(items[0].label)) + '</span></td><td class="sum-val" style="color:#282828">' + sumDisc + '</td></tr>';
  }
  var out = single;
  items.forEach(function(d){
    out += '<tr class="pv-disc-detail"><td class="sum-lbl" style="font-size:11px;color:#8A7F76;padding-left:14px">· ' + escHtml(nice(d.label)) + '</td><td class="sum-val" style="font-size:11px;color:#8A7F76">-' + d.amount.toLocaleString() + '원</td></tr>';
  });
  return out;
}
function buildCustomerHTML() {
  var cName       = escHtml(document.getElementById('c-name')?.value||'');
  var cPhone      = escHtml(document.getElementById('c-phone')?.value||'');
  var cAddr       = escHtml(document.getElementById('c-addr')?.value||'');
  // 2026-09-15(위 실측/시공 의뢰서와 동일한 이유로 함께 처리): 고객용
  // 견적서도 상세주소를 안 보여주고 있었음 - 완전성을 위해 동일하게 합침.
  var cAddrDetailForCust = (document.getElementById('c-addr2')?.value||'').trim();
  if (cAddrDetailForCust) cAddr = (cAddr ? cAddr+' ' : '') + escHtml(cAddrDetailForCust);
  // 2026-12-23(N-425, 선혜님 '실측 시공일 없어도 된다는 건 배송일 때'): 시공 지역을 고른(=실측·시공이 있는) 견적서에만 상단 번호 줄 끝에 날짜를 보여줌. '시공 안함(배송)'이면 숨김.
  var _hasInstall = !!(/** @type {HTMLInputElement|null} */ (document.getElementById('c-region'))?.value||'');
  var measureDate = _hasInstall ? (/** @type {HTMLInputElement|null} */ (document.getElementById('c-measure'))?.value||'') : '';
  var installDate = _hasInstall ? (/** @type {HTMLInputElement|null} */ (document.getElementById('c-install'))?.value||'') : '';
  var cNo         = document.getElementById('c-no')?.value||'';
  var cStaff      = escHtml(document.getElementById('c-staff')?.value||'장선혜');
  var sumCurtain  = document.getElementById('sum-curtain')?.textContent||'0원';
  var sumSvc      = document.getElementById('sum-svc')?.textContent||'0원';
  var _grandEl = document.getElementById('sum-total');
  var _grandNum = parseInt((_grandEl?.textContent||'0').replace(/[^0-9]/g,''))||0;
  var sumTotal = _grandNum > 0 ? _grandNum.toLocaleString()+'원' : (document.getElementById('sum-total')?.textContent||'0원');
  var sumDisc     = document.getElementById('sum-discount')?.textContent||'';
  var depInp      = document.getElementById('deposit-input');
  var sumDeposit  = '—';
  if(depInp && depInp.value) {
    var depRaw = depInp.getAttribute('data-raw') || depInp.value.replace(/[^0-9]/g,'');
    sumDeposit = depRaw ? parseInt(depRaw).toLocaleString()+'원' : '—';
  }
  var sumBalance = document.getElementById('sum-balance')?.textContent||'—';
  // 2026-10-09(선혜님 - 시험나: 선금 75만원인데 인쇄 화면 잔금이 자동 50%로 남음, 직접 재현 확인):
  // 계약금은 입력창 값을 쓰면서 잔금은 별도 표시(sum-balance)를 읽어 서로 어긋날 수 있었음.
  // 인쇄 화면은 항상 "총액 - 계약금"으로 직접 계산해 둘이 반드시 맞게 함.
  if (_grandNum > 0 && sumDeposit !== '—') {
    var _depNum = parseInt(sumDeposit.replace(/[^0-9]/g,''))||0;
    if (_depNum > 0) sumBalance = Math.max(0, _grandNum - _depNum).toLocaleString()+'원';
  }
  // 2026-10-09: "50%" 라벨은 실제 계약금이 총액의 50%일 때만 표시(75만원 선금인데 50%로 찍히던 문제).
  var _depN = parseInt((sumDeposit||'').replace(/[^0-9]/g,''))||0;
  var _isHalf = _grandNum > 0 && _depN > 0 && Math.abs(_depN - _grandNum*0.5) <= 1000;
  var _depPctLabel = _isHalf ? ' 50%' : '';
  var _balPctLabel = _isHalf ? ' 50%' : '';
  var curTab     = currentTab||'ga';
  var isFinal    = curTab==='final';
  var docLabel   = isFinal ? '최종 견적서' : '가견적서';

  function fmtDate2(d){
    if(!d) return '—';
    if(d.includes('년')) return d.replace(/\s+/g,' ').trim();
    if(d.includes('-')){ var p=d.split('-'); return p[0]+'년 '+parseInt(p[1])+'월 '+parseInt(p[2])+'일'; }
    if(d.length>=8) return d.slice(0,4)+'년 '+parseInt(d.slice(4,6))+'월 '+parseInt(d.slice(6,8))+'일';
    return d||'—';
  }
  // 2026-09-17(선혜님 - "쌍둥이 함수 확인" 재점검으로 발견): today()라는
  // 1줄짜리 래퍼(formatKoreanDate()만 그대로 호출)가 이 파일과
  // est-doc-vendor.js에 똑같이 중복 정의돼 있었음(est-documents.js를
  // 3개로 나눌 때 각자 안에 있던 내부 헬퍼가 그대로 복사됨) - 유일한
  // 호출부를 formatKoreanDate() 직접 호출로 바꾸면서 이 정의는 제거.

  
  var curtainRows=[];
  document.querySelectorAll('#curtain-body tr').forEach(function(tr){
    var space=tr.querySelector('.space-inp')?.value||'';
    var name =tr.querySelector('.c-display-name')?.value||'';
    var pleat=tr.querySelector('.pleat-type')?.value||'';
    var open =tr.querySelector('.open-type')?.value||'';
    var hem  =tr.querySelector('.hem-type')?.value||'';
    var mw   =tr.querySelector('.mw')?.value||'';
    var mh   =tr.querySelector('.mh')?.value||'';
    var pnum =tr.querySelector('.pnum')?.value||'';
    var price=getPriceVal(tr.querySelector('.cprice'))||0;
    var amt  =tr.querySelector('.camt')?.textContent||'—';
    var spec =[pleat,open,hem].filter(Boolean).join(' · ');
    // 2026-08-15: 공간명/제품명을 둘 다 안 입력하면 이 행이 고객용 문서
    // "표"에서 통째로 빠지던 심각한 사각지대(선혜님과 "실무 조합 검증" 중
    // 재현으로 발견) - 금액은 제품소계/최종금액에 정확히 반영되는데 표에는
    // 안 나와서, 고객이 "내가 뭘 주문했는지" 문서로 확인할 수 없는 상태가
    // 조용히 발생할 수 있었음. 실제로 치수나 단가가 입력된 "유효한 행"이면
    // 공간/제품명이 비어있어도 표시하도록 필터 완화.
    if(name||space||mw||price) curtainRows.push({
      space:escHtml(space||'기타'),name:escHtml(name),spec:escHtml(spec),
      mw:mw,mh:mh,pnum:pnum,price:price,amt:amt,type:'curtain'
    });
  });

  
  var blindRows=[];
  document.querySelectorAll('#blind-body tr').forEach(function(tr){
    var space=tr.querySelector('.space-inp')?.value||'';
    var name =tr.querySelector('.c-display-name')?.value||tr.querySelectorAll('td')[1]?.querySelector('input')?.value||'';
    var kind =tr.querySelector('.blind-kind')?.value||'';
    var handle=tr.querySelector('.handle-dir')?.value||'';
    var bw   =tr.querySelector('.bmw')?.value||'';
    var bh   =tr.querySelector('.bmh')?.value||'';
    var sqm  =tr.querySelector('.bsqm')?.textContent||'';
    var price=getPriceVal(tr.querySelector('.blind-price'))||0;
    var amt  =tr.querySelector('.bamt')?.textContent||'—';
    var addon=tr.querySelector('.blind-opt')?.value||'';
    // 2026-08-15: 커튼과 동일한 이유로 필터 완화 - 종류/치수/단가가 입력된
    // 유효한 행이면 공간/제품명이 비어있어도 표시.
    if(name||space||kind||bw||price) blindRows.push({
      space:escHtml(space||'기타'),name:escHtml(name),kind:escHtml(kind),handle:escHtml(handle),
      addon:escHtml(addon),bw:bw,bh:bh,sqm:sqm,price:price,amt:amt,type:'blind'
    });
  });

  
  var svcRows=[];
  document.querySelectorAll('#svc-body tr').forEach(function(tr){
    // 2026-09-18(선혜님 - "그럼 청구는 되지만 실측이나 시공에서 안뜨잖아"로
    // svc-body에 "위치" 칸 신설하면서, td 순서가 밀려 인덱스 기반 참조가
    // 다 깨질 뻔함 - 클래스명 기반으로 바꿔서 컬럼 순서 변화에 안전하게 함.
    var svcType=tr.querySelector('.svc-kind')?.value||'';
    var svcSpace=tr.querySelector('.svc-space')?.value||'';
    var desc =tr.querySelector('.svc-content')?.value||'';
    var price=getPriceVal(tr.querySelector('.sprice'));
    var qty  =parseFloat(tr.querySelector('.sqty')?.value)||1;
    var amt  =tr.querySelector('.samt')?.textContent||'';
    // 2026-10-20(시험타 사례): 내용이 비어 있어도 금액이 있으면 시공 자재 줄에 포함(합계와 줄 합계가 항상 같도록)
    if(amt&&amt!=='0원') svcRows.push({svcType:escHtml(svcType),space:escHtml(svcSpace),desc:escHtml(desc),price:price,qty:qty,amt:amt});
  });

  // 2026-09-15(선혜님 지시 - 침구/러그 등 기타 품목 신설): 커튼/블라인드와
  // 같은 고객용 표에 합쳐서 보여줌 - 실제 침구 제품 견적서 캡처와 칸
  // 구성이 거의 같아서(품명/사이즈/가격/수량) 새 표를 따로 만들지 않고
  // 기존 표의 "폭" 칸 자리에 수량을 넣는 정도로 재사용. 공간 그룹은
  // "기타"로 묶임(커튼처럼 방 단위 공간이 있는 제품이 아니라서).
  var otherRows=[];
  document.querySelectorAll('#other-body tr').forEach(function(tr){
    var name = tr.querySelector('.other-name')?.value||'';
    var size = tr.querySelector('.other-size')?.value||'';
    var price = getPriceVal(tr.querySelector('.other-price'))||0;
    var qty = tr.querySelector('.other-qty')?.value||'1';
    var amt = tr.querySelector('.oamt')?.textContent||'—';
    if(name||size||price) otherRows.push({
      space:escHtml('기타'),name:escHtml(name),spec:'',sizeText:escHtml(size),
      mw:'',mh:'',pnum:qty,price:price,amt:amt,type:'other'
    });
  });

  var allRows = curtainRows.concat(blindRows).concat(otherRows);
  var prodHTML = '';
  if(allRows.length) {
    // 2026-12-21(F-65·N-413 선혜님 '폭에 수량 1이 되어있네'): 이 칸은 커튼은 '폭 수', 침구 등 기타 품목은 '수량'이 들어가므로 칸 제목을 내용에 맞춘다.
    var _hasOtherRow = otherRows.length > 0, _hasWidthRow = (curtainRows.length + blindRows.length) > 0;
    var qtyHeadLabel = _hasOtherRow ? (_hasWidthRow ? '폭·수량' : '수량') : '수량(폭)'; // 2026-12-24(N-433 선혜님 '폭 열 표기 정리'): 커튼만 있을 때 '폭' → '수량(폭)'
    prodHTML += '<div class="pv-table-scroll-wrap pv-prod6-wrap"><div class="pv-table-scroll"><table class="pv-prod-table pv-prod6">';
    prodHTML += '<colgroup><col style="width:13%"><col style="width:14%"><col style="width:35%"><col class="pv-hide-m" style="width:9%"><col class="pv-hide-m" style="width:13%"><col style="width:16%"></colgroup>';
    prodHTML += '<thead><tr><th style="text-align:left">공간</th><th style="text-align:left">사이즈(cm)</th><th style="text-align:left">제품명</th><th class="r pv-hide-m">'+qtyHeadLabel+'</th><th class="r pv-hide-m">단가</th><th class="r">금액</th></tr></thead><tbody>';

    // 고객용 견적서는 "공간"(거실/안방/자녀방 등) 기준으로 묶어서 보여줌 —
    // 입력화면(내부관리)에서는 커튼/블라인드로 나눠 작성하지만, 고객이 받는 문서는
    // "이 방에 뭐가 들어가는지"가 한눈에 보이는 게 더 자연스럽다는 피드백 반영.
    // 공간 등장 순서(처음 나온 순서)를 그대로 유지한다.
    var spaceOrder = [];
    var spaceGroups = {};
    allRows.forEach(function(r) {
      var key = r.space || '기타';
      if (!spaceGroups[key]) { spaceGroups[key] = []; spaceOrder.push(key); }
      spaceGroups[key].push(r);
    });

    // 2026-10-21: 공간 순서는 est-space-order.js 한 곳의 규칙(1층→2층→…→지하, 층 표기 없는 공간은 앞 공간과 같은 층)을 따름
    try {
      var _ordMap = /** @type {any} */ (globalThis).estSpaceOrderMap ? /** @type {any} */ (globalThis).estSpaceOrderMap(allRows.map(function(r){ return r.space || '기타'; })) : null;
      if (_ordMap) spaceOrder.sort(function(a, b) { return _ordMap[a] - _ordMap[b]; });
    } catch (eOrd) { /* 정렬 실패해도 문서는 예전 순서로 정상 출력 */ }

    function renderCurtainRow(r, isFirst, groupSize) {
      var specArr = r.spec.split(' · ');
      var usedSpecAsTitle = !r.name;
      var title = r.name || specArr[0] || '커튼';
      var subSpec = (usedSpecAsTitle ? specArr.slice(1) : specArr).join(' · ');
      var spaceCell = isFirst ? '<td class="space-cell" rowspan="'+groupSize+'"><span class="space-cell-text">'+(r.space||'')+'</span></td>' : '';
      var html = '<tr'+(isFirst?' class="pv-group-first"':'')+'>'
        +spaceCell
        +'<td class="sz'+(r.type==='other'?' sz-wrap':'')+'">'+(r.mw?r.mw+'×'+r.mh:(r.sizeText||'—'))+'</td>'
        +'<td class="name">'+title+(subSpec?'<div class="pv-cell-sub">'+subSpec+'</div>':'')
        // 2026-12-20(N-385 선혜님 '수량이 없는 견적서는 누락'): 침구 등 기타 품목은 폰에서 숨겨지는 '폭' 칸에 수량이 들어 있어 폰에는 수량이 안 보였음 → 폰 전용 한 줄로 수량 표시(PC·인쇄·PDF는 폭 칸에 '수량 N')
        +(r.type==='other'?'<div class="pv-cell-sub pv-qty-m">수량 '+escHtml(String(r.pnum||'1'))+'개</div>':'')+'</td>'
        +'<td class="r pv-hide-m" style="color:#B0A99F;font-size:10.5px">'+(r.pnum?(r.type==='other'?escHtml(String(r.pnum))+'개':r.pnum):'—')+'</td>'
        +'<td class="r pv-hide-m" style="color:#B0A99F;font-size:10.5px">'+(r.price?r.price.toLocaleString():'—')+'</td>'
        +'<td class="amt">'+r.amt+'</td>'
        +'</tr>';
      return html;
    }
    function renderBlindRow(r, isFirst, groupSize) {
      var usedKindAsTitle = !r.name;
      var title = r.name || r.kind || '블라인드';
      var subParts = [];
      if (!usedKindAsTitle) subParts.push(r.kind);
      if (r.handle) subParts.push(r.handle);
      if (r.sqm) subParts.push(r.sqm);
      var subSpec = subParts.join(' · ');
      var spaceCell = isFirst ? '<td class="space-cell" rowspan="'+groupSize+'"><span class="space-cell-text">'+(r.space||'')+'</span></td>' : '';
      var html = '<tr'+(isFirst?' class="pv-group-first"':'')+'>'
        +spaceCell
        +'<td class="sz">'+(r.bw?r.bw+'×'+r.bh:'—')+'</td>'
        +'<td class="name">'+title+(subSpec?'<div class="pv-cell-sub">'+subSpec+'</div>':'')+'</td>'
        +'<td class="r pv-hide-m">—</td>'
        +'<td class="r pv-hide-m" style="color:#B0A99F;font-size:10.5px">'+(r.price?r.price.toLocaleString():'—')+'</td>'
        +'<td class="amt">'+r.amt+'</td>'
        +'</tr>';
      return html;
    }

    spaceOrder.forEach(function(spaceKey) {
      var groupSize = spaceGroups[spaceKey].length;
      spaceGroups[spaceKey].forEach(function(r, idx) {
        var isFirst = (idx === 0);
        prodHTML += (r.type === 'blind') ? renderBlindRow(r, isFirst, groupSize) : renderCurtainRow(r, isFirst, groupSize);
      });
    });
    prodHTML += '</tbody></table></div></div>';
  }

  
  var svcHTML = '';
  if(svcRows.length) {
    // 2026-08-15: 고객용 출력에서 실측+시공비/레일/전동및부자재/기타옵션을
    // "시공 서비스" 표 자체에 4줄(값 있는 것만)로 정리해서 보여줌
    // (기존엔 표는 한 줄로 뭉뚱그리고 세부내역을 참고사항에 텍스트로
    // 넣었었는데, 선혜님 정정으로 "시공서비스 표 안에" 정리하는 것으로 변경).
    // 2026-08-15: 참고사항을 4줄 고정 구조로 재구성(선혜님 요청):
    // ①실측+시공비(지역별) ②레일 ③전동 및 부자재 ④기타 옵션(블라인드옵션 외)
    // 2026-09-22(선혜님 - "쌍둥이함수까지 찾아"로 발견/통합): 예전엔
    // 여기서 이 4그룹 분류를 독자적으로 다시 계산하고 있어서, 위
    // renderSvcSummary()(est-product-calc.js, 내부 화면용)와 서로 다른
    // 기준을 쓰다가 어긋날 수 있었음 - 이제 공용함수 categorizeSvcRow로
    // 통일해서 내부 화면과 고객용 문서가 항상 같은 금액을 보여주게 함.
    var measureInstallSum = 0;
    var railSum = 0, railDetailBits = [];
    var motorMaterialSum = 0;
    var etcOptionSum = 0;
    document.querySelectorAll('#svc-body tr').forEach(function(tr){
      var desc = tr.querySelector('.svc-content')?.value || '';
      var price = getPriceVal(tr.querySelector('.sprice'));
      var qty = parseFloat(tr.querySelector('.sqty')?.value) || 1;
      var amt = price * qty;
      // 2026-10-20(시험타 사례): 예전엔 "내용" 칸이 비어 있으면 금액이 있어도 고객용 문서 줄에서 통째로 빠졌음(합계·내부 요약은 포함) →
      // 시공 자재 줄들의 합이 소계와 안 맞고, 마지막에 추가한 시공비 100만원이 "실측+시공비"에 반영 안 됨. 금액이 있으면 내용이 비어도 항상 포함.
      if (!amt) return;
      var svcSpaceVal = tr.querySelector('.svc-space')?.value || '';
      var group = (typeof categorizeSvcRow === 'function') ? categorizeSvcRow(tr) : 'etc';
      if (group === 'measureInstall') {
        measureInstallSum += amt;
      } else if (group === 'rail') {
        railSum += amt;
        // 2026-09-18: 위치가 이제 desc 텍스트에 안 합쳐져 있으므로(별도
        // .svc-space 칸으로 분리됨), 여기 요약 표시에서 다시 붙여줌.
        railDetailBits.push((svcSpaceVal ? svcSpaceVal + ' ' : '') + (desc || '').trim() + (qty > 1 ? ' ' + qty + '개' : ''));
      } else if (group === 'motor') {
        motorMaterialSum += amt;
      } else {
        etcOptionSum += amt;
      }
    });
    // 2026-08-15: 4줄이 이제 시공서비스 표에 직접 행으로 렌더링되므로,
    // 참고사항에 별도 텍스트로 중복 표시할 필요가 없어짐(아래 svcLines 참고).

    // 2026-08-15: 4줄(실측+시공비/레일/전동및부자재/기타옵션)을 참고사항
    // 텍스트가 아니라 "시공 서비스" 표 자체의 실제 행으로 렌더링(선혜님
    // 정정: "시공서비스에 정리하자는 말이었다" — 예전엔 표는 여전히
    // "세부 내역은 하단 참고사항을 확인해주세요" 한 줄로 뭉뚱그려두고,
    // 정작 4줄은 완전히 다른 섹션인 참고사항에 작은 글씨로 묻혀있었음).
    svcHTML += '<div class="pv-table-scroll-wrap"><div class="pv-table-scroll"><table class="pv-prod-table" style="margin-top:0">';
    svcHTML += '<colgroup><col style="width:70%"><col style="width:30%"></colgroup>';
    svcHTML += '<thead><tr><th style="text-align:left">품목</th><th class="r">금액</th></tr></thead><tbody>';
    var svcLines = [];
    if (measureInstallSum > 0) svcLines.push(['실측 + 시공비', measureInstallSum]);
    if (railSum > 0) svcLines.push(['레일', railSum]);
    if (motorMaterialSum > 0) svcLines.push(['전동 및 부자재', motorMaterialSum]);
    if (etcOptionSum > 0) svcLines.push(['기타 옵션', etcOptionSum]);
    svcLines.forEach(function(line){
      svcHTML += '<tr>';
      svcHTML += '<td style="font-size:11px;color:#8E8078">' + line[0] + '</td>';
      svcHTML += '<td class="amt">' + line[1].toLocaleString() + '원</td>';
      svcHTML += '</tr>';
    });
    svcHTML += '</tbody></table></div></div>';
  }

  

  
  var processHTML = '';
  if(true){
    // 2026-08-14: 기존에 쓰시던 견적서(PROCESS 섹션) 형식으로 압축(선혜님 확인).
    // 예전엔 5단계가 각각 번호 뱃지+제목+설명으로 2줄씩 차지해 389px(문서 전체의
    // 25%)를 써서 A4 1페이지를 넘기는 주원인이었음. "번호. 제목 : 설명" 한 줄
    // 형식으로 바꿔 내용은 그대로 두면서 높이만 대폭 줄임.
    var steps=[
      ['상담 및 제품 선택','제품을 확인하고 커튼의 종류, 디자인, 소재 등을 상담하여 선택'],
      ['계약금 결제 및 일정 확정','1차 견적 확인 후 계약금(총 금액의 50%)을 결제하며, 실측 및 시공 일정을 확정'],
      ['실측 및 최종 결제','현장 실측 후 최종 견적 안내 및 잔금 결제. 실측 이후에는 제작이 진행되어 취소 및 변경이 불가능 합니다.'],
      ['제품 제작','결제 완료 후 제품 제작 및 시공 준비가 진행'],
      ['시공 및 설치','약속된 일정에 시공팀이 현장을 방문하여 커튼 시공 및 설치 완료']
    ];
    processHTML = '<div class="pv-process">';
    processHTML += '<div class="pv-process-title">진행 순서</div>';
    processHTML += '<div class="pv-timeline">';
    steps.forEach(function(s,i){
      var isLast = (i === steps.length-1);
      processHTML += '<div class="pv-tl-step'+(isLast?' pv-tl-last':'')+'">'
        +'<span class="pv-tl-dot">'+(i+1)+'</span>'
        +(isLast?'':'<span class="pv-tl-line"></span>')
        +'<div class="pv-tl-text"><strong>'+s[0]+'</strong> — '+s[1]+'</div>'
        +'</div>';
    });
    processHTML += '</div></div>';
  }

  
  var cMemo = document.getElementById('c-memo')?.value||'';
  var notesHTML = '';
  var noteItems = [];
  // 2026-08-15: 시공 서비스 세부내역은 이제 "시공 서비스" 표 자체에
  // 직접 4줄로 표시되므로(위 svcLines 참고), 참고사항에는 더 이상
  // 중복해서 넣지 않음.
  if(cMemo) noteItems.push(cMemo);
  
  noteItems.push('맞춤제작 특성상 계약 후 취소·변경이 불가합니다.');
  if(noteItems.length){
    notesHTML = '<div class="pv-notes">';
    notesHTML += '<div class="pv-notes-title">참고사항</div>';
    noteItems.forEach(function(n){
      notesHTML += '<div class="pv-notes-item">'+n+'</div>';
    });
    notesHTML += '</div>';
  }

  
  var out = '<div class="pv-wrap" style="max-width:720px;margin:0 auto">';

  
  out += '<div class="pv-header">'
      +'<div>'
      +'<img class="pv-logo" style="height:36px;display:block;object-fit:contain" src="'+DAH_LOGO_B64+'" alt="드로잉엣홈">'
      +'</div>'
      +'<div class="pv-header-right">'
      +''
      +'<div class="pv-doc-title">'+docLabel+'</div>'
      +'</div>'
      +'</div>';
  // 2026-08-15: 커튼 주름(pleat)을 추상화한 시그니처 요소 — 헤더 바로 아래
  // 얇은 세로선을 불규칙한 간격으로 배치해 "이 문서는 커튼/블라인드 회사
  // 것"이라는 걸 은근히 알려줌(선혜님 디자인 피드백 반영 — 뻔한 헤어라인
  // 신문스타일에서 벗어나 브랜드 고유의 시그니처를 하나 넣음).
  // 2026-08-15: 시그니처(주름 패턴) 제거 - 너무 미묘해서 있으나마나 하다는
  // 선혜님 판단. 억지로 살리기보다 깔끔하게 없애기로 함.

  // 2026-12-23(N-431, 선혜님 '수신자 칸에 담당자·실측·시공 넣기'): 번호 줄은 No.·발행일만 남기고, 담당자·실측·시공은 오른쪽 수신자 칸으로 옮겨 양쪽 높이를 맞춤(폰에서 번호 줄이 잘리던 문제도 함께 해소).
  out += '<div class="pv-meta">'
      +'<span>No. <strong>'+(cNo||'—')+'</strong></span>'
      +'<span>발행일 <strong>'+formatKoreanDate()+'</strong></span>'
      +'<span>유효기간 <strong>발행일로부터 7일</strong></span>' // 2026-12-24(N-433): 참고사항 속에 있던 유효기간을 상단으로
      +'</div>';

  // 2026-08-15: 공급자/수신자를 나란히 비교하는 2열 구조를 폐기(선혜님
  // 피드백 — "간격이 안 맞다": 공급자는 항상 4줄, 수신자는 최대 2줄이라
  // 구조적으로 항상 불균형했음). 수신자(고객)를 중심에 크게, 공급자
  // 고정정보는 문서 하단으로 이동해 컴팩트한 한 줄로 처리.
  // 2026-12-23(N-427, 선혜님 '공급자·수신자 나란히' 선택 — 사진 속 옛 견적서 방식): 왼쪽 공급자 / 오른쪽 수신자 2열.
  // (8/15에 '간격이 안 맞는다'며 없앴던 구조라, 양쪽 모두 라벨+같은 줄 간격으로 맞춤. 폰에서는 위아래 1열)
  out += '<div class="pv-parties">'
      +'<div class="pv-side pv-supplier-line">'
      +'<div class="pv-side-label">공급자</div>'
      +'<div class="pv-side-name">드로잉엣홈</div>'
      +'<div>사업자 120-11-39858 · 대표 장선혜</div>'
      +'<div>대표번호 02-2226-7409</div>'
      +'<div>info@drawingathome.co.kr</div>'
      +'<div>서울 서초구 사평대로 53길 64 1층</div>'
      +'</div>'
      +'<div class="pv-side pv-recipient">'
      +'<div class="pv-recipient-label pv-side-label">수신자</div>'
      +'<div class="pv-recipient-name">'+cName+' 님</div>'
      +(cPhone?'<div class="pv-recipient-info">'+cPhone+'</div>':'')
      +(cAddr?'<div class="pv-recipient-info">'+cAddr+'</div>':'')
      // 2026-12-24(N-432, 선혜님 '담당자·실측·시공이 한 줄이라 눈에 안 들어온다' → '2줄로 정리' 선택): 1줄 담당자 / 2줄 실측·시공 날짜
      +'<div class="pv-recipient-info pv-recipient-meta pv-recipient-staff">'
      +'<span>담당자 <strong>'+(cStaff||'장선혜')+'</strong></span>'
      +'</div>'
      +((measureDate||installDate)?'<div class="pv-recipient-info pv-recipient-meta pv-recipient-dates">'
        +(measureDate?'<span>실측 <strong>'+escHtml(fmtDate2(measureDate))+'</strong></span>':'')
        +(installDate?'<span>시공 <strong>'+escHtml(fmtDate2(installDate))+'</strong></span>':'')
        +'</div>':'')
      +'</div>'
      +'</div>';

  
  // 2026-12-20(선혜님 '상단에 실측 시공일은 없어도 되잖아'): 고객용 견적서 상단의 '실측 예정/시공 예정' 줄은 표시하지 않음(일정은 실측·시공요청서·대시보드에 있음)

  if(prodHTML){
    // 2026-09-15(기타 품목 신설): 침구/러그만 있는 견적인데 헤더가 "커튼 ·
    // 블라인드"라고 고정돼 있으면 어색함 - 실제 들어있는 종류에 맞게 문구 조정.
    var hasCurtainOrBlind = (curtainRows.length + blindRows.length) > 0;
    var hasOther = otherRows.length > 0;
    var sectionLabel = hasCurtainOrBlind && hasOther ? '커튼 · 블라인드 · 기타'
      : hasOther ? '제품 내역' : '커튼 · 블라인드';
    out += '<div class="pv-section">';
    out += '<div class="pv-section-title">'
        +'<svg width="20" height="20" viewBox="0 0 20 20" style="vertical-align:-5px;margin-right:6px"><line x1="2" y1="3.5" x2="18" y2="3.5" stroke="#1A1A1A" stroke-width="1.3" stroke-linecap="round"/><path d="M5.5 4.5 Q7.5 11 5.5 17.5" stroke="#1A1A1A" stroke-width="1.1" fill="none" stroke-linecap="round"/><path d="M10 4.5 Q12 11 10 17.5" stroke="#1A1A1A" stroke-width="1.1" fill="none" stroke-linecap="round"/><path d="M14.5 4.5 Q16.5 11 14.5 17.5" stroke="#1A1A1A" stroke-width="1.1" fill="none" stroke-linecap="round"/></svg>'
        +sectionLabel+'</div>';
    out += prodHTML;
    out += '</div>';
  }

  
  if(svcHTML){
    out += '<div class="pv-section">';
    out += '<div class="pv-section-title">'
        +'<svg width="20" height="20" viewBox="0 0 20 20" style="vertical-align:-5px;margin-right:6px"><rect x="1.5" y="7.5" width="17" height="5" rx="2.5" stroke="#1A1A1A" stroke-width="1.2" fill="none"/><circle cx="10" cy="10" r="1.6" stroke="#1A1A1A" stroke-width="1" fill="none"/></svg>'
        +'시공 자재</div>';
    out += svcHTML;
    out += '</div>';
  }

  
  // 2026-12-24(N-433 선혜님 '소계·최종견적 중복 정리'): 시공 자재도 할인도 없으면 '제품 소계'와 '최종 견적'이 같은 금액이라 소계 줄을 생략
  var _hasDiscRow = !!(sumDisc && sumDisc !== '-0원' && sumDisc !== '');
  if(svcRows.length || _hasDiscRow){
  out += '<div class="pv-summary-divider"></div>';
  out += '<table class="pv-sum-table pv-sum-indent" style="margin-top:0">';
  out += '<colgroup><col style="width:70%"><col style="width:30%"></colgroup>';
  out += '<tr><td class="sum-lbl">제품 소계</td><td class="sum-val">'+sumCurtain+'</td></tr>';
  if(svcRows.length) out += '<tr><td class="sum-lbl">시공 자재</td><td class="sum-val">'+sumSvc+'</td></tr>';
  if(_hasDiscRow) out += dahCustomerDiscountRowsHtml(sumDisc);
  out += '</table>';
  }

  // 2026-08-15: "최종 견적"을 표 행에서 완전히 분리 — 그동안 모든 섹션이
  // "제목-얇은선-표" 패턴만 반복돼서 리듬감이 없다는 지적(선혜님) 반영.
  // 유일하게 여기서만 다른 비율(가운데 정렬, 훨씬 큰 여백, 상하 이중선)을
  // 써서 시선이 자연스럽게 멈추는 지점으로 만듦.
  out += '<div class="pv-total-block">'
      +'<span class="pv-total-label">최종 견적</span>'
      +'<span class="pv-total-value">'+sumTotal+'</span>'
      +'</div>';

  
  out += '<div class="pv-payment-split" style="border-top:none">'
      +'<div class="pv-payment-item">'
      +'<div class="pv-payment-label">계약금'+_depPctLabel+' <span class="pv-payment-sub">· 계약 시 납부</span></div>'
      +'<div class="pv-payment-amount">'+sumDeposit+'</div>'
      +'</div>'
      +'<div class="pv-payment-item">'
      +'<div class="pv-payment-label">잔금'+_balPctLabel+' <span class="pv-payment-sub">· 실측 후 납부</span></div>'
      +'<div class="pv-payment-amount">'+sumBalance+'</div>'
      +'</div>'
      +'</div>';

  // 2026-12-24(N-433 선혜님 '입금 계좌를 계약금 칸 옆으로'): 맨 아래 작은 글씨였던 결제 계좌를 계약금·잔금 바로 아래로 올림
  var _acctSettings = {};
  try { _acctSettings = JSON.parse(localStorage.getItem('dah_settings') || '{}'); } catch(e){}
  var _bankName = _acctSettings.bank || '국민은행';
  var _acctNum = _acctSettings.account || '015401-04-258798';
  var _holderName = _acctSettings.holder || '장선혜';
  out += '<div class="pv-bank"><strong>결제 계좌</strong>&nbsp;&nbsp;' + _bankName + ' ' + _acctNum + '&nbsp;&nbsp;예금주: ' + _holderName + '(드로잉엣홈)</div>';

  // 2026-08-22(선혜님 발견): A4 표준 옵션에서 내용이 2페이지로 넘어갈 때,
  // 참고사항+PROCESS까지는 1페이지 끝에 억지로 다 들어가고 결제계좌 한 줄만
  // 뚝 떨어져서 2페이지 맨 위에 혼자 남고 나머지는 텅 비는 문제가 있었음
  // (참고사항/PROCESS/결제계좌가 서로 묶여있지 않고 따로 흘러서 생김).
  // 세 블록을 한 덩어리(.pv-tail-group)로 묶어서, 남은 공간에 다 못 들어가면
  // 이 덩어리 전체가 통째로 다음 페이지로 넘어가도록 함 — 마지막 줄만 혼자
  // 떨어지는 대신, 참고사항부터 결제계좌까지 다음 페이지에 다 같이 나옴.
  out += '<div class="pv-tail-group">';

  out += notesHTML;

  out += processHTML;

  // 계좌정보는 설정탭에 저장된 값을 사용 — 예전엔 여기 문구가 코드에 고정되어 있어서
  // 설정탭에서 계좌번호/은행명을 바꿔도 견적서에는 전혀 반영이 안 되고 있었음

  out += '</div>'; // .pv-tail-group 닫기

  out += '</div>';
  return out;
}
function printForCustomer() {
  // 2026-08-24: "저장 당시 금액 고정" 보기 모드일 때는 calcTotal()로 다시
  // 계산하면 그 순간 최신 설정으로 덮어써버려서 얼려둔 의미가 없어짐 —
  // 이 경우엔 재계산 대신 저장된 스냅샷을 그대로 다시 적용만 함.
  if (window._estEditState.viewingFrozenEstimate && window._estEditState.lastCalcBreakdown && typeof applyFrozenBreakdown === 'function') {
    applyFrozenBreakdown(window._estEditState.lastCalcBreakdown);
  } else {
    calcTotal();
  }
  var html = buildCustomerHTML();

  // 구글드라이브에 저장 (2026-08-02 추가, 이후 확정견적서만 저장하도록 조정) —
  // 가견적서는 아직 확정 전이라 자주 바뀔 수 있어서 매번 저장하면 드라이브가
  // 지저분해짐. 확정견적서만 저장.
  // 2026-09-22(선혜님 - "다 해야지"로 전 영역 재검사 중 발견 - est-save.js의
  // 확정상태 버그와 정확히 같은 계열): "확정 여부"를 확정 버튼이 아니라
  // "최종견적서" 탭의 화면 표시(classList)로 판단하고 있었음 - 확정 버튼을
  // 안 눌러도 그냥 탭만 전환해서 고객용 미리보기를 열면 구글드라이브에
  // "확정견적서"로 저장돼버려서, 위 주석이 막으려던 바로 그 문제(드라이브가
  // 아직 확정 안 된 임시 버전으로 지저분해짐)가 실제로 재현 가능했음.
  var isFinalForDrive = !!window._estEditState.estimateConfirmedAt;
  if (isFinalForDrive) {
    var cNameForDrive2 = document.getElementById('c-name')?.value || '미지정고객';
    var cStaffForDrive2 = document.getElementById('c-staff')?.value || '';
    saveDocumentToDrive('확정견적서', cNameForDrive2, '', html, cStaffForDrive2);
  }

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
  var isFinal = (document.getElementById('status-final')?.classList.contains('on'));
  var navLabel = document.createElement('span');
  navLabel.textContent = isFinal ? '최종 견적서 — 고객용 미리보기' : '가견적서 — 고객용 미리보기';
  navLabel.textContent = (window.innerWidth <= 600) ? (isFinal ? '최종 견적서' : '가견적서') : navLabel.textContent;
  navLabel.style.cssText = 'color:rgba(255,255,255,0.6);font-size:11px;font-weight:600;letter-spacing:0.3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0;flex:1 1 auto;margin-right:8px';
  var navBtns = document.createElement('div');
  navBtns.style.cssText = 'display:flex;gap:var(--sp-2);flex-shrink:0';
  var closeBtn = document.createElement('button');
  closeBtn.textContent = '✕ 닫기';
  closeBtn.onclick = function(){
    document.getElementById('pv-overlay').remove();
    document.body.style.overflow = '';
    document.body.classList.remove('preview-open');
  };
  closeBtn.style.cssText = 'padding:7px 16px;background:rgba(255,255,255,0.1);color:#fff;border:1px solid rgba(255,255,255,0.2);border-radius:4px;cursor:pointer;font-size:11px;font-family:inherit;white-space:nowrap;flex-shrink:0';
  var printBtn = document.createElement('button');
  printBtn.textContent = '인쇄 / PDF 저장';
  printBtn.onclick = openPdfModal;
  printBtn.style.cssText = 'padding:7px 18px;background:#282828;color:#fff;border:none;border-radius:4px;cursor:pointer;font-size:11px;font-weight:700;font-family:inherit;white-space:nowrap;flex-shrink:0';
  var shareBtn = document.createElement('button');
  shareBtn.textContent = '💬 카톡 공유';
  shareBtn.onclick = shareEstimatePDF;
  shareBtn.style.cssText = 'padding:7px 18px;background:#C24A14;color:#fff;border:none;border-radius:4px;cursor:pointer;font-size:11px;font-weight:700;font-family:inherit;white-space:nowrap;flex-shrink:0';
  navBtns.appendChild(closeBtn);
  navBtns.appendChild(shareBtn);
  navBtns.appendChild(printBtn);
  // 2026-10-29(N-49): 폰(600px 이하)에선 버튼 좌우 여백·막대 여백을 줄여 제목이 "가…"로 잘리지 않게 함
  if (window.innerWidth <= 600) {
    nav.style.padding = '0 10px';
    navBtns.style.gap = '6px';
    [closeBtn, shareBtn, printBtn].forEach(function(b){ b.style.padding = '7px 9px'; });
  }
  nav.appendChild(navLabel);
  nav.appendChild(navBtns);

  
  var content = document.createElement('div');
  content.style.cssText = 'flex:1;padding:32px 20px 60px;display:flex;justify-content:center';
  var inner = document.createElement('div');
  inner.style.cssText = 'width:100%;max-width:640px';
  inner.innerHTML = html;
  content.appendChild(inner);

  ov.appendChild(nav);
  ov.appendChild(content);
  document.body.appendChild(ov);
  document.body.style.overflow = 'hidden';
  document.body.classList.add('preview-open');

  // 2026-08-16: 모바일에서 표(공간/사이즈/제품명/폭/단가/금액)가 화면보다 넓어서
  // 옆으로 스크롤해야 하는데, "더 있다"는 걸 알려주는 표시가 없으면 사용자가
  // 스크롤 가능하다는 걸 모르고 놓칠 수 있음 — 오른쪽 그라데이션 힌트를 넣고,
  // 끝까지 스크롤하면 자연스럽게 사라지게 함.
  ov.querySelectorAll('.pv-table-scroll').forEach(function(scrollEl) {
    var wrap = scrollEl.closest('.pv-table-scroll-wrap');
    if (!wrap) return;
    function updateHint() {
      var atEnd = scrollEl.scrollLeft + scrollEl.clientWidth >= scrollEl.scrollWidth - 2;
      wrap.classList.toggle('scrolled-end', atEnd);
    }
    updateHint();
    scrollEl.addEventListener('scroll', updateHint, { passive: true });
  });
}

