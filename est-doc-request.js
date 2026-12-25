/* ══════════════════════════════════════════════════
   DAH 견적서 앱 — 실측/시공 의뢰서 문서 생성
   (buildRequestHTML, printRequest, openInstallerInfoModal,
    _showRequestPreview)
   2026-09-16: est-documents.js에서 분리됨(위 est-doc-customer.js
   상단 설명 참고).
   ══════════════════════════════════════════════════ */

// ══════════════════════════════════════════════════
// 2026-11-28(N-231, 선혜님 '실측요청서는 저장이 안 되네, 메모 자체가 다 날아갔는데'):
// 의뢰서 미리보기에서 직접 고친 내용(공간/제품 줄)과 담당자 팝업의 '비고'는 인쇄·PDF에만 나가고 어디에도 저장되지 않아,
// 다시 열면 견적서 값으로 새로 만들어져 사라졌음. 글자만(금액·단가 없음) customers.order_status.orderSnap.request.<종류>에 저장하고 다시 열 때 복원.
// base = 견적 내용에서 자동으로 만든 원래 줄들의 지문 — 견적이 바뀌었으면 옛 고친 내용을 자동 적용하지 않고 '불러오기' 안내만 보임.
// ══════════════════════════════════════════════════
function dahReqHash(str) { var h = 5381; str = String(str || ''); for (var i = 0; i < str.length; i++) { h = ((h << 5) + h + str.charCodeAt(i)) | 0; } return String(h); }
// 저장본을 화면에 넣기 전 안전하게 정리(스크립트·이벤트 속성 제거)
function dahReqSanitizeHtml(html) {
  var t = document.createElement('template'); t.innerHTML = String(html || '');
  Array.prototype.slice.call(t.content.querySelectorAll('script,style,iframe,object,embed,link,meta')).forEach(function (n) { n.remove(); });
  Array.prototype.slice.call(t.content.querySelectorAll('*')).forEach(function (n) {
    Array.prototype.slice.call(n.attributes).forEach(function (a) { if (/^on/i.test(a.name) || /javascript:/i.test(a.value)) n.removeAttribute(a.name); });
  });
  return t.innerHTML;
}
// 서버에 저장된 이 고객의 의뢰서 기록을 읽음(없거나 6초 안에 응답이 없으면 null — 의뢰서 열기를 막지 않음)
function dahRequestSavedLoad(kind, cb) {
  var done = false; function fin(v) { if (done) return; done = true; try { cb(v); } catch (e) { console.warn('의뢰서 저장본 처리 실패', e); } }
  var cid = window._estEditState && window._estEditState.estSaveCustomerId;
  if (!cid || typeof SUPABASE_URL === 'undefined') { fin(null); return; }
  try {
    var x = new XMLHttpRequest();
    x.open('GET', SUPABASE_URL + '/rest/v1/customers?id=eq.' + encodeURIComponent(cid) + '&select=order_status', true);
    x.timeout = 6000;
    x.setRequestHeader('apikey', SUPABASE_KEY);
    x.setRequestHeader('Authorization', 'Bearer ' + (typeof getAuthToken === 'function' ? getAuthToken() : SUPABASE_KEY));
    x.onload = function () {
      try {
        var rows = JSON.parse(x.responseText || '[]'); var os = rows && rows[0] && rows[0].order_status;
        var rec = os && os.orderSnap && os.orderSnap.request && os.orderSnap.request[kind];
        fin(rec && typeof rec === 'object' ? rec : null);
      } catch (e) { fin(null); }
    };
    x.onerror = function () { fin(null); }; x.ontimeout = function () { fin(null); };
    x.send();
  } catch (e) { fin(null); }
  setTimeout(function () { fin(null); }, 6500);
}
// 지금 미리보기 화면에서 저장할 값(비고·고친 줄·원래 줄 지문)을 모음. 고치지 않았으면 edited는 빈 글자(저장본을 비움).
function dahReqCollect(kind) {
  var ed = document.getElementById('pv-request-editable'); var noteEl = document.getElementById('pv-request-note-editable');
  var meta = (/** @type {any} */ (window)._dahReqBase && /** @type {any} */ (window)._dahReqBase[kind]) || {};
  var cur = ed ? ed.innerHTML : '';
  var changed = !!ed && !!meta.baseHtml && cur !== meta.baseHtml;
  var edited = changed ? cur : '';
  if (edited.length > 30000) edited = '';
  return { note: noteEl ? String(noteEl.innerText || '').trim() : (meta.note || ''), edited: edited, base: meta.baseHash || '', changed: changed && edited !== '', tooBig: changed && cur.length > 30000 };
}
// 닫을 때 저장(인쇄·PDF 버튼은 아래 reqPatch에 같은 값을 넣음). 바뀐 게 없으면 서버에 쓰지 않음.
function dahRequestSaveEdits(kind) {
  var c = dahReqCollect(kind); var meta = (/** @type {any} */ (window)._dahReqBase && /** @type {any} */ (window)._dahReqBase[kind]) || {};
  var saved = meta.saved || {};
  if (c.tooBig && typeof showToast === 'function') showToast('⚠️ 고친 내용이 너무 길어서 저장하지 못했어요');
  if (!c.changed && !(saved.edited) && (c.note || '') === (saved.note || '')) return;
  var installerNameEl = /** @type {HTMLInputElement|null} */ (document.getElementById('c-installer-name'));
  var dateEl = /** @type {HTMLInputElement|null} */ (document.getElementById(kind === 'install' ? 'c-install' : 'c-measure'));
  var patch = { request: {} };
  patch.request[kind] = { date: dateEl && dateEl.value ? String(dateEl.value) : '', installer: installerNameEl ? installerNameEl.value : '', note: c.note, edited: c.edited, base: c.base };
  if (typeof updateOrderStatus === 'function') updateOrderStatus({}, undefined, patch);
}

