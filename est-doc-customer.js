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
  var cStaff      = escHtml((document.getElementById('c-staff')?.value||'').replace(/^마스터$/,'') || '장선혜');  // 2026-12-28: 고객 문서에 계정 이름 '마스터'는 보이지 않게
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
    // 2026-12-26: 주름을 안 골랐으면 금액은 나비주름 기준으로 계산되므로 고객 문서에도 같은 기준을 표시
    var spec =[pleat || (tr.querySelector('.pleat-type') && mw ? '나비주름형' : ''),open,hem].filter(Boolean).join(' · ');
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
    prodHTML += '<colgroup><col style="width:12%"><col style="width:37%"><col style="width:16%"><col class="pv-hide-m" style="width:9%"><col class="pv-hide-m" style="width:12%"><col style="width:14%"></colgroup>';
    prodHTML += '<thead><tr><th style="text-align:left">공간</th><th style="text-align:left">제품명</th><th class="r c">사이즈(cm)</th><th class="r c pv-hide-m">'+qtyHeadLabel+'</th><th class="r pv-hide-m">단가</th><th class="r">금액</th></tr></thead><tbody>';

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
      // 2026-12-24(선혜님): 제품명 칸에는 제품명만. 주름·개폐·밑단은 제품명이 비어 있어도 회색 글씨로.
      var subSpec = specArr.filter(Boolean).join(' · ');
      var title = r.name || (subSpec ? '' : '커튼');
      var spaceCell = isFirst ? '<td class="space-cell" rowspan="'+groupSize+'"><span class="space-cell-text">'+(r.space||'')+'</span></td>' : '';
      var html = '<tr'+(isFirst?' class="pv-group-first"':'')+'>'
        +spaceCell
        +'<td class="name">'+(title?'<span class="pv-nm">'+title+'</span>':'')+(subSpec?'<div class="pv-cell-sub">'+subSpec+'</div>':'')
        // 2026-12-20(N-385 선혜님 '수량이 없는 견적서는 누락'): 침구 등 기타 품목은 폰에서 숨겨지는 '폭' 칸에 수량이 들어 있어 폰에는 수량이 안 보였음 → 폰 전용 한 줄로 수량 표시(PC·인쇄·PDF는 폭 칸에 '수량 N')
        +(r.type==='other'?'<div class="pv-cell-sub pv-qty-m">수량 '+escHtml(String(r.pnum||'1'))+'개</div>'+(r.price?'<div class="pv-cell-sub pv-unit-m">단가 '+r.price.toLocaleString()+'원</div>':''):
          (r.pnum||r.price?'<div class="pv-cell-sub pv-qty-m">'+[r.pnum?r.pnum+'폭':'', r.price?'단가 '+r.price.toLocaleString()+'원':''].filter(Boolean).join(' · ')+'</div>':''))+'</td>'
        +'<td class="sz'+(r.type==='other'?' sz-wrap':'')+'">'+(r.mw?r.mw+'×'+r.mh:(r.sizeText||'—'))+'</td>'
        +'<td class="r c pv-hide-m" style="color:#B0A99F;font-size:10.5px">'+(r.pnum?(r.type==='other'?escHtml(String(r.pnum))+'개':r.pnum):'—')+'</td>'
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
      // 2026-12-24(선혜님): 면적은 제품명 옆 회색 글씨, 블라인드는 수량이 없으므로 수량 칸은 비움.
      if (r.sqm) subParts.push('<span class="pv-nowrap">'+r.sqm+'</span>');
      var subSpec = subParts.join(' · ');
      var spaceCell = isFirst ? '<td class="space-cell" rowspan="'+groupSize+'"><span class="space-cell-text">'+(r.space||'')+'</span></td>' : '';
      var html = '<tr'+(isFirst?' class="pv-group-first"':'')+'>'
        +spaceCell
        +'<td class="name">'+(title?'<span class="pv-nm">'+title+'</span>':'')+(subSpec?'<div class="pv-cell-sub">'+subSpec+'</div>':'')+(r.price?'<div class="pv-cell-sub pv-qty-m">단가 '+r.price.toLocaleString()+'원</div>':'')+'</td>'
        +'<td class="sz">'+(r.bw?r.bw+'×'+r.bh:'—')+'</td>'
        +'<td class="r c pv-hide-m"></td>'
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

  

  
  // 2026-12-26(선혜님 "선금 50%·실측 후 잔금이 어필이 안 된다" → 견본 "이대로 적용"): 지금 할 일을 강조한 5칸 안내
  // 2026-12-28 선혜님: 단계는 이 견적서의 입금 기록(금액+날짜)을 따름. 기록을 못 읽은 경우(저장 전·링크 보기)에는 '완료'라고 쓰지 않음
  var _last = /** @type {any} */ (estLoadPay).last, _pay = _last && _last.id === window._estEditState.editingEstDbId ? _last : null;
  // 받은 돈(선금+잔금+추가 결제)이 있으면 계약금 완료, 총액 이상이면 완납. 옛 이관 견적은 잔금 칸·날짜 없이 적힌 경우가 있음
  var _got = _pay ? _pay.got : 0;
  var _depPaid = _got > 0;
  var _balPaid = _depPaid && (_pay.full === null ? (_grandNum > 0 && _got >= _grandNum) : _pay.full);
  var _rest = _pay && _pay.full === null && _depPaid && !_balPaid ? _grandNum - _got : 0;
  if (_rest > 0 && _rest.toLocaleString() + '원' !== sumBalance) { sumBalance = _rest.toLocaleString() + '원'; _balPctLabel = ''; }
  var _nowStep = !_pay ? (isFinal ? 2 : 0) : (!_depPaid ? 0 : (_balPaid ? 3 : (isFinal ? 2 : 1)));
  var _md = function(d){ var p = String(d || '').slice(0, 10).split('-'); return p.length === 3 ? Number(p[1]) + '/' + Number(p[2]) + ' 결제' : '결제 완료'; };
  var _steps = [['계약금'+_depPctLabel+' 결제', _depPaid ? _md(_pay.paidDate) : (_nowStep === 0 ? sumDeposit : '계약 시')], ['실측 방문', '치수·금액 확정'], ['잔금'+_balPctLabel+' 결제', _balPaid ? _md(_pay.fullDate) : (_nowStep === 2 ? sumBalance : '실측 후')], ['제작·시공 준비', _balPaid ? (_md(installDate) !== '결제 완료' ? installDate.slice(0,10).split('-').slice(1).map(Number).join('월 ')+'일 시공' : '시공일 확정 후 안내') : '잔금 확인 후 시작'], ['시공', '약속한 날 설치']];
  var _isDone = function(i){ return i === 0 ? _depPaid : (i === 1 ? (isFinal || _balPaid) : (i === 2 ? _balPaid : false)); };
  var _headline = _balPaid ? '결제가 모두 확인됐어요. 제작·시공을 준비하고 있어요'
    : _nowStep === 1 ? '계약금이 확인됐어요. 실측 일정에 맞춰 방문드려요'
    : (_nowStep === 2 ? ('잔금'+_balPctLabel+(_balPctLabel?'를':'을')+' 결제하셔야 제작·시공 준비가 시작돼요')
    : ('계약금'+_depPctLabel+(_depPctLabel?'를':'을')+(isFinal ? ' 결제해 주셔야 제작·시공 준비가 시작돼요' : ' 결제하시면 실측 일정을 잡아 드려요')));
  var processHTML = '<div class="pv-process pv-flow"><div class="pv-flow-head"><span>' + _headline + '</span></div><div class="pv-flow-steps">';
  _steps.forEach(function(s, i){
    var cls = i === _nowStep ? ' is-now' : (_isDone(i) ? ' is-done' : '');
    var cap = i === _nowStep ? (i === 3 ? '▶ 진행 중' : '▶ 지금 하실 일') : (_isDone(i) ? '✓ 완료' : (i+1) + '단계');
    processHTML += '<div class="pv-flow-step' + cls + '"><small>' + cap + '</small><strong>' + s[0] + '</strong><em>' + s[1] + '</em></div>';
  });
  processHTML += '</div></div>';

  var cMemo = document.getElementById('c-memo')?.value||'';
  var notesHTML = '';
  var noteItems = [];
  // 2026-08-15: 시공 서비스 세부내역은 이제 "시공 서비스" 표 자체에
  // 직접 4줄로 표시되므로(위 svcLines 참고), 참고사항에는 더 이상
  // 중복해서 넣지 않음.
  if(cMemo) noteItems.push(cMemo);
  
  noteItems.push('실측 후 취소 시 위약금 10만원이 부과되며(지역에 따라 추가될 수 있음), 발주 후에는 취소할 수 없습니다.'); // 2026-12-24 선혜님 취소 규정
  if(noteItems.length){
    notesHTML = '<div class="pv-notes">';
    notesHTML += '<div class="pv-notes-title">참고사항</div>';
    noteItems.forEach(function(n){
      notesHTML += '<div class="pv-notes-item">'+n+'</div>';
    });
    notesHTML += '</div>';
  }

  
  // 2026-12-24(선혜님 '문구 + 새 디자인'): 흰 바탕·가는 선 양식(pv-c2). 순서: 머리글 → 고객·실측·시공 → 합계·계좌 → 품목 → 시공 자재 → 진행 순서·참고사항 → 회사 정보.
  // 품목이 10줄을 넘으면 간격을 좁혀(pv-c2-dense) 1장에 더 많이 담음.
  var out = '<div class="pv-wrap pv-c2'+(allRows.length>10?' pv-c2-dense':'')+'" style="max-width:720px;margin:0 auto">';

  out += '<div class="pv-header">'
      +'<div><img class="pv-logo" src="'+DAH_LOGO_B64+'" style="height:36px" alt="드로잉엣홈"></div>'
      +'<div class="pv-header-right"><div class="pv-doc-title">'+docLabel+'</div></div>'
      +'</div>';

  out += '<div class="pv-who">'
      +'<div class="pv-recipient">'
      +'<div class="pv-recipient-name">'+cName+' 님</div>'
      +(cPhone?'<div class="pv-recipient-info">'+cPhone+'</div>':'')
      +(cAddr?'<div class="pv-recipient-info">'+cAddr+'</div>':'')
      +((measureDate||installDate)?'<div class="pv-recipient-info pv-recipient-meta pv-recipient-dates">'
        +(measureDate?'<span>실측 <strong>'+escHtml(fmtDate2(measureDate))+'</strong></span>':'')
        +(installDate?'<span>시공 <strong>'+escHtml(fmtDate2(installDate))+'</strong></span>':'')
        +'</div>':'')
      +'</div>'
      +'<div class="pv-meta">'
      +'<span>No. <strong>'+(cNo||'—')+'</strong></span>'
      +'<span>발행일 <strong>'+formatKoreanDate()+'</strong></span>'
      +'<span>유효기간 <strong>발행일로부터 7일</strong></span>'
      +'<span class="pv-recipient-meta pv-recipient-staff">담당자 <strong>'+(cStaff||'장선혜')+'</strong></span>'
      +'</div>'
      +'</div>';

  var _hasDiscRow = !!(sumDisc && sumDisc !== '-0원' && sumDisc !== '');
  var _hasSum = !!(svcRows.length || _hasDiscRow);
  out += '<div class="pv-c2-sum'+(_hasSum?'':' pv-c2-nosum')+'">';
  // 시공 자재도 할인도 없으면 '제품 소계'와 '최종 견적'이 같아 소계 표를 생략(N-433)
  if(_hasSum){
    out += '<table class="pv-sum-table">';
    out += '<tr><td class="sum-lbl">제품 소계</td><td class="sum-val">'+sumCurtain+'</td></tr>';
    if(svcRows.length) out += '<tr><td class="sum-lbl">시공 자재</td><td class="sum-val">'+sumSvc+'</td></tr>';
    if(_hasDiscRow) out += dahCustomerDiscountRowsHtml(sumDisc);
    out += '</table>';
  }
  out += '<div class="pv-c2-right">'
      +'<div class="pv-total-block"><span class="pv-total-label">'+(isFinal?'최종 견적':'예상 견적')+'</span><span class="pv-total-value">'+sumTotal+'</span></div>'
      +'<div class="pv-payment-split">'
      +'<div class="pv-payment-item"><div class="pv-payment-label">계약금'+_depPctLabel+' <span class="pv-payment-sub">· 계약 시 납부</span></div><div class="pv-payment-amount">'+sumDeposit+'</div></div>'
      +'<div class="pv-payment-item"><div class="pv-payment-label">잔금'+_balPctLabel+' <span class="pv-payment-sub">· 실측 후 납부</span></div><div class="pv-payment-amount">'+sumBalance+'</div></div>'
      +'</div></div></div>';

  var _acctSettings = {};
  try { _acctSettings = JSON.parse(localStorage.getItem('dah_settings') || '{}'); } catch(e){}
  var _bankName = _acctSettings.bank || '국민은행';
  var _acctNum = _acctSettings.account || '015401-04-258798';
  var _holderName = _acctSettings.holder || '장선혜';
  out += '<div class="pv-bank"><strong>결제 계좌</strong>&nbsp;&nbsp;' + _bankName + ' ' + _acctNum + '&nbsp; <span class="pv-nowrap">예금주: ' + _holderName + '(드로잉엣홈)</span></div>';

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

  
  // 2026-08-22(선혜님 발견): A4 표준 옵션에서 내용이 2페이지로 넘어갈 때,
  // 참고사항+PROCESS까지는 1페이지 끝에 억지로 다 들어가고 결제계좌 한 줄만
  // 뚝 떨어져서 2페이지 맨 위에 혼자 남고 나머지는 텅 비는 문제가 있었음
  // (참고사항/PROCESS/결제계좌가 서로 묶여있지 않고 따로 흘러서 생김).
  // 세 블록을 한 덩어리(.pv-tail-group)로 묶어서, 남은 공간에 다 못 들어가면
  // 이 덩어리 전체가 통째로 다음 페이지로 넘어가도록 함 — 마지막 줄만 혼자
  // 떨어지는 대신, 참고사항부터 결제계좌까지 다음 페이지에 다 같이 나옴.
  out += '<div class="pv-tail-group">';

  out += processHTML;  // 2026-12-28 선혜님: 상단·품목·시공 자재는 그대로, 그 아래 5칸 안내 → 취소 규정 → 회사 정보
  out += notesHTML;

  // 계좌정보는 설정탭에 저장된 값을 사용 — 예전엔 여기 문구가 코드에 고정되어 있어서
  // 설정탭에서 계좌번호/은행명을 바꿔도 견적서에는 전혀 반영이 안 되고 있었음

  // 회사 정보는 문서 맨 아래 한 줄(pv-supplier-line)
  out += '<div class="pv-supplier-line"><strong>드로잉엣홈</strong> · 사업자 120-11-39858 · 대표 장선혜 · 대표번호 02-2226-7409 · info@drawingathome.co.kr · 서울 서초구 사평대로 53길 64 1층</div>';

  out += '</div>'; // .pv-tail-group 닫기

  out += '</div>';
  return out;
}
// 이 견적서의 입금 기록을 서버에서 읽어 둠(5칸 안내용). 하나라도 못 읽으면 null = '모름'
function estLoadPay(id, done) {
  var get = function (path, cb) {
    var x = new XMLHttpRequest(), fin = function (rows) { cb(rows); };
    try {
      x.open('GET', SUPABASE_URL + '/rest/v1/' + path, true);
      x.setRequestHeader('apikey', SUPABASE_KEY);
      x.setRequestHeader('Authorization', 'Bearer ' + (typeof getAuthToken === 'function' ? getAuthToken() : SUPABASE_KEY));
      x.timeout = 4000;
      x.onload = function () { var rows = null; try { rows = JSON.parse(x.responseText); } catch (e) {} fin(x.status === 200 && Array.isArray(rows) ? rows : null); };
      x.onerror = x.ontimeout = function () { fin(null); };
      x.send();
    } catch (e) { fin(null); }
  };
  var fin = function (pay) { /** @type {any} */ (estLoadPay).last = pay; done(); };
  var key = encodeURIComponent(id);
  get('estimates?id=eq.' + key + '&select=deposit_amount,deposit_date,balance_amount,balance_date', function (rows) {
    var row = rows && rows[0];
    if (!row) return fin(null);
    get('estimate_extra_payments?estimate_id=eq.' + key + '&select=amount,paid_date', function (extra) {
      if (!extra) return fin(null);
      var got = (Number(row.deposit_amount) || 0) + (Number(row.balance_amount) || 0);
      var dates = [row.deposit_date, row.balance_date];
      extra.forEach(function (e) { got += Number(e.amount) || 0; dates.push(e.paid_date); });
      var list = dates.filter(Boolean).sort();
      fin({ id: id, got: got, full: null, paidDate: row.deposit_date || list[0] || '', fullDate: list[list.length - 1] || '' });
    });
  });
}
// 미리보기는 바로 열고, 입금 기록을 읽어 오면 5칸 안내만 새로 그림
function estRefreshPayFlow() {
  var id = window._estEditState.editingEstDbId;
  if (!id || typeof SUPABASE_URL === 'undefined') return;
  estLoadPay(id, function () {
    var cur = document.querySelector('#pv-overlay .pv-process');
    if (!cur || window._estEditState.editingEstDbId !== id) return;
    var tmp = document.createElement('div'); tmp.innerHTML = buildCustomerHTML();
    var next = tmp.querySelector('.pv-process');
    if (next) cur.replaceWith(next);
  });
}
// 2026-12-29: 고객명이나 금액이 비어 있으면 '고객용 출력'을 열기 전에 한 번 묻는다(버튼으로 누를 때만).
document.addEventListener('click', function (e) {
  var t = /** @type {HTMLElement} */ (e.target);
  var btn = t && t.closest ? t.closest('.btn-print, #sticky-print-btn') : null;
  if (!btn) return;
  var nameEl = document.getElementById('c-name'), totalEl = document.getElementById('sum-total');
  var missing = [];
  if (nameEl && !nameEl.value.trim()) missing.push('고객명');
  if (totalEl && !Number(totalEl.textContent.replace(/[^0-9]/g, ''))) missing.push('금액');
  if (missing.length && !confirm(missing.join('·') + '이 비어 있어요. 그래도 고객용 견적서를 열까요?')) {
    e.preventDefault(); e.stopImmediatePropagation();
  }
}, true);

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
  navLabel.style.cssText = 'color:rgba(255,255,255,0.6);font-size:11px;font-weight:500;letter-spacing:0.3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0;flex:1 1 auto;margin-right:8px';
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
  printBtn.style.cssText = 'min-height:44px;padding:7px 14px;background:#282828;color:#fff;border:none;border-radius:8px;cursor:pointer;font-size:11px;font-weight:500;font-family:inherit;white-space:nowrap;flex-shrink:0';
  var shareBtn = document.createElement('button');
  dahSetToastContent(shareBtn, '💬 카톡 공유');
  shareBtn.onclick = shareEstimatePDF;
  shareBtn.style.cssText = 'min-height:44px;padding:7px 14px;background:#C1F525;color:#2E2A26;border:none;border-radius:8px;cursor:pointer;font-size:11px;font-weight:500;font-family:inherit;white-space:nowrap;flex-shrink:0';
  var termsLabel = document.createElement('label');
  termsLabel.style.cssText = 'display:flex;align-items:center;gap:4px;color:#fff;font-size:11px;white-space:nowrap;flex-shrink:0;cursor:pointer;min-height:32px';
  var termsChk = document.createElement('input');
  termsChk.type = 'checkbox'; termsChk.id = 'pv-terms-chk'; termsChk.checked = true;
  termsChk.style.cssText = 'width:16px;height:16px;margin:0';
  termsChk.onchange = function(){
    var t = document.querySelector('#pv-overlay .pv-terms');
    if (t) t.classList.toggle('pv-terms-off', !termsChk.checked);
  };
  termsLabel.appendChild(termsChk);
  termsLabel.appendChild(document.createTextNode(window.innerWidth <= 600 ? '약관' : '약관 함께 인쇄'));
  navBtns.appendChild(termsLabel);
  navBtns.appendChild(closeBtn);
  navBtns.appendChild(shareBtn);
  navBtns.appendChild(printBtn);
  // 2026-10-29(N-49): 폰(600px 이하)에선 버튼 좌우 여백·막대 여백을 줄여 제목이 "가…"로 잘리지 않게 함
  if (window.innerWidth <= 600) {
    nav.style.padding = '0 10px';
    navBtns.style.gap = '6px';
    [closeBtn, shareBtn, printBtn].forEach(function(b){ b.style.padding = '7px 9px'; });
    // 2026-12-26: 390px에서 'PDF 저장' 단추가 화면 밖으로 잘리던 것 - 제목을 숨기고 글자를 줄임
    navLabel.style.display = 'none';
    navBtns.style.marginLeft = 'auto';
    printBtn.textContent = 'PDF 저장';
  }
  nav.appendChild(navLabel);
  nav.appendChild(navBtns);

  
  var content = document.createElement('div');
  content.style.cssText = 'flex:1;padding:32px 20px 60px;display:flex;justify-content:center';
  var inner = document.createElement('div');
  inner.style.cssText = 'width:100%;max-width:640px';
  // 2026-12-24 선혜님 요청: 2페이지에 계약약관, A4 여백은 약관과 견적서가 같게(13.8×20.3mm). 구글드라이브 사본(html)에는 넣지 않음.
  inner.innerHTML = html + buildContractTermsHTML()
    + '<style>@media print{@page{size:A4;margin:13.8mm 20.3mm}}</style>';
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
  estRefreshPayFlow();
}


