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
  { key:'시공완료', dot:'#2E2A26' },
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
  // 아래쪽 카드에서 열면 메뉴가 화면 밖으로 나가지 않게 위로 올림
  menu.style.top = Math.max(8, Math.min(rect.bottom + 6, window.innerHeight - menu.offsetHeight - 72)) + 'px';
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
  var pageY = window.scrollY; // 다시 그려도 보던 높이 유지
  wrap.innerHTML = '';

  // 검색바
  var searchWrap = document.createElement('div');
  renderKanbanCols.beforeSearch = null;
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

  var tabs = document.createElement('div');
  tabs.className = 'kanban-tabs';
  tabs.id = 'kanban-tabs';
  wrap.appendChild(tabs);

  // 칸반 래퍼
  var kanbanWrap = document.createElement('div');
  kanbanWrap.className = 'kanban-wrap';
  kanbanWrap.id = 'kanban-wrap';
  wrap.appendChild(kanbanWrap);
  renderKanbanCols.bindBoard(kanbanWrap);

  renderKanbanCols(customers, kanbanWrap);
  if (wrap.offsetWidth && pageY) window.scrollTo(0, pageY);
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
  // 2026-12-25(선혜님 승인 견본 10): 담당자 뱃지는 담당자가 두 명 이상일 때만(한 명이면 모든 카드에 같은 동그라미가 반복됨)
  var staffSet = {};
  customers.concat(typeof loadCustomers === 'function' ? loadCustomers() : []).forEach(function(c) { if (c && !isSoftDeleted(c)) staffSet[c.staffName || '마스터'] = 1; });
  var showStaff = Object.keys(staffSet).length > 1;
  // 홈 '처리 필요'와 같은 판정으로 지금/곧 표시
  var urgency = typeof dahUrgencyByCustomer === 'function' ? dahUrgencyByCustomer(customers) : {};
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
    col.className = 'kanban-col' + (totalInStage ? '' : ' kanban-col-zero');
    col.setAttribute('data-stage', stage.key);
    col.setAttribute('data-total', totalInStage);

    // 헤더
    var head = document.createElement('div');
    head.className = 'kanban-head';
    head.innerHTML = '<div class="kanban-dot" style="background:' + stage.dot + '"></div>' +
      '<span class="kanban-label">' + stage.key + '</span>' +
      '<span class="kanban-count">' + (stageCustomers.length < totalInStage ? stageCustomers.length + ' / ' + totalInStage : stageCustomers.length) + '</span>';
    col.appendChild(head);

    // 드래그앤드롭: PC는 HTML5 드래그, 터치 기기는 길게 눌러 끌기(renderKanbanCols.touchDrag). ··· 메뉴도 그대로 사용 가능
    col.addEventListener('dragover', function(e) {
      e.preventDefault();
      col.classList.add('kanban-over');
    });
    col.addEventListener('dragleave', function() {
      col.classList.remove('kanban-over');
    });
    col.addEventListener('drop', function(e) {
      e.preventDefault();
      col.classList.remove('kanban-over');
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
        item.draggable = !('ontouchstart' in window || navigator.maxTouchPoints > 0);
        var stageChangeName = c.clientName;
        var stageChangeCurrent = stage.key;
        item.innerHTML =
          '<div class="kanban-item-top">' +
            '<div class="kanban-item-name">' +
              (showStaff && typeof renderStaffBadge === 'function' ? renderStaffBadge(c.staffName, 16) : '') +
              (urgency[String(c.id != null && c.id !== '' ? c.id : c.clientName)] ? dahLevelTag(urgency[String(c.id != null && c.id !== '' ? c.id : c.clientName)].level, urgency[String(c.id != null && c.id !== '' ? c.id : c.clientName)].text) : '') +
              '<span>' + escHtml(c.clientName || '') + '</span>' +
              (typeof renderOrigStaffTag === 'function' ? renderOrigStaffTag(c) : '') +
            '</div>' +
            '<button type="button" class="ksb" aria-label="단계 옮기기" data-n="' + escHtml((c.clientName||'').replace(/"/g,'')) + '" data-s="' + stage.key + '" data-id="' + escHtml(c.id||'') + '" ' +
              'onclick="event.stopPropagation();var t=this;showStageMenu(t.dataset.n,t.dataset.s,t,t.dataset.id)">···</button>' +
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
            var expected = received <= 0 ? '<span class="kanban-expected">예상</span> ' : '';
            var ps = (typeof getPayStatus === 'function') ? getPayStatus(c) : { state: 'none' };
            var chip = '';
            if (ps.state === 'partial') chip = '<span class="pay-status-chip kanban-remain">잔금 ' + ps.diff.toLocaleString() + '원 남음</span>';
            else if (ps.state === 'full') chip = '<span class="pay-status-chip kanban-full">✓ 완납</span>';
            else if (ps.state === 'over') chip = '<span class="pay-status-chip kanban-overpaid">' + dahIconHtml('warn') + Math.abs(ps.diff).toLocaleString() + '원 초과 입금</span>';
            // 계약 전("예상")은 금액을 진하게, 받은 돈이 있으면 총액은 회색·남은 잔금을 진하게
            return '<div class="kanban-item-money"><div class="kanban-item-price' + (received > 0 ? ' is-total' : '') + '">' + expected + (received > 0 ? '총 ' : '') + price.toLocaleString() + '원</div>' + chip + '</div>';
          })();
        item.addEventListener('click', function() { openDetail(c.clientName, c.id); });
        item.addEventListener('dragstart', function(e) {
          e.dataTransfer.setData('text/customer-name', c.clientName || '');
          e.dataTransfer.setData('text/customer-id', c.id || '');
          e.dataTransfer.setData('text/customer-stage', stage.key);
          item.style.opacity = '0.4';
        });
        item.addEventListener('dragend', function() { item.style.opacity = '1'; });
        if (!item.draggable) renderKanbanCols.touchDrag(item, { name: c.clientName || '', id: c.id || '', stage: stage.key });
        col.appendChild(item);
      });
      if (stageCustomers.length < totalInStage) {
        var more = document.createElement('button');
        more.className = 'kanban-more';
        more.type = 'button';
        more.textContent = '나머지 ' + (totalInStage - stageCustomers.length) + '명 더 보기';
        more.addEventListener('click', function() { kanbanStageMore(stage.key); });
        col.appendChild(more);
      }
    }
    kanbanWrap.appendChild(col);
  });
  renderKanbanCols.afterRender(kanbanWrap);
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

