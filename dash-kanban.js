/* ══════════════════════════════════════════════════
   DAH 대시보드 — 진행현황(칸반) 기능
   상담→계약금→실측→잔금→시공→완료 단계별 칸반보드,
   고객 정렬, 단계변경 메뉴.
   ══════════════════════════════════════════════════ */

// 2026-08-05: 색상 3그룹으로 단순화(제안1 확정) — 방문예약~가견적(계약 전)=회색,
// 선금결제~시공준비중(결제·진행 중)=오렌지, 시공완료=그린. 예전 4색조합(그린/레드/오렌지/다크)은
// 한눈에 안 들어온다는 피드백으로 폐기.
var PIPE_STAGES = [
  { key:'방문예약', dot:'#8A8378' },
  { key:'상담',   dot:'#8A8378' },
  { key:'가견적', dot:'#8A8378' },
  { key:'선금결제', dot:'var(--terra)' },
  { key:'실측준비중', dot:'var(--terra)' },
  { key:'확정견적', dot:'var(--terra)' },
  { key:'잔금결제', dot:'var(--terra)' },
  { key:'시공준비중', dot:'var(--terra)' },
  { key:'시공완료', dot:'#2F6690' },
];

// 2026-08-05: 6단계→9단계 세분화(선혜님 요청). 기존 6단계 데이터는
// 자동 매핑됨: 상담(그대로) / 계약금→선금결제 / 실측→실측준비중 /
// 잔금→잔금결제 / 시공→시공준비중 / 완료→시공완료.
// "방문예약/가견적/확정견적"은 신규 고객부터 실제로 거치는 새 단계.
// 단계 순서는 shared-common-utils.js의 DAH_STAGE_ORDER 한 곳에만 있음(2026-09-29 코드정리)
var STAGE_ORDER = DAH_STAGE_ORDER;

function changeStageByName(customerName, newStage, id) {
  try {
    var customers = loadCustomers();
    var idx = id ? customers.findIndex(function(c) { return String(c.id) === String(id); }) : customers.findIndex(function(c) { return c.clientName === customerName; });
    if (idx < 0) { showToast('고객을 찾을 수 없습니다'); return; }

    var oldStage = customers[idx].stage;
    customers[idx].stage = newStage;
    if (customers[idx].id) _kanbanPinnedDone[String(customers[idx].id)] = true; // N-354
    // 2026-09-06(선혜님 지시 - "비슷한 오루 더 찾아"로 발견, "김 은" 사례와
    // 정확히 같은 근본원인의 쌍둥이): 예전엔 여기서 updatedAt을 현재시각으로
    // 직접 덮어쓴 뒤, saveCustomerToDb()를 거치지 않고 자체 sbXHR('PATCH')를
    // 직접 호출하고 있었음 - 이러면 (1) saveCustomerToDb에 이미 있는
    // 고객단위 저장 직렬화 큐(8/31 도입, 같은 고객에 대한 저장을 순서대로
    // 처리)의 보호를 못 받고, (2) 임의로 만든 updatedAt은 실제 서버 값이
    // 아니라서 낙관적 잠금 비교 자체가 부정확해짐. 칸반 드래그는 실제로
    // 자주 쓰이는 기능이라 다른 화면(결제/발주 등)에서의 저장과 거의
    // 동시에 발생할 위험이 실제로 있음. saveCustomerToDb()를 쓰도록 바꿔서
    // 직렬화 큐/자동재시도(fetchLatestUpdatedAt)/사용자 토스트 안내를
    // 전부 자동으로 적용받게 함 - updatedAt은 임의로 덮어쓰지 않고 로드
    // 시점의 원본 값을 그대로 락값으로 사용.
    if (newStage === '확정견적' && !customers[idx].confirmDate) {
      customers[idx].confirmDate = todayStr();
    }
    saveCustomers(customers);

    // 2026-10-08: 단계 변경은 단계(와 확정일)만 서버로 보냄 - 고객 전체를 통째로 보내면 낡은 값이 서버를 덮어쓰거나 "동시저장충돌"로 실패함(dash-api-writes.js patchCustomerFieldsToDb 참고).
    if (customers[idx].id && typeof patchCustomerFieldsToDb === 'function') {
      var kanbanFields = { stage: newStage };
      if (newStage === '확정견적' && customers[idx].confirmDate) kanbanFields.confirm_date = customers[idx].confirmDate;
      patchStageGuarded(customers[idx], oldStage, kanbanFields, function(err) {
        if (err && err.stageConflict) { try { renderPipe(loadCustomers()); } catch (eR) {} return; }
        if (err) console.warn('스테이지 동기화 실패:', err);
      });
    }
    showToast(customerName + ' → ' + newStage);
    renderPipe(loadCustomers());
  } catch(e) { showToast('변경 실패: ' + e.message); }
}