// ── 2026-12-24 계약약관(견적서 2페이지). 문구를 바꾸려면 이 함수만 고친다. html2canvas가 다단(column-count)을 못 그려 두 칸을 직접 나눔 ──
function buildContractTermsHTML() {
  var h = '<div class="pv-header"><div><img class="pv-logo" src="__LOGO__" style="height:36px" alt="드로잉엣홈"></div><div class="pv-doc-title">계약약관</div></div><div class="pv-t-intro"><p>드로잉엣홈(이하 "갑"이라 칭함)과 구매 고객(이하 "을"이라 칭함)은 전면에 표시된 제품을 매매함에 있어 다음과 같이 계약을 체결합니다.</p></div><div class="pv-t-cols"><div class="pv-t-col"><h3>제1조 본 약관의 지위</h3><p>본 약관은 전면의 계약(이하 "전면 계약")의 일부를 구성하고, 전면계약에서 별도로 정하지 아니한 사항은 본 약관에 따르며, 전면 계약과 본 약관을 총칭하여 "판매계약"이라고 합니다.</p><h3>제2조 제품의 납품 등</h3><p class="pv-tn">1. "갑"은 제품을 전면계약서상 납품일까지 지정된 납품장소로 납품합니다. 단, 천재지변, 수입통관의 지연 등 특별한 사유가 있는 경우, "갑"은 "을"에게 지체 없이 이를 통지함으로써 해당 사유의 종료 이후 합리적인 시점까지 납품일을 연장할 수 있습니다.</p><div><p class="pv-td">- 맞춤제작 제품 : 실측 확정 후 영업일 기준 7~10일 이내 제작 완료하며, 설치일은 고객과 협의하여 결정합니다. 단, 수입 원단 또는 원자재 입고 지연 등 불가피한 사유 발생 시 "갑"은 "을"에게 지체 없이 통지하고, 협의하여 일정을 조정할 수 있습니다.</p></div><p class="pv-tn">2. "을"의 사정으로 인하여 납품일 또는 납품장소를 변경하고자 할 경우, "을"은 납품일의 3일 전까지 "갑"에게 변경내용을 통지하여야 합니다. 통지의 지연으로 인한 이행을 위하여 "갑"에게 추가 비용이 발생하는 경우, "을"은 "갑"에게 그 추가 비용을 지급하여야 합니다.</p><p class="pv-tn">3. "갑"의 납품에도 불구하고, "을"이 판매계약상 기타 채무를 모두 이행할 때까지 제품의 소유권은 "갑"에게 유보됩니다. 설치 완료 후 "갑"의 귀책사유 없이 발생한 제품의 멸실, 훼손, 도난 기타 손실에 대한 위험 및 손해는 "을"이 부담합니다.</p><h3>제3조 맞춤제작 제품·취소</h3><p class="pv-tn">1. 계약 체결 후 취소할 수 있습니다. 단, <b class="pv-key">실측 비용이 발생하므로 실측 후 취소 시에는 반드시 위약금 10만원이 부과됩니다. (지역에 따라 추가될 수 있으며, 추가 금액은 계약 시 안내합니다)</b> 실측 전 취소 시 계약금 전액을, 실측 후 발주 전 취소 시 위약금을 제외한 금액을 환불합니다.</p><p class="pv-tn">2. "을"은 제작을 위해 동의한 후, <b class="pv-key">발주가 들어간 제품에 대해서는 제품을 취소할 수 없습니다.</b> 단, 제조상 하자 등 관련 법령 및 제5조 2항에 해당하는 경우는 제외합니다.</p><p class="pv-tn">3. "갑"은 "을"의 대금 지급이 지연될 경우 맞춤 상품 제작을 취소, 납품을 거부할 수 있습니다.</p><p class="pv-tn">4. <b class="pv-key">"갑"이 실측한 치수의 오류는 "갑"이 부담합니다.</b> "을"이 직접 제공한 치수의 오류로 인한 문제는 "갑"이 책임지지 않습니다.</p><h3>제4조 A/S</h3><p class="pv-tn">1. 제품 설치 후 1년 이내 제조상 하자 발생 시 "갑"이 부담하여 처리합니다. 단, 아래의 경우는 제조상 하자로 보지 않으며 유상 처리됩니다.</p><div><p class="pv-td">- 고객의 부주의 또는 취급 부주의로 인한 손상 (오염, 찢김, 변형 등)</p><p class="pv-td">- 블라인드 줄 꼬임, 줄 끊김 등 사용 과정에서 발생한 문제</p><p class="pv-td">- 허니콤 블라인드 내부 코드 꼬임 및 작동 불량 (사용 방법 미준수 포함)</p><p class="pv-td">- 설치 환경(벽면 상태, 습기, 직사광선 등)으로 인한 변형·변색</p><p class="pv-td">- 임의 수선·수리 후 발생한 문제</p></div><p class="pv-tn">2. 제조상 하자에 따른 무상 A/S는 출장비를 청구하지 않습니다.</p><p class="pv-tn">3. 유상 A/S 비용은 출장비 + 부품비 + 작업비로 구성되며, 사전 안내 후 진행합니다.</p><p class="pv-tn">4. 특가·할인 제품의 경우 A/S 조건이 상이할 수 있으며, 계약 시 별도 안내합니다.</p><h3>제5조 반품 및 환불</h3><p class="pv-tn">1. 맞춤제작 상품의 특성상 고객 변심에 의한 교환, 반품, 환불은 불가합니다. 단, 발주 전 취소는 제3조에 따릅니다.</p><p class="pv-tn">2. 단, 아래의 경우에 한하여 수선, 재제작 또는 환불이 가능합니다.</p><div><p class="pv-td">- 제품에 제조상 결함 또는 하자가 발생한 경우</p><p class="pv-td">- 주문서에 기재된 사양(규격, 원단, 색상)과 다르게 제작된 경우</p></div></div><div class="pv-t-col"><div><p class="pv-td">- 확인한 샘플과 현저히 다른 색상·질감으로 제작된 경우</p><p class="pv-td">- 배송 또는 설치 중 파손된 경우</p></div><p class="pv-tn">3. 제품 하자는 설치 완료 시점에 기사와 함께 즉시 확인하는 것을 원칙으로 합니다. 설치 기사 퇴실 후에는 육안으로 확인 가능한 하자에 대한 이의제기가 어렵습니다. <br>단, 설치 후 발견된 제조상 숨은 하자는 설치 완료일로부터 7일 이내 사진 증빙과 함께 접수 시 수선, 재제작 또는 환불로 처리합니다. 7일 이후에 발견된 하자는 제4조에 따라 수선으로 처리하며, 수선이 불가능한 경우 관련 법령 및 소비자분쟁해결기준에 따라 재제작 또는 환불합니다. <br>처리는 수선을 우선으로 하며, 수선이 어려운 경우 재제작, 수선과 재제작이 모두 불가능한 경우 환불합니다. 다만 주문 사양과 다르게 제작된 경우는 재제작 또는 환불합니다. 단, 관련 법령이 더 긴 기간을 정한 경우에는 그 기간에 따릅니다.</p><p class="pv-tn">4. 아래의 경우는 수선, 재제작, 환불이 불가합니다. 단, 제조상 하자 및 주문 사양과 다르게 제작된 경우는 제외합니다.</p><div><p class="pv-td">- 고객이 제공한 치수 오류로 인한 불일치</p><p class="pv-td">- 샘플 확인 후 주문 확정하였으나 개인 취향 또는 변심으로 인한 경우</p><p class="pv-td">- 설치 완료 후 발생한 단순 변심</p><p class="pv-td">- 제품 사용 이후</p></div><p class="pv-tn">5. 본 계약은 맞춤제작 상품에 한하며, 소비자분쟁해결기준 및 관련 법령에 따릅니다.</p><h3>제6조 기타</h3><p class="pv-tn">1. 본 계약서의 내용 중 변경 또는 수정은 "갑"과 "을"의 쌍방 합의 후에, 문서로 남기는 경우에만 효력이 있습니다.</p><p class="pv-tn">2. 본 계약서에서 규정하지 않는 사항은 관련 법규 및 일반 상거래에 의거합니다.</p><p class="pv-tn">3. 본 계약과 관련된 분쟁이 있는 경우, 상호 협의하여 원만히 해결하도록 적극 협력하고, 해결책을 찾지 못할 경우 민사소송법에 의한 관할에 따릅니다.</p><h2>개인정보 수집·이용 동의</h2><h3>개인정보 수집 항목</h3><p>필수 정보 : 고객명(인수자 포함), 연락처, 주소(배송지)</p><p>선택 정보 : 이메일, 사업자인 경우 사업자 등록증</p><h3>개인정보 수집 목적</h3><p>제품 구매 계약에 따른 계약 체결 및 배송, 구매고객 개인 식별 및 본인 확인, 고객 상담, 고객 불만 접수 및 처리, 분쟁조정을 위한 기록 보존, 공지사항 전달, 요금 추심</p><h3>보유 기간 (필수 정보)</h3><p>원칙적으로 목적 달성 후 즉시 파기합니다. 단, 관계법령에 따라 아래 기간 보관합니다.</p><p class="pv-td">- 계약·청약철회 기록: 5년</p><p class="pv-td">- 대금결제·공급 기록: 5년</p><p class="pv-td">- 소비자 불만·분쟁 기록: 3년 (전자상거래법)</p><h3>보유 기간 (선택 정보)</h3><p>고객 성향 등 마케팅 분석, 정기 간행물 발송, 신상품·서비스 안내, 이벤트 광고 전달, 고객 설문 조사 목적으로 활용되며, 2년 보관 후 파기됩니다.</p><h3>거부 권리 및 제한사항</h3><p>귀하는 개인정보 제공 동의를 거부할 권리가 있으며, 거부에 따른 불이익은 없습니다. 다만, 필수 정보에 동의하지 않는 경우 제품 구매 계약 체결이 어려우며, 선택 정보 미동의 시 추가 고객 서비스 제공이 제한될 수 있습니다.</p></div></div><div class="pv-t-confirm"><div><p><b>주문제작 확인 [필수]</b></p><p>주문제작 상품으로, 발주 후에는 단순 변심에 의한 취소·환불이 불가함을 안내받고 동의합니다.</p></div><div class="pv-t-sign">□ 동의 &nbsp; 동의 서명: <i></i></div></div><div class="pv-t-agree"><b>개인정보 동의 여부</b><span>필수 정보 &nbsp; □ 동의 &nbsp;&nbsp; □ 비동의 &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; 선택 정보 &nbsp; □ 동의 &nbsp;&nbsp; □ 비동의</span></div><div class="pv-t-end">본 계약은 고객이 약관을 확인하고 계약금을 납부한 때에 성립합니다.<br>구매 제품에 대한 약관 및 개인정보 활용에 대하여 충분한 설명을 제공받았으며 이에 동의합니다.</div><div class="pv-supplier-line"><strong>드로잉엣홈</strong> · 사업자 120-11-39858 · 대표 장선혜 · 대표번호 02-2226-7409 · info@drawingathome.co.kr · 서울 서초구 사평대로 53길 64 1층</div>';
  return '<div class="pv-terms">' + h.replace('__LOGO__', DAH_LOGO_B64) + '</div>';
}