function buildRequestHTML(kind, extraNote) {
  // kind: 'measure' (실측 의뢰서) or 'install' (시공 의뢰서)
  var cName    = escHtml(document.getElementById('c-name')?.value||'');
  var cPhone   = escHtml(document.getElementById('c-phone')?.value||'');
  var cAddr    = escHtml(document.getElementById('c-addr')?.value||'');
  // 2026-09-15(선혜님 - "실측이나 시공요청서에 주소 뒷부분이 안나오는데?"):
  // 오늘 주소/상세주소를 두 칸으로 분리했는데(splitAddrDetail), 정작 이
  // 실측/시공 의뢰서는 예전부터 계속 c-addr(기본주소)만 읽고 있어서
  // 상세주소(동/호수)가 원래도 안 나가고 있었음 - 그동안은 "비고"란에
  // 직접 타이핑해서 수동으로 우회하고 계셨던 것으로 보임. 실측/시공
  // 담당자가 정확한 호수를 찾아가야 하는 문서라 빠지면 안 되는 정보라,
  // 상세주소가 있으면 주소 뒤에 자동으로 합쳐서 보여줌.
  var cAddrDetail = (document.getElementById('c-addr2')?.value||'').trim();
  if (cAddrDetail) cAddr = (cAddr ? cAddr+' ' : '') + escHtml(cAddrDetail);
  var cStaff   = escHtml(document.getElementById('c-staff')?.value||'장선혜');
  var instName = escHtml(document.getElementById('c-installer-name')?.value||'');
  var instPhone= escHtml(document.getElementById('c-installer-phone')?.value||'');
  var dateVal  = document.getElementById(kind==='measure' ? 'c-measure' : 'c-install')?.value || '';
  var label = kind==='measure' ? '실측' : '시공';

  // 2026-12-25 새 디자인(선혜님 확정 견본): 방문할 고객 이름·연락처·주소를 한 상자에 모으고, 날짜는 형광그린 표시. 인쇄해도 색이 남게 함.
  var out = '<div class="pv-wrap" style="max-width:720px;margin:0 auto;background:#fff;padding:32px 28px;color:#2E2A26;-webkit-print-color-adjust:exact;print-color-adjust:exact">';

  out += '<div style="display:flex;justify-content:space-between;align-items:flex-end;gap:12px;border-bottom:3px solid #2E2A26;padding-bottom:10px">'
      +'<img class="pv-logo" style="height:28px;display:block;object-fit:contain;max-width:55%" src="'+DAH_LOGO_B64+'" alt="드로잉엣홈">'
      +'<div style="font-size:24px;font-weight:800;letter-spacing:4px;white-space:nowrap">'+label+' 의뢰서</div>'
      +'</div>';

  out += '<div style="margin-top:16px;border:2px solid #2E2A26;border-radius:10px;padding:14px 16px">'
      +'<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">'
        +'<span style="font-size:13px;font-weight:700;color:#625D57">방문 고객</span>'
        +'<span style="background:#C1F525;border:2px solid #2E2A26;border-radius:6px;padding:4px 12px;font-size:17px;font-weight:800">'+label+'일 '+(dateVal||'미정')+'</span>'
      +'</div>'
      +'<div style="display:flex;gap:16px;align-items:baseline;flex-wrap:wrap;margin-top:8px"><strong style="font-size:24px">'+(cName||'—')+'</strong><span style="font-size:18px;font-weight:700">'+(cPhone||'—')+'</span></div>'
      +'<div style="font-size:17px;font-weight:700;margin-top:4px;line-height:1.5">'+(cAddr||'—')+'</div>'
      +'</div>';

  out += '<div style="display:flex;flex-wrap:wrap;gap:6px 28px;margin-top:12px;padding:9px 4px;border-top:1px solid #D9D6D3;border-bottom:1px solid #D9D6D3;font-size:13px">'
      +'<div><span style="color:#625D57;margin-right:8px">설치기사</span><strong>'+([instName, instPhone].filter(Boolean).join(' · ')||'—')+'</strong></div>'
      +'<div><span style="color:#625D57;margin-right:8px">담당자</span><strong>'+(cStaff||'—')+'</strong></div>'
      +'</div>';

  out += '<div style="margin-top:12px;font-size:12px;color:#625D57">*아래와 같이 '+label+'요청 합니다.</div>';
  var thStyle = 'padding:9px 8px;font-size:13px;background:#F4F3F1;border-top:2px solid #2E2A26;border-bottom:2px solid #2E2A26;';

  if(kind === 'measure') {
    // ── 실측 의뢰서: 공간별 번호 목록 ──
    // 2026-08-24(선혜님 지적 — "겉지/속지, 연창 관계가 안 보여서 시공팀이
    // 헷갈릴 수 있다"): 예전엔 커튼/블라인드 항목 개수만큼 "공간 : 커튼 1조"를
    // 그대로 반복 출력해서, 같은 공간에 겉지+속지 2줄이 있어도 서로 무관한
    // 별개 항목처럼 보였음. 같은 공간(커튼은 공간 단위, 블라인드는 공간+종류
    // 단위)으로 묶어서 개수만 표시하도록 변경 — "거실 : 커튼 2조",
    // "거실 : 롤스크린 2피스"처럼 한 줄로 정리됨.
    // 2026-08-28(선혜님 요청 — "블라인드 실측 다 누락되었어", "거실[메인] :
    // 겉커튼+속커튼 / 거실[알파룸] : 겉커튼+속커튼 / 거실[측면] : 블라인드
    // 2피스... 이런식으로 만들게 구조를 짜줄 수 있어?"): 예전엔 공간
    // 단위로만 묶어서 "거실 : 커튼 4조"처럼 뭉뚱그려져, 같은 거실 안에
    // [메인]/[알파룸]처럼 서로 다른 창문 위치가 있어도 구분이 안 되고
    // 겉커튼/속커튼 구성도 안 보여서 시공팀이 헷갈릴 수 있었음(제품명이
    // "[메인] 이븐 아이보리 겉커튼"처럼 대괄호 세부위치를 담고 있는 걸
    // 활용해서 재설계). 공간+세부위치로 묶고, 그 안의 겉커튼/속커튼
    // 구성을 함께 표시.
    function extractSubLoc(name) {
      var m = (name||'').match(/^\[([^\]]+)\]/);
      return m ? m[1] : '';
    }
    function curtainRole(name) {
      if (/속커튼/.test(name)) return '속커튼';
      if (/겉커튼/.test(name)) return '겉커튼';
      return '커튼';
    }
    // 2026-08-31(선혜님 지적 — "속커튼+블라인드 일 수도 있는데 이런 것들이
    // 구현되지 않아"): 커튼/블라인드를 각각 별개 딕셔너리(curtainGroups/
    // blindGroups)로 묶어서, 같은 공간+세부위치에 커튼(예: 속커튼만)과
    // 블라인드가 함께 있어도 "거실[정면] : 속커튼 1장"과 "거실[정면] :
    // 롤스크린" 두 줄로 따로 나오고 있었음 — 실제로는 같은 창문 하나에
    // 대한 시공 지시라 한 줄("거실[정면] : 속커튼+롤스크린")로 합쳐서
    // 보여줘야 시공팀이 헷갈리지 않음. 공간+세부위치 기준 하나의 통합
    // 그룹으로 재설계 - 커튼 구성요소(겉커튼/속커튼/커튼)와 블라인드
    // 종류를 같은 그룹 안의 "구성요소" 목록으로 합쳐서 담음.
    var groups = {}; var groupOrder = [];
    function getGroup(space, subLoc) {
      var key = (space||'—')+'|'+subLoc;
      if(!(key in groups)) { groups[key] = { space: space||'—', subLoc: subLoc, parts: {} }; groupOrder.push(key); }
      return groups[key];
    }
    var _mReal = {}, _mSvc = {};
    document.querySelectorAll('#curtain-body tr').forEach(function(tr){
      var space  = tr.querySelector('.space-inp')?.value || '';
      var fabric = tr.querySelector('.c-fabric')?.value || '';
      var name   = tr.querySelector('.c-display-name')?.value || '';
      if(!space && !fabric && !name) return;
      _mReal[space] = true;
      var g = getGroup(space, extractSubLoc(name));
      var role = curtainRole(name);
      g.parts[role] = (g.parts[role]||0) + 1;
    });
    document.querySelectorAll('#blind-body tr').forEach(function(tr){
      var space  = tr.querySelector('.space-inp')?.value || '';
      var kind2  = tr.querySelector('.blind-kind')?.value || '블라인드';
      var name   = tr.querySelector('.b-display-name')?.value || '';
      var fabric = tr.querySelector('.b-fabric')?.value || '';
      if(!space && !fabric && !name) return;
      _mReal[space] = true;
      var g = getGroup(space, extractSubLoc(name));
      g.parts[kind2] = (g.parts[kind2]||0) + 1;
    });
    // 2026-09-18(선혜님 - "그럼 청구는 되지만 실측이나 시공에서 안뜨잖아" -
    // "레일만 시공"(커튼 판매 없음) 시나리오로 발견): 레일·시공비·기타
    // 표(svc-body)에 위치 칸을 신설해서, 커튼/블라인드 없이 여기 직접
    // 추가한 항목도 실측/시공 의뢰서에 나오게 함. 단, data-rail-src 등
    // 자동생성 마커가 있는 행(이미 위 커튼/블라인드 루프에서 그 공간이
    // 그룹으로 잡혔을 것)은 중복 방지를 위해 제외 - 사용자가 직접
    // "+ 항목 추가"로 넣고 위치를 채운 행만 반영.
    document.querySelectorAll('#svc-body tr').forEach(function(tr){
      if (tr.hasAttribute('data-rail-src') || tr.hasAttribute('data-railcost-src') ||
          tr.hasAttribute('data-svc-type')) return;
      var space = tr.querySelector('.svc-space')?.value || '';
      var content = tr.querySelector('.svc-content')?.value || '';
      var kind = tr.querySelector('.svc-kind')?.value || '기타';
      if (!space || !content) return;
      _mSvc[space] = true;
      var g = getGroup(space, '');
      g.parts[kind] = (g.parts[kind]||0) + 1;
    });
    function groupLabel(space, subLoc) { return space + (subLoc ? '['+subLoc+']' : ''); }
    var CURTAIN_PARTS = {'겉커튼':1,'속커튼':1,'커튼':1}; // 단위가 "장"인 구성요소(나머지는 블라인드류 - "피스")
    var items = [];
    // 2026-10-21(선혜님 - "고객견적서·실측의뢰서·시공의뢰서 공간 순서가 같아야"): 시공의뢰서와 같은 층 순서 규칙(est-space-order.js: 1층→2층→…→지하)을 실측의뢰서에도 적용.
    // 같은 공간 안에서는 입력 순서 유지(세부위치 [메인]/[측면]도 입력 순서 그대로).
    try {
      var _mTail = {};
      Object.keys(_mSvc).forEach(function(n){ if (!_mReal[n] && /** @type {any} */ (globalThis).estIsNonSpaceName && /** @type {any} */ (globalThis).estIsNonSpaceName(n)) _mTail[n] = true; });
      var _mOrd = /** @type {any} */ (globalThis).estSpaceOrderMap ? /** @type {any} */ (globalThis).estSpaceOrderMap(groupOrder.map(function(k){ return groups[k].space; }), _mTail) : null;
      if (_mOrd) {
        var _mIdx = {}; groupOrder.forEach(function(k, i){ _mIdx[k] = i; });
        groupOrder.sort(function(a, b){ return ((_mOrd[groups[a].space] - _mOrd[groups[b].space]) || (_mIdx[a] - _mIdx[b])); });
      }
    } catch (eMOrd) { /* 정렬 실패해도 예전 순서로 정상 출력 */ }
    groupOrder.forEach(function(key){
      var g = groups[key];
      var label = groupLabel(g.space, g.subLoc);
      var partKeys = Object.keys(g.parts);
      var desc;
      if (g.parts['겉커튼'] && g.parts['속커튼'] && partKeys.length === 2) {
        desc = '겉커튼+속커튼';
      } else {
        desc = partKeys.map(function(k){
          var n = g.parts[k];
          if (n <= 1) return k;
          return k + ' ' + n + (CURTAIN_PARTS[k] ? '장' : '피스');
        }).join('+');
      }
      items.push(label+' : '+desc);
    });
    if(items.length === 0) {
      out += '<div style="padding:30px 0;text-align:center;color:#B0A99F;font-size:12px">입력된 공간/제품이 없습니다.</div>';
    } else {
      out += '<div class="print-hide" style="text-align:center;font-size:11px;color:#B0A99F;margin-top:8px">✏️ 아래 내용을 클릭하면 발송 전에 직접 고칠 수 있어요</div>';
      out += '<div id="pv-request-editable" contenteditable="true" style="outline:none;margin-top:8px">';
      out += '<table style="width:100%;border-collapse:collapse"><thead><tr>'
          +'<th style="'+thStyle+'text-align:left">내용</th>'
          +'<th style="'+thStyle+'width:22%">가로 (cm)</th>'
          +'<th style="'+thStyle+'width:22%">세로 (cm)</th>'
          +'</tr></thead><tbody>';
      items.forEach(function(txt, i){
        out += '<tr style="border-bottom:1px solid #D9D6D3"><td style="padding:12px 8px;font-size:15px;font-weight:700">'+(i+1)+'. '+escHtml(txt)+'</td>'
            +'<td style="border-left:1px solid #D9D6D3"></td><td style="border-left:1px solid #D9D6D3"></td></tr>';
      });
      out += '</tbody></table></div>';
    }
  } else {
    // ── 시공 의뢰서: 위치/실측사이즈/내용/기타 표 (2026-08-05: "제작사이즈"는 오해 소지가
    // 있어 "실측사이즈"로 정정 — 제작사이즈(보정값 반영)는 가공소 발주할 때만 필요하고,
    // 그건 collectVendorGroups()의 fabSize로 별도 처리됨) ──
    // 2026-09-01(선혜님 지시 - "실측 시공 요청서 해보자", 실제 시공요청서
    // 4개 예시로 비교해서 발견): 기존엔 "기타" 칸에 원단/레일 거래처만
    // 단독으로 나왔는데, 실제 문서는 항상 "캔가공소(제작)/거래처" 조합으로
    // 나옴 - production(제작) 카테고리 거래처를 1곳뿐이면 자동으로 앞에
    // 붙이는 패턴을 printRequest()의 기존 install업체 자동선택과 동일하게 적용.
    // 2026-09-09: 아래 계산은 이제 전역 헬퍼 getAutoProductionVendorName()로
    // 옮김 - collectVendorGroups()(발주서)에서도 재사용해야 해서(가공소가
    // 이제 체크박스 없이 모든 커튼에 자동 적용되므로).
    var productionVendorName = getAutoProductionVendorName();
    function withProduction(etc, isWorkshop) {
      // 2026-09-08(선혜님 지적 - "거래처도 여전히 안되네", 실제 시험커
      // 고객 데이터로 재현 확인): 이 함수가 각 항목이 실제로 "가공소"를
      // 썼는지(vendorIsWorkshop 체크 여부)는 전혀 확인 안 하고, 시스템
      // 전체에 production 카테고리 거래처가 1곳뿐이면 무조건 그 이름을
      // 붙이고 있었음 - 실제로 모든 항목이 vendorIsWorkshop:false(가공소
      // 체크 안 함, 원단 거래처도 비어있음)인데도 "캔가공소"가 무조건
      // 표시되던 명백한 오류. 실제로 가공소를 쓴 항목일 때만 붙도록 수정.
      if (!isWorkshop) return etc || '—';
      if (!etc || etc === '—') return productionVendorName || '—';
      return productionVendorName ? (productionVendorName + '/' + etc) : etc;
    }
    // 2026-09-01: 레일 길이(N자)는 커튼 행 자체엔 저장 안 되고, autoUpdateRail()이
    // svc-body에 별도로 만드는 "레일" 서비스행의 텍스트에만 있음(data-rail-src로
    // 그 레일이 어느 커튼 행에서 왔는지 연결돼있음) - 이걸 찾아서 "내용" 칸에 합침.
    function getRailLengthText(curtainTr) {
      var rowUid = curtainTr.dataset.rowUid;
      var svcBody = document.getElementById('svc-body');
      var railTr = null;
      if (rowUid) {
        railTr = svcBody && svcBody.querySelector('[data-rail-src="' + rowUid + '"]');
      }
      // 2026-09-01(선혜님 지시 - "좀 더 파봐"로 발견, 실제 재현 성공): 저장된
      // 견적서를 다시 열면(restoreLineItemsToForm), 레일 서비스행의 텍스트는
      // 정확히 복원되지만 data-rail-src 속성은 안 붙임(그 정보 자체가 저장된
      // lineItems에 없음) - 그래서 위 매칭이 항상 실패해서, "저장 후 다시 열어
      // 시공요청서 만들기"(오늘 만든 '다시보기' 기능이 정확히 이 경로를 탐 -
      // 실사용에서 가장 흔한 경로)에서 레일길이가 항상 빠지고 있었음. rowUid
      // 매칭이 안 되면, 레일 서비스행의 "위치" 칸이 정확히 그 공간 이름과
      // 같은지로 폴백 매칭 - 완벽하진 않지만(같은 공간에 레일이 여러개면
      // 첫번째와 매칭) 없는 것보다 훨씬 나음.
      // 2026-09-18(선혜님 - "그럼 청구는 되지만 실측이나 시공에서 안뜨잖아"로
      // svc-body에 "위치" 칸 신설하면서, 위치가 이제 "내용" 텍스트 안에 안
      // 합쳐지고 별도 .svc-space 칸에 정확히 들어감 - 텍스트 접두어 매칭
      // (indexOf(space+' ')===0) 대신 .svc-space 값을 직접 비교하도록 정정,
      // td 인덱스 참조도 클래스명 기반으로 바꿔서 컬럼 순서 변화에 안전하게 함.
      if (!railTr) {
        var space = curtainTr.querySelector('.space-inp')?.value || '';
        if (space && svcBody) {
          var svcRows = svcBody.querySelectorAll('tr');
          for (var i = 0; i < svcRows.length; i++) {
            var spaceVal = svcRows[i].querySelector('.svc-space')?.value || '';
            var txt0 = svcRows[i].querySelector('.svc-content')?.value || '';
            if (spaceVal === space && /자/.test(txt0)) { railTr = svcRows[i]; break; }
          }
        }
      }
      if (!railTr) return '';
      var txt = railTr.querySelector('.svc-content')?.value || '';
      var m = txt.match(/(\d+)자/);
      return m ? m[1] + '자 레일' : '';
    }
    var rows = [];
    document.querySelectorAll('#curtain-body tr').forEach(function(tr){
      var space  = tr.querySelector('.space-inp')?.value || '';
      var vendor = tr.querySelector('.c-vendor')?.value || '';
      var railVendor = tr.querySelector('.c-rail-vendor')?.value || '';
      // 2026-09-09(오늘 만든 4단계 - "커튼은 무조건 제작을 해애해"로
      // 가공소 체크박스를 없앴는데, 이 함수(실측/시공 문서용)는 그
      // 체크박스를 여전히 읽고 있어서 항상 false가 되던 회귀버그를
      // 코드정리 중 발견 - collectVendorGroups()(발주서용)와 동일하게
      // 자동배정 여부로 판단하도록 통일.
      var isWorkshop = !!getAutoProductionVendorName();
      var mw = tr.querySelector('.mw')?.value || '';
      var mh = tr.querySelector('.mh')?.value || '';
      var pleat = (tr.querySelector('.pleat-type')?.value || '').replace('형','');
      var open  = (tr.querySelector('.open-type')?.value || '').replace('형','');
      var railLen = getRailLengthText(tr);
      // 2026-09-04(선혜님 지적 - "무슨 제품인지 안나와"로 발견, 실제
      // 스크린샷으로 재현 성공): "내용" 칸이 주름형/개폐형/레일길이만
      // 있고, 정작 무슨 제품(원단/제품명)을 다는지가 전혀 없었음 - 시공
      // 기사님이 봤을 때 "나비주름/양개/18자레일"만으론 어떤 커튼을
      // 달아야 하는지 알 수 없음. 고객용 제품명(있으면)을 맨 앞에 추가,
      // 없으면 원단명으로 대체.
      var productName = (tr.querySelector('.c-display-name')?.value || tr.querySelector('.c-fabric')?.value || '').trim();
      if(!space && !mw && !vendor) return;
      rows.push({
        space: space||'—',
        size: (mw&&mh) ? (mw+'×'+mh) : '—',
        contentHtml: [productName ? escHtml(productName) : '', escHtml([pleat, open, railLen].filter(Boolean).join(' / '))].filter(Boolean).join('<br>')||'—',
        curtainPos: (space||'—') + '|' + ((productName.match(/^\[([^\]]+)\]/)||[])[1]||''),
        // 2026-08-13: 원단거래처(vendor)는 시공기사가 알 필요없는 내부정보라
        // 노출하지 않고, 대신 레일거래처(railVendor)를 노출 - 레일은 브랜드별로
        // (전동레일 등) 시공방식이 달라서 기사님이 반드시 알아야 함(선혜님 확인)
        etc: withProduction(railVendor, isWorkshop)
      });
    });
    document.querySelectorAll('#blind-body tr').forEach(function(tr){
      var space  = tr.querySelector('.space-inp')?.value || '';
      var vendor = tr.querySelector('.b-vendor')?.value || '';
      var bname  = tr.querySelector('.b-display-name')?.value || '';
      var bmw = tr.querySelector('.bmw')?.value || '';
      var bmh = tr.querySelector('.bmh')?.value || '';
      var handle = tr.querySelector('.handle-dir')?.value || '';
      var blindKind = tr.querySelector('.blind-kind')?.value || '';
      var cordLength = tr.querySelector('.b-cord-length')?.value || '';
      if(!space && !bmw && !vendor && !bname) return;
      rows.push({
        space: space||'—',
        size: (bmw&&bmh) ? (bmw+'×'+bmh) : '—',
        // 2026-09-09(선혜님 지적 - "블라인드는 끈길이도 적을 수 있게
        // 해줘야 하는데 그게 안되네"): 끈길이 정보를 내용 칸에 추가 -
        // 시공기사님이 실제 끈길이를 알아야 정확히 시공 가능.
        // 손잡이 방향은 시공 때 가장 틀리기 쉬워서 굵게 + 형광 밑줄
        contentHtml: [escHtml(blindKind), [handle ? '<strong style="border-bottom:3px solid #C1F525">' + escHtml((handle==='기타'||handle==='노코드')?handle:handle+'잡이') + '</strong>' : '', cordLength ? escHtml('끈길이 '+cordLength) : ''].filter(Boolean).join(' · ')].filter(Boolean).join('<br>')||'—',
        blindPos: (space||'—') + '|' + ((bname.match(/^\[([^\]]+)\]/)||[])[1]||''),
        // 2026-09-08(선혜님 지적 - "블라인드도 지금은 가공소로 들어가있어",
        // 직접 수정한 파일과 비교해 발견): 블라인드는 완제품을 그대로
        // 구매하는 거라 원단을 재단하는 "가공소" 공정 자체가 없는데,
        // withProduction()(제작 거래처가 1곳뿐이면 자동으로 이름을 앞에
        // 붙이는 커튼 전용 로직)을 그대로 재사용해서 블라인드에도 실수로
        // 가공소 이름이 붙고 있었음 - 블라인드는 순수 거래처명만 표시.
        etc: vendor || '—'
      });
    });
    // 2026-09-18(선혜님 - "그럼 청구는 되지만 실측이나 시공에서 안뜨잖아" -
    // "레일만 시공"(커튼 판매 없음) 시나리오로 발견): 커튼/블라인드
    // 표에 아무것도 없어도, 레일·시공비·기타 표(svc-body)에 위치를
    // 채워 직접 추가한 항목은 시공 의뢰서에도 별도 행으로 나오게 함
    // (자동생성 레일/실측비/시공비 행은 위 커튼 루프에서 이미 그
    // 공간이 반영됐을 것이므로 제외 - data-rail-src 등 마커로 구분).
    document.querySelectorAll('#svc-body tr').forEach(function(tr){
      if (tr.hasAttribute('data-rail-src') || tr.hasAttribute('data-railcost-src') ||
          tr.hasAttribute('data-svc-type')) return;
      var space = tr.querySelector('.svc-space')?.value || '';
      var content = tr.querySelector('.svc-content')?.value || '';
      var kind = tr.querySelector('.svc-kind')?.value || '기타';
      if (!space || !content) return;
      rows.push({ space: space, size: '—', contentHtml: escHtml(kind + ' — ' + content), etc: '—', svcOnly: true });
    });

    // 2026-09-08(선혜님 지시 - "고객견적서에 있는 공간 순서대로 정리해주면
    // 될꺼 같고"): 9/4에는 "공간별로 나오게 해줘"라는 요청으로 가나다순
    // 정렬을 추가했었는데, 이번엔 견적서에 입력한 순서 그대로가 낫다는
    // 요구로 바뀌어 정렬 로직을 제거했었음 - 근데 이러면 같은 공간에
    // 커튼과 블라인드가 둘 다 있을 때, 커튼 전체(모든 공간)가 먼저,
    // 블라인드 전체(모든 공간)가 나중에 오는 구조(rows는 커튼 배열 뒤에
    // 블라인드 배열을 이어붙인 것)라서, 같은 공간이 서로 뚝 떨어진 두
    // 그룹으로 쪼개져 나오는 새 문제가 생김("시륵 시공 정리할때 공간별로
    // 묶어달라고!!!"로 재발견). 가나다순은 아니면서도 같은 공간은 붙어
    // 있어야 하므로, "이 공간이 rows 안에서 처음 나온 위치" 기준으로
    // 안정정렬 - 공간 그룹의 순서는 입력 순서를 그대로 따르고, 그 안에서
    // 커튼/블라인드가 섞여도 같은 공간끼리는 항상 붙어서 나옴.
    var spaceFirstOrder = {};
    rows.forEach(function(r, i) { if (!(r.space in spaceFirstOrder)) spaceFirstOrder[r.space] = i; });
    // 2026-10-21: 층 순서 규칙(est-space-order.js)을 고객용 견적서·발주서와 똑같이 적용(1층→2층→…→지하). 같은 공간 안에서는 입력 순서 유지.
    // 위치 칸에 비용 항목 이름("전동모터 (블라인드)", "현장 아시바" 등)을 적은 직접 추가 줄은 공간이 아니므로 맨 마지막으로 보냄(진짜 공간 줄에 같은 이름이 있으면 공간으로 취급).
    var _reqTail = {}, _reqReal = {};
    rows.forEach(function(r){ if (!r.svcOnly) _reqReal[r.space] = true; });
    rows.forEach(function(r){ if (r.svcOnly && !_reqReal[r.space] && /** @type {any} */ (globalThis).estIsNonSpaceName && /** @type {any} */ (globalThis).estIsNonSpaceName(r.space)) _reqTail[r.space] = true; });
    var _reqOrd = /** @type {any} */ (globalThis).estSpaceOrderMap ? /** @type {any} */ (globalThis).estSpaceOrderMap(rows.map(function(r){ return r.space; }), _reqTail) : null;
    rows.forEach(function(r, i) { r.__i = i; });
    rows.sort(function(a, b) {
      var oa = _reqOrd ? _reqOrd[a.space] : spaceFirstOrder[a.space];
      var ob = _reqOrd ? _reqOrd[b.space] : spaceFirstOrder[b.space];
      return (oa - ob) || (a.__i - b.__i);
    });

    if(rows.length === 0) {
      out += '<div style="padding:30px 0;text-align:center;color:#B0A99F;font-size:12px">입력된 공간/제품이 없습니다.</div>';
    } else {
      out += '<div class="print-hide" style="text-align:center;font-size:11px;color:#B0A99F;margin-top:8px">✏️ 아래 표를 클릭하면 발송 전에 직접 고칠 수 있어요</div>';
      var posCount = function(key) { return rows.map(function(r){ return r[key]; }).filter(function(v, i, a){ return v && a.indexOf(v) === i; }).length; };
      var curtainN = posCount('curtainPos'), blindN = posCount('blindPos');
      var summary = [curtainN ? '커튼 ' + curtainN + '곳' : '', blindN ? '블라인드 ' + blindN + '곳' : ''].filter(Boolean).join(' · ');
      if (summary) out += '<div style="text-align:right;font-size:17px;font-weight:800;margin-top:4px">' + summary + '</div>';
      out += '<div id="pv-request-editable" contenteditable="true" style="outline:none;margin-top:8px">';
      out += '<table style="width:100%;border-collapse:collapse">'
          +'<thead><tr>'
          +'<th style="'+thStyle+'text-align:left">위치</th>'
          +'<th style="'+thStyle+'text-align:left">실측사이즈<br>가로×세로(cm)</th>'
          +'<th style="'+thStyle+'text-align:left">내용</th>'
          +'<th style="'+thStyle+'text-align:left">기타</th>'
          +'</tr></thead><tbody>';
      var lastSpace = null;
      var lastSize = null;
      rows.forEach(function(r){
        var spaceChanged = (r.space !== lastSpace);
        var spaceCell = spaceChanged ? escHtml(r.space) : '';
        lastSpace = r.space;
        // 2026-09-01(선혜님 지시 - "니머지는?"으로 이어서 진행, 실제 시공요청서
        // 예시 이미지4에서 발견): 같은 위치(예: 거실) 안에서 여러 항목이 같은
        // 사이즈를 공유하면(예: 겉커튼+속커튼이 같은 창), 사이즈도 위치처럼
        // 빈칸으로 병합해서 표시함 - 단, 위치가 바뀌면 사이즈도 반드시 다시
        // 표시(다른 방의 우연히 같은 사이즈와 잘못 병합되면 안 되므로 리셋).
        if (spaceChanged) lastSize = null;
        var sizeCell = (r.size === lastSize) ? '' : escHtml(r.size);
        lastSize = r.size;
        out += '<tr style="border-bottom:1px solid #D9D6D3;vertical-align:top">'
            +'<td style="padding:8px;font-size:15px;font-weight:800">'+spaceCell+'</td>'
            +'<td style="padding:8px;font-size:15px;font-weight:700;white-space:nowrap">'+sizeCell+'</td>'
            +'<td style="padding:8px;font-size:13px;font-weight:600;line-height:1.55">'+r.contentHtml+'</td>'
            +'<td style="padding:8px;font-size:12px;color:#625D57">'+escHtml(r.etc)+'</td>'
            +'</tr>';
      });
      out += '</tbody></table>';
      out += '</div>';
    }
  }

  // 코멘트 칸은 내용이 없어도 항상 둠(선혜님 요청) — 미리보기에서 눌러 바로 적거나, 인쇄 후 손으로 적음
  out += '<div style="margin-top:18px;border:1px solid #2E2A26;border-radius:8px">'
      +'<div style="padding:8px 12px;border-bottom:1px solid #D9D6D3;font-size:13px;font-weight:800"><span style="display:inline-block;width:6px;height:14px;background:#C1F525;margin-right:8px;vertical-align:-2px"></span>코멘트</div>'
      +'<div id="pv-request-note-editable" contenteditable="true" style="min-height:80px;padding:10px 12px;font-size:15px;color:#C0392B;font-weight:700;line-height:1.6;white-space:pre-wrap;outline:none">'+escHtml(extraNote||'')+'</div>'
      +'</div>';

  out += '</div>';
  return out;
}