function showStageMenu(customerName, currentStage, anchorEl, id) {
  // 기존 메뉴 제거
  var existing = document.getElementById('stage-menu');
  if (existing) { existing.remove(); return; }

  var menu = document.createElement('div');
  menu.id = 'stage-menu';
  menu.style.cssText = [
    'position:fixed',
    'background:#fff',
    'border:1px solid var(--border)',
    'border-radius:var(--r-card)',
    'box-shadow:0 4px 20px rgba(0,0,0,0.15)',
    'z-index:9999',
    'overflow:hidden',
    'min-width:120px',
  ].join(';');

  var rect = anchorEl.getBoundingClientRect();
  menu.style.top  = (rect.bottom + 6) + 'px';
  menu.style.left = Math.max(8, rect.left - 40) + 'px';

  STAGE_ORDER.forEach(function(stage) {
    var item = document.createElement('button');
    item.style.cssText = [
      'display:block', 'width:100%',
      'padding:10px 16px',
      'border:none',
      'border-bottom:1px solid var(--ivory2)',
      'background:' + (stage === currentStage ? 'var(--ivory2)' : '#fff'),
      'color:' + (stage === currentStage ? 'var(--terra)' : 'var(--dark)'),
      'font-size:11px',
      'font-weight:' + (stage === currentStage ? '700' : '500'),
      'text-align:left',
      'cursor:pointer',
      'font-family:inherit',
    ].join(';');
    item.textContent = (stage === currentStage ? '✓ ' : '') + stage;
    item.addEventListener('click', function() {
      menu.remove();
      if (stage !== currentStage) changeStageByName(customerName, stage, id);
    });
    menu.appendChild(item);
  });

  document.body.appendChild(menu);
  setTimeout(function() {
    document.addEventListener('click', function handler(e) {
      if (!menu.contains(e.target)) { menu.remove(); }
      document.removeEventListener('click', handler);
    });
  }, 10);
}

/* ── 고객 목록 정렬 ── */
var _currentSort = 'date_desc';

function sortCustomers(customers, sortKey) {
  var sorted = customers.slice();
  switch(sortKey) {
    case 'name_asc':
      sorted.sort(function(a,b) { return (a.clientName||'').localeCompare(b.clientName||'', 'ko'); });
      break;
    case 'name_desc':
      sorted.sort(function(a,b) { return (b.clientName||'').localeCompare(a.clientName||'', 'ko'); });
      break;
    case 'date_desc':
      sorted.sort(function(a,b) { return new Date(b.createdAt||0) - new Date(a.createdAt||0); });
      break;
    case 'date_asc':
      sorted.sort(function(a,b) { return new Date(a.createdAt||0) - new Date(b.createdAt||0); });
      break;
    case 'amount_desc':
      sorted.sort(function(a,b) { return (Number(b.price)||0) - (Number(a.price)||0); });
      break;
    case 'amount_asc':
      sorted.sort(function(a,b) { return (Number(a.price)||0) - (Number(b.price)||0); });
      break;
  }
  return sorted;
}