/* ── 보드 동작 (2026-12-25 견본 10) ── */
renderKanbanCols.scrollLeft = 0; // 보던 가로 위치
renderKanbanCols.picked = '';    // 탭으로 고른 단계
renderKanbanCols.autoPicked = false;
renderKanbanCols.beforeSearch = null;  // 검색 전 위치
// 그 칸이 보이도록 옆으로 이동(PC·아이패드는 왼쪽, 휴대폰은 가운데 맞춤 — 휴대폰은 스냅이 가운데라 왼쪽에 맞추면 좁은 칸을 지나침)
renderKanbanCols.scrollToStage = function(wrap, key) {
  var col = wrap.querySelector('.kanban-col[data-stage="' + key + '"]');
  if (!col) return;
  var left = col.getBoundingClientRect().left - wrap.getBoundingClientRect().left + wrap.scrollLeft - (parseFloat(getComputedStyle(wrap).paddingLeft) || 0);
  if (getComputedStyle(wrap).scrollSnapType.indexOf('x') === 0) left = col.getBoundingClientRect().left - wrap.getBoundingClientRect().left + wrap.scrollLeft - (wrap.clientWidth - col.getBoundingClientRect().width) / 2;
  wrap.scrollTo({ left: Math.max(0, left), behavior: 'smooth' });
};
// 지금 왼쪽에 보이는 칸의 탭을 강조
renderKanbanCols.markTab = function(wrap) {
  var tabs = document.getElementById('kanban-tabs');
  if (!tabs || wrap.id !== 'kanban-wrap') return;
  var base = wrap.getBoundingClientRect().left, key = '';
  var cols = wrap.querySelectorAll('.kanban-col');
  // 탭으로 고른 칸이 화면 안에 있으면 그 탭을 강조(맨 끝 칸은 왼쪽까지 못 밀려서 다른 탭이 켜지던 것 방지)
  var picked = renderKanbanCols.picked && wrap.querySelector('.kanban-col[data-stage="' + renderKanbanCols.picked + '"]');
  if (picked) {
    var pr = picked.getBoundingClientRect();
    if (pr.left >= base - 2 && pr.right <= wrap.getBoundingClientRect().right + 2) key = renderKanbanCols.picked;
  }
  for (var i = 0; !key && i < cols.length; i++) {
    var r = cols[i].getBoundingClientRect();
    if (r.left + r.width / 2 > base) { key = cols[i].getAttribute('data-stage'); break; }
  }
  tabs.querySelectorAll('.kanban-tab').forEach(function(/** @type {HTMLElement} */ t) {
    var on = t.getAttribute('data-stage') === key;
    if (on && !t.classList.contains('on')) tabs.scrollLeft += t.getBoundingClientRect().left - tabs.getBoundingClientRect().left - (tabs.clientWidth - t.offsetWidth) / 2;
    t.classList.toggle('on', on);
  });
};
// 다시 그린 뒤: 탭 인원 갱신 + 보던 위치 유지(단계를 옮겨도 맨 왼쪽으로 튀지 않게)
renderKanbanCols.afterRender = function(wrap) {
  if (wrap.id !== 'kanban-wrap') return;
  var tabs = document.getElementById('kanban-tabs');
  if (tabs) {
    tabs.innerHTML = '';
    wrap.querySelectorAll('.kanban-col').forEach(function(col) {
      var key = col.getAttribute('data-stage');
      var t = document.createElement('button');
      t.type = 'button'; t.className = 'kanban-tab'; t.setAttribute('data-stage', key);
      t.innerHTML = '<span class="kanban-tab-name">' + escHtml(key) + '</span> <b>' + col.getAttribute('data-total') + '명</b>';
      t.addEventListener('click', function() {
        renderKanbanCols.picked = key;
        renderKanbanCols.scrollToStage(wrap, key);
        renderKanbanCols.markTab(wrap);
      });
      tabs.appendChild(t);
    });
  }
  if (renderKanbanCols.scrollLeft) wrap.scrollLeft = renderKanbanCols.scrollLeft;
  // 휴대폰에서 처음 열 때 맨 앞 칸이 비어 있으면, 고객이 있는 첫 칸을 보여 줌(한 번만)
  else if (!renderKanbanCols.autoPicked && !renderKanbanCols.picked && wrap.clientWidth && wrap.clientWidth < 600) {
    var first = [].slice.call(wrap.querySelectorAll('.kanban-col')).filter(function(c) { return Number(c.getAttribute('data-total')) > 0; })[0];
    if (first) {
      renderKanbanCols.autoPicked = true;
      var fr = first.getBoundingClientRect(), wr = wrap.getBoundingClientRect();
      wrap.scrollLeft += fr.left - wr.left - (wrap.clientWidth - fr.width) / 2;
    }
  }
  renderKanbanCols.markTab(wrap);
};
// PC: 빈 곳을 잡고 끌어 옆으로 보기, 카드를 끝으로 끌면 자동으로 넘어가기
renderKanbanCols.bindBoard = function(wrap) {
  wrap.addEventListener('scroll', function() {
    if (!wrap.offsetWidth) return;
    renderKanbanCols.scrollLeft = wrap.scrollLeft;
    renderKanbanCols.markTab(wrap);
  });
  // 손·마우스·휠로 직접 넘기면 탭 선택은 해제하고 보이는 칸을 따라감
  ['touchstart', 'mousedown', 'wheel'].forEach(function(ev) {
    wrap.addEventListener(ev, function() { renderKanbanCols.picked = ''; }, { passive: true });
  });
  wrap.addEventListener('dragover', function(e) { renderKanbanCols.edgeScroll(wrap, e.clientX); });
  wrap.addEventListener('mousedown', function(e) {
    if (e.button !== 0 || e.target.closest('.kanban-item, button')) return;
    var startX = e.clientX, startLeft = wrap.scrollLeft;
    e.preventDefault();
    wrap.classList.add('kanban-panning');
    function move(ev) { wrap.scrollLeft = startLeft - (ev.clientX - startX); }
    function up() {
      wrap.classList.remove('kanban-panning');
      document.removeEventListener('mousemove', move);
      document.removeEventListener('mouseup', up);
    }
    document.addEventListener('mousemove', move);
    document.addEventListener('mouseup', up);
  });
};
renderKanbanCols.edgeScroll = function(wrap, x) {
  var r = wrap.getBoundingClientRect(), edge = 56;
  if (x > r.right - edge) wrap.scrollLeft += 18;
  else if (x < r.left + edge) wrap.scrollLeft -= 18;
};
// 터치 기기: 카드를 0.35초 길게 누르면 들려서 끌 수 있음. 그 전에 손가락이 움직이면 그냥 화면 넘기기
renderKanbanCols.touchDrag = function(item, info) {
  var timer = null, ghost = null, over = null, loop = null, sx = 0, sy = 0, x = 0, y = 0, dx = 0, dy = 0, endedDrag = 0;
  function wrapEl() { return item.closest('.kanban-wrap'); }
  function hit() {
    var el = document.elementFromPoint(x, y);
    var col = el && el.closest ? el.closest('.kanban-col') : null;
    if (col === over) return;
    if (over) over.classList.remove('kanban-over');
    over = col;
    if (over) over.classList.add('kanban-over');
  }
  function clear() {
    clearTimeout(timer); timer = null;
    clearInterval(loop); loop = null;
    if (ghost) ghost.remove();
    ghost = null;
    if (over) over.classList.remove('kanban-over');
    over = null;
    item.classList.remove('kanban-lifted');
    var w = wrapEl(); if (w) w.classList.remove('kanban-dragging');
  }
  function start() {
    var r = item.getBoundingClientRect(), wrap = wrapEl();
    if (!wrap) return;
    dx = x - r.left; dy = y - r.top;
    ghost = item.cloneNode(true);
    ghost.classList.add('kanban-ghost');
    ghost.style.width = r.width + 'px';
    ghost.style.left = r.left + 'px'; ghost.style.top = r.top + 'px';
    document.body.appendChild(ghost);
    item.classList.add('kanban-lifted');
    wrap.classList.add('kanban-dragging');
    if (navigator.vibrate) { try { navigator.vibrate(20); } catch (e) { /* 진동 미지원 */ } }
    loop = setInterval(function() {
      if (!item.isConnected) { clear(); return; } // 끄는 중에 보드가 다시 그려지면 취소
      renderKanbanCols.edgeScroll(wrap, x);
      if (y > window.innerHeight - 90) window.scrollBy(0, 14);
      else if (y < 90) window.scrollBy(0, -14);
      hit();
    }, 30);
  }
  item.addEventListener('touchstart', function(e) {
    clear();
    if (e.touches.length !== 1 || (e.target.closest && e.target.closest('button'))) return;
    sx = x = e.touches[0].clientX; sy = y = e.touches[0].clientY;
    timer = setTimeout(start, 350);
  }, { passive: true });
  item.addEventListener('touchmove', function(e) {
    x = e.touches[0].clientX; y = e.touches[0].clientY;
    if (!ghost) {
      if (Math.abs(x - sx) > 10 || Math.abs(y - sy) > 10) clearTimeout(timer);
      return;
    }
    e.preventDefault();
    ghost.style.left = (x - dx) + 'px'; ghost.style.top = (y - dy) + 'px';
    hit();
  }, { passive: false });
  item.addEventListener('touchend', function(e) {
    if (!ghost) { clear(); return; }
    e.preventDefault(); // 끌기가 끝난 손떼기는 '카드 열기'로 치지 않음
    endedDrag = Date.now();
    hit();
    var target = over ? over.getAttribute('data-stage') : '';
    clear();
    if (target && target !== info.stage) changeStageByName(info.name, target, info.id || undefined);
  });
  item.addEventListener('touchcancel', clear);
  item.addEventListener('contextmenu', function(e) { e.preventDefault(); });
  item.addEventListener('click', function(e) { if (Date.now() - endedDrag < 500) e.stopImmediatePropagation(); }, true);
};