function printRequest(kind, skipPrompts) {
  // 2026-12-07 N-256(구미진님: 견적서를 저장하지 않은 채 실측요청서까지 만들고 닫아서, 고객 주소만 남고 견적서는 없었음): 실측·시공요청서를 만들기 전에 견적서가 저장돼 있는지 확인.
  // 저장이 필요한 상태면 먼저 저장하고(서버가 받았을 때만) 이어서 만든다. 못 올리면 '그래도 계속할까요?'로 물어봄(인쇄·PDF와 같은 흐름).
  if (!skipPrompts && !(/** @type {any} */ (window))._dahDocSaveGate && typeof estimateNeedsSave === 'function' && typeof ensureEstimateSavedThen === 'function' && estimateNeedsSave()) {
    ensureEstimateSavedThen(function () { (/** @type {any} */ (window))._dahDocSaveGate = true; try { printRequest(kind, skipPrompts); } finally { (/** @type {any} */ (window))._dahDocSaveGate = false; } });
    return;
  }
  calcTotal();
  var label = kind==='measure' ? '실측' : '시공';

  // 2026-09-04(선혜님 지시 - "주소/실측일자/시공일자도 기입 안하면 경고가
  // 떠야할것 같은데?"로 확장): 지역 미입력 경고를 만들고 나서, "정작 더
  // 중요한 주소/날짜는 저장(saveEstimate) 시점에만 확인하고, 정작 시공
  // 기사가 실제로 쓰는 이 문서(시공/실측요청서) 생성 시점엔 확인이 없었다"
  // 는 정확한 지적으로 추가. 시공요청서는 시공일을, 실측요청서는 실측일을
  // 확인 대상으로 삼음(문서 성격에 맞는 날짜만 - 시공요청서에 실측일이
  // 없다고 경고하는 건 무의미하므로). 여러 항목이 한꺼번에 비어있으면
  // 개별 확인창이 연달아 뜨지 않도록 모아서 한 번에 보여줌. 날짜미정
  // 체크박스가 되어있으면 그 항목은 빠뜨림으로 안 잡음(진짜 미정이니까).
  // 다시보기(autoDoc, skipPrompts=true)일 땐 이미 저장된 값 그대로
  // 자동으로 보여주는 흐름이라 전부 건너뜀(경고가 뜨면 자동화가 멈춤).
  if (!skipPrompts) {
    var missingForDoc = [];
    if (!(document.getElementById('c-region')?.value || '')) missingForDoc.push('지역(레일 길이 등 일부 정보가 자동으로 안 채워질 수 있어요)');
    if (!(document.getElementById('c-addr')?.value || '').trim()) missingForDoc.push('주소');
    if (kind === 'measure' && !document.getElementById('c-measure-tbd')?.checked && !(document.getElementById('c-measure')?.value || '')) missingForDoc.push('실측 예정일');
    if (kind === 'install' && !document.getElementById('c-install-tbd')?.checked && !(document.getElementById('c-install')?.value || '')) missingForDoc.push('시공 예정일');
    if (missingForDoc.length > 0) {
      var proceedMissing = window.confirm('다음 항목이 비어있어요:\n\n' + missingForDoc.join('\n') + '\n\n그래도 ' + label + '요청서를 만드시겠어요?');
      if (!proceedMissing) return;
    }
  }

  // 설치기사 정보는 견적서 화면에는 노출하지 않고, 의뢰서 생성 시점에만 물어봄
  var installerNameEl = document.getElementById('c-installer-name');
  var installerPhoneEl = document.getElementById('c-installer-phone');
  var currentInstallerName = installerNameEl ? installerNameEl.value : '';
  var currentInstallerPhone = installerPhoneEl ? installerPhoneEl.value : '';
  // 2026-08-26(선혜님 발견 — "거래처 등록을 했는데 왜 수기로 다 써야 하지"):
  // 이 견적에 아직 설치기사 정보가 없고(=이번이 처음 묻는 거고), 설정탭
  // 거래처관리에서 '실측·시공' 담당으로 등록해둔 곳이 정확히 1곳뿐이면
  // 그 정보로 자동 채움 - 그 경우 사용자는 그냥 "확인"만 누르면 됨(여전히
  // 필요하면 팝업에서 직접 고쳐 쓸 수 있음). 등록된 곳이 없거나 2곳 이상
  // (누구인지 특정 불가)이면 예전처럼 빈 값으로 물어봄.
  if (!currentInstallerName && !currentInstallerPhone && Array.isArray(window._dahVendorListRaw)) {
    var installVendors = window._dahVendorListRaw.filter(function(v) {
      return v && Array.isArray(v.categories) && v.categories.indexOf('install') >= 0;
    });
    if (installVendors.length === 1) {
      currentInstallerName = installVendors[0].name || '';
      currentInstallerPhone = installVendors[0].phone || '';
    }
  }
  // 2026-09-09(선혜님 지시 - "실측/시공을 어떻게 하는지" 논의에서 확정 -
  // "지금 창(설치기사명/연락처 묻는 것)을 발주서처럼 큰 팝업 화면으로
  // 개선하기"): window.prompt() 3연발(이름→연락처→비고, 한 번에 하나씩만
  // 물어봐서 어수선함)을 발주정보 팝업과 같은 스타일의 큰 화면 하나로
  // 교체. 실제 미리보기 표시 로직은 _showRequestPreview()로 분리해서,
  // 팝업의 "확인" 콜백에서 호출하도록 함(skipPrompts 경로는 팝업 없이
  // 바로 호출).
  // 2026-11-28(N-231): 열기 전에 서버에 저장된 비고·고친 내용을 읽어 둠(응답이 없으면 6초 뒤 없는 것으로 보고 그대로 엶)
  /** @type {any} */ (window)._dahReqSaved = /** @type {any} */ (window)._dahReqSaved || {};
  dahRequestSavedLoad(kind, function(rec) {
    /** @type {any} */ (window)._dahReqSaved[kind] = rec || null;
    if (!skipPrompts) {
      openInstallerInfoModal(label, currentInstallerName, currentInstallerPhone, function(name, phone, note) {
        if (installerNameEl) installerNameEl.value = name;
        if (installerPhoneEl) installerPhoneEl.value = phone;
        _showRequestPreview(kind, label, note);
      }, (rec && rec.note) || '');
      return;
    }
    if (installerNameEl) installerNameEl.value = currentInstallerName;
    if (installerPhoneEl) installerPhoneEl.value = currentInstallerPhone;
    _showRequestPreview(kind, label, (rec && rec.note) || '');
  });
}