function setSort(key) {
  _currentSort = key;
  document.querySelectorAll('.sort-wrap .sort-btn').forEach(function(b) {
    b.classList.toggle('on', b.getAttribute('data-sort') === key);
  });
  renderSearch();
}

/* ── 고객 목록 단계별 필터 (2026-07-20 추가) ──
   배경: 상담이 매일 여러 건 들어오는데, 계약금/실측/시공 등 다른 단계
   고객들과 다 섞여서 나오다 보니 "아직 처리 안 한 신규 상담"만 골라볼
   방법이 없었음. 단계 필터를 추가해서 놓치지 않게 함. */
var _currentStageFilter = 'all';
function setStageFilter(stage) {
  _currentStageFilter = stage;
  document.querySelectorAll('.stage-filter-wrap .stage-filter-btn').forEach(function(b) {
    b.classList.toggle('on', b.getAttribute('data-stage') === stage);
  });
  renderSearch();
}

function renderPipeKanban(customers) {
  customers = (customers || []).filter(function(c){ return !isSoftDeleted(c); });
  var wrap = document.getElementById('pipe');
  if (!wrap) return;
  wrap.innerHTML = '';

  // 검색바
  var searchWrap = document.createElement('div');
  searchWrap.className = 'search-top';
  searchWrap.style.cssText = 'padding:10px 16px 8px;position:sticky;top:52px;z-index:90;background:var(--ivory2)';
  searchWrap.innerHTML = '<div class="search-bar-wrap"><svg class="search-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--light)" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg><input type="search" id="pipe-search" class="search-input-clean" placeholder="고객명 검색" oninput="filterPipe(this.value)"></div>';
  wrap.appendChild(searchWrap);

  var parkedN = customers.filter(function(c) { return c.leadParked; }).length;
  if (parkedN > 0) {
    var note = document.createElement('div');
    note.id = 'kanban-parked-note';
    note.style.cssText = 'padding:0 16px 6px;font-size:12px;color:var(--light)';
    note.textContent = '대기 리드 ' + parkedN + '명은 보드에서 숨겨요 · 고객목록 [보관]에서 볼 수 있어요';
    wrap.appendChild(note);
  }

  // 칸반 래퍼
  var kanbanWrap = document.createElement('div');
  kanbanWrap.className = 'kanban-wrap';
  kanbanWrap.id = 'kanban-wrap';
  wrap.appendChild(kanbanWrap);

  renderKanbanCols(customers, kanbanWrap);
}

// 2026-12-16 N-353(선혜님 승인 '최근 30건만 + 더 보기') → N-358(선혜님 '모든 칸 10장 + 더 보기', 한눈에 보이게):
// 칸마다 처음에 10장만 그리고 '나머지 N명 더 보기'로 10장씩 늘림. 숨기기만 하고 고객 데이터·매출·미수금·검색은 그대로(검색 중에는 전체를 그림).
var KANBAN_DONE_LIMIT = 10;
var _kanbanShown = {}; // 단계별로 지금 몇 장까지 보이는지
// N-354(독립 검수 지적): 방금 다른 단계로 옮긴 고객은 updatedAt이 옛 값 그대로라 밖으로 밀려 '사라진 것처럼' 보일 수 있음
// → 이 화면을 연 동안 단계를 옮긴 고객 번호를 기억해 그 칸 맨 앞에 보이게 함(숨기지 않음).
var _kanbanPinnedDone = {};
var _kanbanLastArgs = null;
var _kanbanViewLogAt = 0;
function kanbanStageMore(stageKey) { _kanbanShown[stageKey] = (_kanbanShown[stageKey] || KANBAN_DONE_LIMIT) + KANBAN_DONE_LIMIT; var kw = document.getElementById('kanban-wrap'); if (kw && _kanbanLastArgs) renderKanbanCols(_kanbanLastArgs.customers, kw, _kanbanLastArgs.opts); }