// 2026-12-30(선혜님 - '손현영' 검색이 모두 0명): 글자를 치는 동안 요청이 겹치면 덜 완성된 글자('손현ㅇ')의 답이 늦게 와 완성된 결과를 덮었음
// → 가장 마지막에 입력한 검색의 답만 화면에 반영한다.
function filterPipe(q) {
  var self = /** @type {any} */ (filterPipe);
  var seq = self.seq = (self.seq || 0) + 1;
  loadCustomersAsync(function(all) {
    if (seq !== self.seq) return;
    // 2026-12-10 N-292: 보관(삭제 처리) 고객은 검색에도 나오지 않게 뺌. loadCustomersAsync는 보관 포함 전체를 주고,
    // 기본 화면(renderPipeKanban)만 걸러서 '김명석' 검색 시 보관된 복사 행(382번)이 카드로 한 장 더 떴음.
    all = (all || []).filter(function(c) { return !isSoftDeleted(c); });
    // 2026-12-17 N-357: 기본 화면(renderPipe)과 같은 실장 권한 필터 — 검색 경로만 빠져 있었음(마스터는 전체 그대로)
    all = filterForStaffWithUnassigned(all, currentUser);
    var filtered = q ? all.filter(function(c) { return searchMatch(c, q); }) : all;
    var kw = document.getElementById('kanban-wrap');
    if (!kw) return;
    // 2026-12-28(선혜님 - "검색하면 이렇게 떠" → 자동 이동 승인): 찾은 고객 칸이 화면 밖이면 없는 것처럼 보였음.
    // 검색하면 고객이 있는 첫 칸으로 이동·탭 선택, 검색어를 지우면 검색 전 위치로 돌아감.
    if (q && !renderKanbanCols.beforeSearch) renderKanbanCols.beforeSearch = { left: kw.scrollLeft, picked: renderKanbanCols.picked };
    renderKanbanCols(filtered, kw, { noLimit: !!q });
    if (q) {
      var hit = [].slice.call(kw.querySelectorAll('.kanban-col')).filter(function(c) { return Number(c.getAttribute('data-total')) > 0; })[0];
      if (hit) {
        renderKanbanCols.picked = hit.getAttribute('data-stage');
        renderKanbanCols.scrollToStage(kw, renderKanbanCols.picked);
        renderKanbanCols.markTab(kw);
      }
    } else if (renderKanbanCols.beforeSearch) {
      renderKanbanCols.picked = renderKanbanCols.beforeSearch.picked;
      kw.scrollLeft = renderKanbanCols.scrollLeft = renderKanbanCols.beforeSearch.left;
      renderKanbanCols.beforeSearch = null;
      renderKanbanCols.markTab(kw);
    }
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