// 2026-09-09: 설치기사명/연락처/비고를 한 화면에서 입력받는 팝업 -
// 발주정보 입력 팝업과 같은 스타일. 확인을 누르면 onConfirm(name, phone,
// note)를 호출하고, 취소/닫기를 누르면 아무 것도 안 하고 닫힘.
function openInstallerInfoModal(label, currentName, currentPhone, onConfirm, initialNote) {
  var existing = document.getElementById('installer-info-modal');
  if (existing) existing.remove();

  var ov = document.createElement('div');
  ov.id = 'installer-info-modal';
  ov.className = 'print-hide';
  ov.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:#F5F2EE;z-index:10000;overflow-y:auto;display:flex;flex-direction:column';

  var nav = document.createElement('div');
  nav.style.cssText = 'position:sticky;top:0;z-index:10001;background:#282828;padding:0 24px;display:flex;align-items:center;justify-content:space-between;height:52px;flex-shrink:0';
  var navLabel = document.createElement('span');
  navLabel.textContent = label + ' 담당자 정보';
  navLabel.style.cssText = 'color:rgba(255,255,255,0.9);font-size:13px;font-weight:700;white-space:nowrap';
  var closeBtn = document.createElement('button');
  closeBtn.textContent = '✕ 닫기';
  closeBtn.onclick = function(){ ov.remove(); };
  closeBtn.style.cssText = 'padding:7px 16px;background:rgba(255,255,255,0.1);color:#fff;border:1px solid rgba(255,255,255,0.2);border-radius:4px;cursor:pointer;font-size:11px;font-family:inherit;white-space:nowrap';
  nav.appendChild(navLabel);
  nav.appendChild(closeBtn);

  var content = document.createElement('div');
  content.style.cssText = 'flex:1;padding:24px 16px 60px;display:flex;justify-content:center';
  var wrap = document.createElement('div');
  wrap.style.cssText = 'width:100%;max-width:420px;background:#fff;border-radius:12px;padding:20px';

  function makeField(labelText, placeholder, value) {
    var fieldWrap = document.createElement('div');
    fieldWrap.style.cssText = 'margin-bottom:14px';
    var lbl = document.createElement('div');
    lbl.textContent = labelText;
    lbl.style.cssText = 'font-size:12px;font-weight:700;color:#282828;margin-bottom:6px';
    var input = document.createElement('input');
    input.type = 'text';
    input.placeholder = placeholder;
    input.value = value || '';
    input.style.cssText = 'width:100%;padding:11px 12px;border:1px solid var(--border);border-radius:8px;font-size:14px;font-family:inherit;box-sizing:border-box';
    fieldWrap.appendChild(lbl); fieldWrap.appendChild(input);
    wrap.appendChild(fieldWrap);
    return input;
  }

  var nameInput = makeField('설치기사명', '이름을 입력하세요', currentName);
  var phoneInput = makeField('연락처', '010-0000-0000', currentPhone);

  var noteLbl = document.createElement('div');
  noteLbl.textContent = '비고 (선택)';
  noteLbl.style.cssText = 'font-size:12px;font-weight:700;color:#282828;margin-bottom:6px';
  var noteInput = document.createElement('textarea');
  noteInput.placeholder = '담당자에게 남길 메모가 있으면 입력하세요';
  noteInput.value = initialNote || ''; // 2026-11-28(N-231): 이전에 저장한 비고를 미리 채움
  noteInput.style.cssText = 'width:100%;min-height:80px;padding:11px 12px;border:1px solid var(--border);border-radius:8px;font-size:14px;font-family:inherit;box-sizing:border-box;resize:vertical';
  wrap.appendChild(noteLbl); wrap.appendChild(noteInput);

  var confirmBtn = document.createElement('button');
  confirmBtn.textContent = '확인 → ' + label + '요청서 보기';
  confirmBtn.style.cssText = 'width:100%;padding:12px;background:#282828;color:#fff;border:none;border-radius:8px;font-size:13px;font-weight:700;font-family:inherit;cursor:pointer;margin-top:6px';
  confirmBtn.onclick = function(){
    ov.remove();
    onConfirm(nameInput.value, phoneInput.value, noteInput.value);
  };
  wrap.appendChild(confirmBtn);

  content.appendChild(wrap);
  ov.appendChild(nav);
  ov.appendChild(content);
  document.body.appendChild(ov);
}