function renderKanbanCols(customers, kanbanWrap, opts) {
  kanbanWrap.innerHTML = '';
  opts = opts || {};
  _kanbanLastArgs = { customers: customers, opts: opts };
  // 2026-11-03 N-83: 대기 리드(lead_parked)는 보드에서 숨김 — 홈·고객목록은 이미 숨기는데 보드만 그대로 보여서 "대시보드에 남아 있다"는 문제.
  // 지우는 게 아니라 고객목록 [보관]에서 볼 수 있고, 복귀하면 다시 나타남.
  customers = (customers || []).filter(function(c) { return !c.leadParked; });
  PIPE_STAGES.forEach(function(stage) {
    var stageCustomers = customers.filter(function(c) { return c.stage === stage.key; });
    var totalInStage = stageCustomers.length;
    var shownLimit = _kanbanShown[stage.key] || KANBAN_DONE_LIMIT;
    if (!opts.noLimit && totalInStage > shownLimit) {
      stageCustomers = stageCustomers.slice().sort(function(a, b) {
        var pa = _kanbanPinnedDone[String(a.id)] ? 1 : 0, pb = _kanbanPinnedDone[String(b.id)] ? 1 : 0;
        if (pa !== pb) return pb - pa;
        return String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''));
      }).slice(0, shownLimit);
    }

    var col = document.createElement('div');
    col.className = 'kanban-col';

    // 헤더
    var head = document.createElement('div');
    head.className = 'kanban-head';
    head.innerHTML = '<div class="kanban-dot" style="background:' + stage.dot + '"></div>' +
      '<span class="kanban-label">' + stage.key + '</span>' +
      '<span class="kanban-count">' + (stageCustomers.length < totalInStage ? stageCustomers.length + ' / ' + totalInStage : stageCustomers.length) + '</span>';
    col.appendChild(head);

    // 드래그앤드롭 (2026-07-21 신규 — PC 마우스 드래그로 카드를 다른 단계 컬럼에 놓으면
    // 그 단계로 변경됨. HTML5 드래그 API는 마우스 기반이라 모바일 터치에서는 지원 안 되므로,
    // 모바일에서는 기존 케밥(⋮) 메뉴로 단계 변경)
    col.addEventListener('dragover', function(e) {
      e.preventDefault();
      col.style.background = 'var(--ivory1)';
    });
    col.addEventListener('dragleave', function() {
      col.style.background = '';
    });
    col.addEventListener('drop', function(e) {
      e.preventDefault();
      col.style.background = '';
      var draggedName = e.dataTransfer.getData('text/customer-name');
      var draggedId = e.dataTransfer.getData('text/customer-id');
      var draggedStage = e.dataTransfer.getData('text/customer-stage');
      if (draggedName && draggedStage !== stage.key) {
        changeStageByName(draggedName, stage.key, draggedId || undefined);
      }
    });

    if (stageCustomers.length === 0) {
      var empty = document.createElement('div');
      empty.className = 'kanban-empty';
      empty.textContent = '진행 없음';
      col.appendChild(empty);
    } else {
      stageCustomers.forEach(function(c) {
        var item = document.createElement('div');
        item.className = 'kanban-item';
        item.style.position = 'relative';
        item.draggable = !('ontouchstart' in window || navigator.maxTouchPoints > 0);
        var stageChangeName = c.clientName;
        var stageChangeCurrent = stage.key;
        item.innerHTML =
          '<div style="display:flex;align-items:flex-start;justify-content:space-between">' +
            '<div class="kanban-item-name" style="flex:1;display:flex;align-items:center;gap:5px">' +
              (typeof renderStaffBadge === 'function' ? renderStaffBadge(c.staffName, 16) : '') +
              '<span>' + escHtml(c.clientName || '') + '</span>' +
              (typeof renderOrigStaffTag === 'function' ? renderOrigStaffTag(c) : '') +
            '</div>' +
            '<button class="ksb" data-n="' + escHtml((c.clientName||'').replace(/"/g,'')) + '" data-s="' + stage.key + '" data-id="' + escHtml(c.id||'') + '" ' +
              'onclick="event.stopPropagation();var t=this;showStageMenu(t.dataset.n,t.dataset.s,t,t.dataset.id)" ' +
              'style="border:none;background:none;color:var(--light);font-size:15px;cursor:pointer;padding:8px 10px;line-height:1;min-height:32px;min-width:32px">···</button>' +
          '</div>' +
          '<div class="kanban-item-sub">' + escHtml(c.phone || '') + '</div>' +
          (function() {
            // 2026-08-28(선혜님 재지적 — "어떤거는 선금 금액이 있고 어떤거는
            // 토탈 금액이 있지????", 오늘 아침부터 반복된 지적): c.price(전체
            // 계약금액)만 보여주던 게, 시험파님처럼 우연히 선금=전체금액인
            // 경우와 시험초님처럼 선금<전체금액인 경우가 겉보기에 구분이
            // 안 돼서 "어떤 카드는 선금, 어떤 카드는 전체가 보인다"는 착시로
            // 계속 오해를 샀음. "착시다"라고 설명만 하지 않고, 실제로 받은
            // 금액과 전체 금액을 카드에 둘 다 명확히 구분해서 보여주도록 변경.
            var price = Number(c.price) || 0;
            var received = (typeof getReceivedAmount === 'function') ? getReceivedAmount(c) : ((Number(c.depositAmount) || 0) + (Number(c.balanceAmount) || 0));
            if (!price) return '';
            // 2026-10-14(선혜님 확정 - 계약 전 고객은 "예상 금액"으로 표시, 가견적은 여러 건이라 합산하지 않고 가장 최근 1건): 받은 돈이 아직 없으면 "예상"을 붙여
            // 확정된 계약 금액과 구분함(매출·계약 건수에는 이 금액이 잡히지 않음).
            var totalLine = '<div class="kanban-item-price">' + (received <= 0 ? '<span class="kanban-expected" style="font-size:10px;font-weight:700;color:var(--sub);margin-right:4px">예상</span>' : '') + price.toLocaleString() + '원</div>';
            if (received > 0 && received < price) {
              // 일부만 받은 상태 - "받은 X원" 을 전체금액 위에 작게 별도 표시
              // 2026-10-10(선혜님 - "잔금이 얼마 남았는지 눈으로 확인"): 남은 잔금도 함께 표시(계약 이후 단계만)
              var ps = (typeof getPayStatus === 'function') ? getPayStatus(c) : { state: 'none' };
              var remainLine = ps.state === 'partial' ? '<div class="pay-status-chip" style="font-size:11px;color:#8A5A00;font-weight:700;margin-top:2px">잔금 ' + ps.diff.toLocaleString() + '원 남음</div>' : '';
              return '<div style="font-size:11px;color:#2F6690;font-weight:700;margin-top:2px">받은 ' + received.toLocaleString() + '원</div>' + totalLine + remainLine;
            }
            var ps2 = (typeof getPayStatus === 'function') ? getPayStatus(c) : { state: 'none' };
            if (ps2.state === 'full') return totalLine + '<div class="pay-status-chip" style="font-size:11px;color:#2E7D32;font-weight:700;margin-top:2px">✓ 완납</div>';
            if (ps2.state === 'over') return totalLine + '<div class="pay-status-chip" style="font-size:11px;color:#B3261E;font-weight:700;margin-top:2px">⚠ ' + Math.abs(ps2.diff).toLocaleString() + '원 초과 입금</div>';
            return totalLine;
          })();
        item.addEventListener('click', function() { openDetail(c.clientName, c.id); });
        item.addEventListener('dragstart', function(e) {
          e.dataTransfer.setData('text/customer-name', c.clientName || '');
          e.dataTransfer.setData('text/customer-id', c.id || '');
          e.dataTransfer.setData('text/customer-stage', stage.key);
          item.style.opacity = '0.4';
        });
        item.addEventListener('dragend', function() { item.style.opacity = '1'; });
        col.appendChild(item);
      });
      if (stageCustomers.length < totalInStage) {
        var more = document.createElement('button');
        more.className = 'kanban-more';
        more.type = 'button';
        more.style.cssText = 'width:100%;padding:10px;margin-top:6px;border:1px solid var(--border,#ddd);border-radius:8px;background:#fff;font-size:13px;cursor:pointer';
        more.textContent = '나머지 ' + (totalInStage - stageCustomers.length) + '명 더 보기';
        more.addEventListener('click', function() { kanbanStageMore(stage.key); });
        col.appendChild(more);
      }
    }
    kanbanWrap.appendChild(col);
  });
  // N-359(선혜님 "흉내 말고 직접 확인해"): 실제 기기에서 진행현황이 몇 장씩 그려졌는지 기록(화면·동작 불변, 고객 이름·금액 없음).
  // 그래서 선혜님 아이패드/휴대폰이 진행현황을 열면 운영 기록(analytics_events 'kanban_view')으로 실제 그려진 장수를 읽어 확인할 수 있음. 1분에 1번만.
  try {
    var _now = Date.now();
    if (!opts.noLimit && typeof logEvent === 'function' && (!_kanbanViewLogAt || _now - _kanbanViewLogAt > 60000)) {
      _kanbanViewLogAt = _now;
      var _shown = {}, _tot = {};
      kanbanWrap.querySelectorAll('.kanban-col').forEach(function(cEl) {
        var lb = cEl.querySelector('.kanban-label'), ct = cEl.querySelector('.kanban-count');
        if (!lb) return;
        _shown[lb.textContent] = cEl.querySelectorAll('.kanban-item').length;
        _tot[lb.textContent] = ct ? ct.textContent : '';
      });
      var _ua = navigator.userAgent || '';
      logEvent('kanban_view', { shown: _shown, count: _tot, more: kanbanWrap.querySelectorAll('.kanban-more').length, w: window.innerWidth, touch: navigator.maxTouchPoints || 0, ua: (_ua.match(/iPad|iPhone|Macintosh|Android/) || [''])[0] + ' ' + ((_ua.match(/Version\/[0-9.]+/) || [''])[0]) });
    }
  } catch (eLog) { /* 기록 실패가 화면에 영향 주면 안 됨 */ }
}