function _showRequestPreview(kind, label, extraNote) {
  var html = buildRequestHTML(kind, extraNote);

  var cNameForDrive = document.getElementById('c-name')?.value || '미지정고객';
  // 2026-08-26(선혜님 발견 — "자동으로 적히지만 수정할 부분이 있을 수도 있는데,
  // 마지막 발송전에 수정할 수 있게 가능하니"): 예전엔 미리보기가 뜨기도 전에
  // 이 시점(생성 직후)에 구글드라이브 저장이 먼저 끝나버려서, 그 뒤 미리보기에서
  // 내용을 고쳐도 이미 저장된 문서엔 반영이 안 됐음(애초에 고칠 수도 없었음).
  // 아래에서 "내용"/메모 영역을 contenteditable로 만들고, 드라이브 저장도
  // "인쇄/PDF저장" 버튼을 실제로 눌러 최종 확정하는 시점으로 미룸 - 그때
  // 화면에 떠 있는(수정됐을 수 있는) 최신 내용을 그대로 저장함.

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
    'background:#2E2A26;padding:0 24px',
    'display:flex;align-items:center;justify-content:space-between',
    'height:52px;flex-shrink:0'
  ].join(';');
  var navLabel = document.createElement('span');
  navLabel.textContent = label+' 의뢰서 미리보기';
  navLabel.style.cssText = 'color:rgba(255,255,255,0.6);font-size:11px;font-weight:600;letter-spacing:0.3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0;flex:1 1 auto;margin-right:8px';
  var navBtns = document.createElement('div');
  navBtns.style.cssText = 'display:flex;gap:var(--sp-2);flex-shrink:0';
  var closeBtn = document.createElement('button');
  closeBtn.textContent = '✕ 닫기';
  closeBtn.onclick = function(){
    try { dahRequestSaveEdits(kind); } catch (eSv) { typeof reportClientError==='function' && reportClientError('의뢰서 고친 내용 저장 실패: ' + (eSv && eSv.message || eSv)); }
    document.getElementById('pv-overlay').remove();
    document.body.style.overflow = '';
    document.body.classList.remove('preview-open');
  };
  closeBtn.style.cssText = 'padding:7px 16px;background:rgba(255,255,255,0.1);color:#fff;border:1px solid rgba(255,255,255,0.2);border-radius:4px;cursor:pointer;font-size:11px;font-family:inherit;white-space:nowrap;flex-shrink:0';
  var printBtn = document.createElement('button');
  printBtn.textContent = '인쇄 / PDF 저장';
  // 2026-12-22 N-416(선혜님: '실측·시공은 인쇄할 일 없고 저장만 필요'): 저장 동작(드라이브 보관·실측/시공 의뢰 완료 기록·고친 내용·기사 정보)을 함수로 빼서
  // '💾 저장' 단추(인쇄 창 없이)와 '인쇄 / PDF 저장' 단추가 같이 쓴다.
  var doReqSave = function(onSaved) {
    try {
      var finalHtml = inner ? inner.innerHTML : html;
      // 2026-08-27(선혜님 발견 — "발주서 이런거는 정리된게 없어, 제대로
      // 안들어오는거 같은데"로 구글드라이브 문서보관함을 전수조사하다 발견):
      // 예전엔 파일명 구분자에 label(실측/시공)뿐 아니라 설치기사 이름까지
      // 같이 들어가고 있었음(instNameForDrive). 구글Apps Script의 저장
      // 로직은 "같은 [연월]/[고객명]/[문서종류] 파일명이면 덮어쓰기"인데,
      // 설치기사 이름이 비어있다가 나중에 채워지면(오늘 만든 "거래처 등록
      // 연동 자동입력" 기능 덕에 앞으로 더 자주 채워질 것) 파일명 자체가
      // 바뀌어서 예전 파일이 안 지워지고 계속 쌓임(실제로 시험자 폴더에
      // "실측시공_실측.html"과 "실측시공_실측_유지철팀장님.html" 두 개가
      // 남아있는 것 확인함). 설치기사 이름은 문서 "내용"에 이미 표시되고
      // 있으니, 파일명 구분자에서는 빼고 label(실측/시공)만 남김.
      var cStaffForDrive3 = document.getElementById('c-staff')?.value || '';
      saveDocumentToDrive('실측시공', cNameForDrive, label, finalHtml, cStaffForDrive3);
      // 2026-09-09: 발주(order_status.fabric/production/material/blind)는
      // 이미 자동 기록되고 있었는데, 실측/시공은 전혀 기록이 안 되고
      // 있었음 - "업무처리" 통합 탭에서 세 가지 진행상태를 보여주려면
      // 여기도 똑같이 기록해야 함. kind가 'measure'/'install' 그대로
      // order_status의 카테고리 키가 됨(기존 install 카테고리 이름과 일치).
      var installerNameForStatus = document.getElementById('c-installer-name')?.value || '';
      var statusUpdate = {};
      statusUpdate[kind] = { done: true, vendor: installerNameForStatus, orderDate: dahLocalYmd() }; // N-198: 한국시간 날짜
      // 2026-11-28 N-223 1단계: 의뢰서를 보낸 순간의 일정도 orderSnap.request에 남김(이후 '일정 바뀜' 알림의 기준)
      var reqPatch = null;
      try {
        var reqDateEl = /** @type {HTMLInputElement|null} */ (document.getElementById(kind === 'install' ? 'c-install' : 'c-measure'));
        reqPatch = { request: {} };
        var reqSave = dahReqCollect(kind);
        reqPatch.request[kind] = { date: reqDateEl && reqDateEl.value ? String(reqDateEl.value) : '', installer: installerNameForStatus, note: reqSave.note, edited: reqSave.edited, base: reqSave.base }; // N-231: 비고·고친 내용도 함께 저장
      } catch (eReq) { reqPatch = null; }
      if (typeof updateOrderStatus === 'function') updateOrderStatus(statusUpdate, undefined, reqPatch, onSaved); else if (onSaved) onSaved(false);
      // 2026-09-10: 발주와 동일하게, 실측/시공 완료 직후에도 업무처리
      // 카드를 다시 그려서 새로고침 없이 바로 반영되게 함.
      if (typeof renderWorkStatusCards === 'function') setTimeout(renderWorkStatusCards, 800);
      // 2026-09-09(선혜님 지시 - "실측/시공/발주가 다 따로 되어있다" →
      // 업무처리 통합탭 기획 중 "이 정보가 왜 저장이 안 되지" 확인):
      // 설치기사 이름/연락처가 지금까지 DB에 전혀 저장이 안 되고 있었음 -
      // 같은 견적서를 다른 날 다시 열면(예: 실측 때 입력한 정보를 나중에
      // 시공의뢰서 만들 때 재사용) 완전히 사라져서 매번 새로 입력해야
      // 했음. estimates.installer_name/installer_phone 컬럼 신설,
      // 발주상태 기록과 같은 시점(실제 저장 확정 시점)에 즉시 DB 반영 -
      // 견적서 "저장" 버튼을 따로 안 눌러도 남도록.
      if (window._estEditState.editingEstDbId && typeof SUPABASE_URL !== 'undefined') {
        var installerPhoneForSave = document.getElementById('c-installer-phone')?.value || '';
        try {
          var xhrInstaller = new XMLHttpRequest();
          xhrInstaller.open('PATCH', SUPABASE_URL + '/rest/v1/estimates?id=eq.' + encodeURIComponent(window._estEditState.editingEstDbId), true);
          xhrInstaller.setRequestHeader('apikey', SUPABASE_KEY);
          xhrInstaller.setRequestHeader('Authorization', 'Bearer ' + (typeof getAuthToken === 'function' ? getAuthToken() : SUPABASE_KEY));
          xhrInstaller.setRequestHeader('Content-Type', 'application/json');
          xhrInstaller.setRequestHeader('Prefer', 'return=representation');
          // 2026-10-11: 이 저장도 견적서의 updated_at을 바꾸므로, 안 맞추면 바로 다음 저장이 "다른 곳에서 수정됨"으로 오인 충돌했음 - 내 쓰기 결과로 잠금값을 맞춤
          xhrInstaller.onload = function() { try { var ir = JSON.parse(xhrInstaller.responseText); if (xhrInstaller.status >= 200 && xhrInstaller.status < 300 && Array.isArray(ir) && ir[0] && ir[0].updated_at) { window._estEditState.editingEstUpdatedAt = ir[0].updated_at; window._estEditState.lockSource = 'installer'; window._estEditState.lockSetAt = Date.now(); } } catch (eIr) { /* 무시 */ } };
          xhrInstaller.onerror = function() { console.warn('설치기사 정보 저장 실패'); typeof reportClientError==='function' && reportClientError('설치기사 정보 저장 실패'); };
          xhrInstaller.send(JSON.stringify({ installer_name: installerNameForStatus, installer_phone: installerPhoneForSave }));
        } catch (eInstaller) { console.warn('설치기사 정보 저장 실패:', eInstaller); typeof reportClientError==='function' && reportClientError('설치기사 정보 저장 실패: ' + (eInstaller && eInstaller.message || eInstaller), eInstaller && eInstaller.stack); }
      }
    } catch(e) { console.warn('의뢰서 드라이브 저장 실패:', e); typeof reportClientError==='function' && reportClientError('의뢰서 드라이브 저장 실패: ' + (e && e.message || e), e && e.stack); if (onSaved) onSaved(false); }
  };
  printBtn.onclick = function() { doReqSave(); openPdfModal(); };
  var saveBtn = document.createElement('button');
  saveBtn.textContent = '💾 저장';
  saveBtn.id = 'pv-request-save-btn';
  saveBtn.addEventListener('click', function() {
    if (saveBtn.disabled) return; saveBtn.disabled = true; saveBtn.textContent = '저장 중…';
    doReqSave(function(ok) { saveBtn.disabled = false; saveBtn.textContent = '💾 저장';
      if (typeof showToast === 'function') showToast(ok ? '✅ 저장됐어요 (' + label + ' 의뢰 완료로 기록)' : '⚠️ 서버에 저장되지 않았어요. 잠시 뒤 다시 눌러 주세요'); });});
  saveBtn.style.cssText = 'padding:7px 18px;background:#C1F525;color:#2E2A26;border:none;border-radius:4px;cursor:pointer;font-size:11px;font-weight:700;font-family:inherit;white-space:nowrap;flex-shrink:0';
  printBtn.style.cssText = 'padding:7px 18px;background:#282828;color:#fff;border:none;border-radius:4px;cursor:pointer;font-size:11px;font-weight:700;font-family:inherit;white-space:nowrap;flex-shrink:0';
  navBtns.appendChild(closeBtn);
  // 2026-12-22 N-416(선혜님 '예'): 실측·시공 의뢰서는 인쇄하지 않으므로 '인쇄 / PDF 저장' 단추는 화면에서 숨긴다(코드는 유지 — 되살리려면 display만 지우면 됨)
  printBtn.style.display = 'none';
  navBtns.appendChild(saveBtn);
  navBtns.appendChild(printBtn);
  nav.appendChild(navLabel);
  nav.appendChild(navBtns);

  var content = document.createElement('div');
  content.style.cssText = 'flex:1;padding:32px 20px 60px;display:flex;justify-content:center';
  var inner = document.createElement('div');
  inner.style.cssText = 'width:100%;max-width:640px';
  inner.innerHTML = html;
  // 2026-11-28(N-231): 원래 줄의 지문을 기억해 두고, 저장본이 있으면 복원(견적이 그대로일 때) 또는 불러오기 안내(바뀌었을 때)
  try {
    /** @type {any} */ (window)._dahReqBase = /** @type {any} */ (window)._dahReqBase || {};
    var edEl = inner.querySelector('#pv-request-editable');
    var savedRec = (/** @type {any} */ (window)._dahReqSaved && /** @type {any} */ (window)._dahReqSaved[kind]) || null;
    var baseHtml = edEl ? edEl.innerHTML : '';
    /** @type {any} */ (window)._dahReqBase[kind] = { baseHtml: baseHtml, baseHash: dahReqHash(baseHtml), saved: savedRec || {}, note: extraNote || '' };
    if (edEl && savedRec && savedRec.edited) {
      var safeEdited = dahReqSanitizeHtml(savedRec.edited);
      if (savedRec.base && savedRec.base === /** @type {any} */ (window)._dahReqBase[kind].baseHash) {
        edEl.innerHTML = safeEdited;
      } else {
        var nb = document.createElement('div'); nb.className = 'print-hide';
        nb.style.cssText = 'margin:8px 0;padding:8px 10px;background:#FFF6E5;border:1px solid #F0D9A8;border-radius:8px;font-size:12px;text-align:center';
        nb.appendChild(document.createTextNode('견적 내용이 바뀌어서 이전에 고친 내용은 자동으로 넣지 않았어요. '));
        var lb = document.createElement('button'); lb.type = 'button'; lb.textContent = '이전에 고친 내용 불러오기';
        lb.style.cssText = 'margin-left:6px;padding:4px 10px;border:1px solid #282828;border-radius:6px;background:#fff;cursor:pointer;font-size:12px;font-family:inherit';
        lb.onclick = function () { edEl.innerHTML = safeEdited; nb.remove(); };
        nb.appendChild(lb); edEl.parentNode.insertBefore(nb, edEl);
      }
    }
  } catch (eRs) { typeof reportClientError==='function' && reportClientError('의뢰서 저장본 복원 실패: ' + (eRs && eRs.message || eRs)); }
  content.appendChild(inner);

  ov.appendChild(nav);
  ov.appendChild(content);
  document.body.appendChild(ov);
  document.body.style.overflow = 'hidden';
  document.body.classList.add('preview-open');
}