function filterPipe(q) {
  loadCustomersAsync(function(all) {
    // 2026-12-10 N-292: 보관(삭제 처리) 고객은 검색에도 나오지 않게 뺌. loadCustomersAsync는 보관 포함 전체를 주고,
    // 기본 화면(renderPipeKanban)만 걸러서 '김명석' 검색 시 보관된 복사 행(382번)이 카드로 한 장 더 떴음.
    all = (all || []).filter(function(c) { return !isSoftDeleted(c); });
    // 2026-12-17 N-357: 기본 화면(renderPipe)과 같은 실장 권한 필터 — 검색 경로만 빠져 있었음(마스터는 전체 그대로)
    all = filterForStaffWithUnassigned(all, currentUser);
    var filtered = q ? all.filter(function(c) { return searchMatch(c, q); }) : all;
    var kw = document.getElementById('kanban-wrap');
    if (kw) renderKanbanCols(filtered, kw, { noLimit: !!q });
  });
}


function renderPipe(customers) {
  // 스태프 권한 필터 (2026-08-04 추가) — 고객목록/매출탭엔 이미 있는데
  // 진행현황(칸반)만 빠져있어서, 스태프 계정으로도 다른 담당자 고객이
  // 전부 보이던 권한 누락이었음
  // 2026-09-15(선혜님 - "보여야하는거 아니야????"로 확인 후 수정): 미배정
  // 리드도 "상담" 등 실제 단계에 있는 건데 파이프라인에서 안 보이면 전체
  // 흐름을 온전히 못 봄 - 미배정만 예외로 통과(홈화면/검색/캘린더와 동일).
  var filtered = filterForStaffWithUnassigned(customers || [], currentUser);
  renderPipeKanban(filtered);
}

