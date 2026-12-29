/* ══════════════════════════════════════════════════
   고객상세 - 소통(알림톡) 탭 렌더링
   ══════════════════════════════════════════════════
   dash-customer-detail.js에서 분리됨 (2026-07-17). */

// 2026-09-11(선혜님 지시 — 트리거감지 1단계): 기존엔 "이 단계면 무조건
// 지금 보낼 것"으로만 판단해서, 방문예약 단계에 들어오자마자 "내일 방문
// 예정" 문구(D-1용)가 실제로는 열흘 뒤 방문인데도 떠버리는 문제가 있었음.
// 오늘 정한 9개 정책 중 시점 계산이 필요한 5개(자동 태그: t01,tA,t04,t11,
// t12)만 이 규칙으로 걸러내고, 나머지 8개(즉시성 항목)는 기존처럼 "단계
// 진입 즉시 할 일"로 그대로 둠. 아직 자동발송 채널이 없어 실제 발송은
// 여전히 사람이 클릭해야 하지만, "지금 진짜 보낼 때가 됐는지"는 이제
// 정확히 계산됨.
function daysBetween(dateStr, now) {
  if (!dateStr) return null;
  var d = new Date(dateStr + 'T00:00:00');
  if (isNaN(d.getTime())) return null;
  var today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((d - today) / 86400000);
}
var TIMED_ALIM_RULES = {
  // 정책: 예약 확인 30분~1시간 후 — 정확한 시각 대신 생성시각(createdAt)으로 판단,
  // 없는 예전 데이터는 판단 불가하니 그냥 즉시 노출(구데이터 호환)
  t01_survey: function(c, sent, now) {
    if (!c.createdAt) return true;
    var created = new Date(c.createdAt);
    if (isNaN(created.getTime())) return true;
    return (now - created) >= 30 * 60 * 1000;
  },
  // 정책: 방문일 D-1, 단 당일/익일 촉박 예약이면 D-1을 기다리지 않고 즉시.
  // 일정이 재조정되면(재예약 등) forDate가 달라져서 자동으로 다시 떠오름 —
  // 별도의 "초기화" 로직 없이 날짜비교 자체로 재예약 케이스가 해결됨.
  tA_visit_dday: function(c, sent, now) {
    var ctx = guessContextVars(c);
    var d = daysBetween(ctx.visitDate, now);
    if (d === null) return false;
    if (sent && sent.forDate === ctx.visitDate) return false;
    return d <= 1;
  },
  // 2026-09-16: t04_followup(팔로업), t12_repeat_purchase(재구매유도)는
  // 카카오 검수 반려("요청하지 않은 리마인드/구매유도는 광고성")로 알림톡
  // 자체를 제거함(dash-customer-detail.js ALIM_META/STAGE_ALIM 참고).
  t11_after_install: function(c, sent, now) {
    var d = daysBetween(c.installDate, now);
    return d !== null && d <= -3;
  }
};
function isAlimDueNow(key, c, sent, now) {
  var rule = TIMED_ALIM_RULES[key];
  if (!rule) return !sent; // 즉시성 8개 항목은 기존 방식 그대로
  return rule(c, sent, now);
}

// 2026-09-14(선혜님 지적 - "정보 탭이랑 소통 탭이 서로 다른 개수를
// 보여줌": 시험고 고객 실제 캡처로 발견): "지금 할 일" 판단이 두 곳
// (renderDetailTodoSection/renderAlimSection)에 따로따로 구현돼 있었고,
// 소통 탭만 isAlimDueNow(D-1 등 시점 계산)를 쓰고 정보 탭은 그냥
// "이 단계면 무조건 할 일"로 단순 판단해서 서로 다른 개수가 나왔음.
// 발송이력(sentMap) 조회 로직을 공용 함수로 빼서 두 곳이 똑같은 기준을
// 쓰도록 통일.
function getAlimSentMap(c) {
  var logs = [];
  try { logs = JSON.parse(localStorage.getItem('dah_kakao_log')||'[]'); } catch(e){}
  var sentMap = {};
  logs.forEach(function(l){ var match = l.custId ? (l.custId === c.id) : (l.name===c.clientName); if (match) sentMap[l.type]=l; });
  return sentMap;
}
// 2026-09-14: 위 두 탭이 똑같이 쓸 수 있도록, "지금 진짜 보낼 때가 된"
// 키 목록(트리거감지 적용됨)을 만들어주는 공용 함수.
function getDueAlimKeys(c) {
  var recommendedKeys = STAGE_ALIM[c.stage] || [];
  // 2026-12-20(N-393): 배송 전용(실측·시공 없음) 고객에게는 일정확정·방문 전날(실측·시공 안내) 알림톡을 '지금 할 일'로 올리지 않음(배송 안내 문구는 카카오 심사 뒤 추가 예정, docs/DELIVERY_ONLY_FLOW.md)
  if (typeof isDeliveryOnlyCustomer === 'function' && isDeliveryOnlyCustomer(c)) {
    recommendedKeys = recommendedKeys.filter(function(k){ return k !== 'tB_schedule_confirm' && k !== 'tA_visit_dday'; });
  }
  var sentMap = getAlimSentMap(c);
  var now = new Date();
  return recommendedKeys.filter(function(k){ return isAlimDueNow(k, c, sentMap[k], now); });
}

// 2026-09-24(선혜님 - "카카오 등록 전에 한번 더 파자"로 발견): 발송여부
// (dah_kakao_log)가 오직 이 기기의 로컬저장소에만 있어서, 마스터가 PC에서
// 보낸 걸 오지은 실장이 본인 폰에서 보면 "아직 안 보냄"으로 보여 같은
// 고객에게 중복으로 보낼 위험이 있었음(결제탭/발주탭과 같은 계열).
// logEvent('alimtalk_send', ...)가 이미 analytics_events에 서버 기록을
// 남기고 있는데, 읽는 쪽(getAlimSentMap)이 로컬만 보고 있었던 것 -
// "쓰기는 서버로 가는데 읽기는 로컬만 보는" 비대칭. 로컬에 없는 걸
// 서버에서 찾으면 로컬에 합치고 다시 그려줌.
function refreshAlimSentMapFromServer(c, onNewFound) {
  if (!c.id || typeof sbXHR !== 'function') return;
  sbXHR('GET', 'analytics_events?event_type=eq.alimtalk_send&event_detail->>customerId=eq.' + encodeURIComponent(c.id) + '&select=event_detail,created_at&order=created_at.desc&limit=50', null, function(err, rows) {
    // 2026-09-24(선혜님 - "직접 확인한거야?? 누락이 없니??" - JSONB 필터
    // 문법(event_detail->>customerId)이 이 환경에선 실제 네트워크로 직접
    // 검증 못 했음을 인정한 뒤 추가): 혹시 이 문법이 실제 서버에서 거부
    // 되면(400 등), 지금처럼 err만 보고 조용히 return하면 아무도 모르게
    // 이 안전장치 자체가 계속 무력화됨 - 오늘 만든 에러 감시망에 명시적
    //으로 남겨서, 문제가 있으면 내일 오류 메일에 반드시 뜨게 함.
    if (err) {
      if (typeof reportClientError === 'function') reportClientError('알림톡 발송이력 서버조회 실패(문법오류 가능성)', null, { customerId: c.id, err: err });
      return;
    }
    if (!Array.isArray(rows) || rows.length === 0) return;
    try {
      var logs = JSON.parse(localStorage.getItem('dah_kakao_log') || '[]');
      var existingTypes = {};
      logs.forEach(function(l) { if (l.custId === c.id) existingTypes[l.type] = true; });
      var addedAny = false;
      rows.forEach(function(r) {
        var t = r.event_detail && r.event_detail.type;
        if (!t || existingTypes[t]) return;
        var meta = ALIM_META[t];
        var d = new Date(r.created_at);
        logs.unshift({
          name: c.clientName, custId: c.id, type: t,
          label: meta ? meta.label : t,
          date: (d.getMonth() + 1) + '월 ' + d.getDate() + '일',
          time: d.toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' }),
          method: meta ? meta.tag : ''
        });
        existingTypes[t] = true;
        addedAny = true;
      });
      if (addedAny) {
        localStorage.setItem('dah_kakao_log', JSON.stringify(logs.slice(0, 200)));
        if (typeof onNewFound === 'function') onNewFound();
      }
    } catch (e) {}
  });
}

function renderAlimSection(c, alimBody) {
  // 2026-12-27(선혜님 승인): 결제·AS 탭과 같은 카드 모양. 고른 단계의 알림만 카드로 보여주고,
  // 다른 단계는 '다른 단계 보기', 전체는 맨 아래 '전체 이력 보기' 뒤에 둠.
  var alimSec = div('', []);
  alimSec.className = 'alim-sec';

  var sentMap = getAlimSentMap(c);
  refreshAlimSentMapFromServer(c, function() {
    if (currentDetailId === c.id && typeof renderAlimSection === 'function') renderAlimSection(c, alimBody);
  });

  var categories = [
    ['방문예약', STAGE_ALIM.방문예약], ['상담', STAGE_ALIM.상담], ['가견적', STAGE_ALIM.가견적],
    ['선금결제', STAGE_ALIM.선금결제], ['실측준비중', STAGE_ALIM.실측준비중], ['확정견적', STAGE_ALIM.확정견적],
    ['잔금결제', STAGE_ALIM.잔금결제], ['시공준비중', STAGE_ALIM.시공준비중], ['시공완료', STAGE_ALIM.시공완료],
    // 2026-08-29: v3 재작성 시 추가 — 특정 단계에 속하지 않는 취소/노쇼/재고/AS 문구 모음
    ['취소·기타', OTHER_ALIM_KEYS]
  ];
  function stageLabel(name) { return name === '취소·기타' ? name : getDisplayStageLabel(c, name); }
  var current = categories.filter(function(cat){ return cat[0] === c.stage; })[0] || categories[0];

  // 버튼 안 글씨는 span(자동 시험이 '발송' span 을 찾음). 보낸 적 있으면 재확인 후 발송.
  function sendButton(key) {
    var sent = sentMap[key];
    var btn = el('button', {type:'button', class: sent ? 'alim-btn' : 'alim-btn is-dark'});
    btn.appendChild(el('span', {text: sent ? '재발송' : '발송'}));
    btn.addEventListener('click', function(){ if (!sent || confirm('재발송할까요?')) sendAlimtalk(key); });
    return btn;
  }
  function metaText(meta) {
    var m = /^(\d+)\.\s*(.*)$/.exec(meta.label);
    return { title: m ? m[2] : meta.label, sub: (m ? m[1] + '번 · ' : '') + meta.tag };
  }
  function makeCard(key) {
    var meta = ALIM_META[key]; if (!meta) return null;
    var sent = sentMap[key], t = metaText(meta);
    var head = div('', [
      el('b', {class: 'pay-chip ' + (sent ? 'pay-chip-done' : 'as-chip-done'), text: sent ? '✓ 보냄' : '안 보냄'}),
      el('span', {text: sent ? sent.date + ' ' + sent.time : ''})
    ]);
    head.className = 'money-head';
    var card = div('', [head,
      el('div', {class:'alim-title', text:t.title}),
      el('div', {class:'alim-meta', text:t.sub}),
      sendButton(key)
    ]);
    card.className = 'money-card';
    return card;
  }

  var stageTitle = el('b', {class:'alim-stage-name'});
  var stageNow = el('span');
  var stageHead = div('', [stageTitle, stageNow]);
  stageHead.className = 'money-head';
  var pickOpen = el('button', {type:'button', class:'alim-btn alim-pickopen', text:'다른 단계 보기'});
  var pick = div('display:none', []);
  pick.className = 'alim-pick';
  var cards = div('', []);
  var picks = categories.map(function(cat) {
    var b = el('button', {type:'button', class:'alim-btn', text:stageLabel(cat[0])});
    b.addEventListener('click', function(){ select(cat); setPick(false); });
    pick.appendChild(b);
    return b;
  });
  function setPick(open) {
    pick.style.display = open ? 'grid' : 'none';
    pickOpen.textContent = open ? '닫기' : '다른 단계 보기';
  }
  function select(cat) {
    stageTitle.textContent = stageLabel(cat[0]) + (cat[0] === '취소·기타' ? '' : ' 단계');
    stageNow.textContent = cat[0] === c.stage ? '지금 단계' : '';
    picks.forEach(function(b, i){ b.classList.toggle('is-on', categories[i] === cat); });
    cards.textContent = '';
    (cat[1] || []).forEach(function(k){ var card = makeCard(k); if (card) cards.appendChild(card); });
  }
  pickOpen.addEventListener('click', function(){ setPick(pick.style.display === 'none'); });
  var stageCard = div('', [stageHead, pickOpen, pick]);
  stageCard.className = 'money-card';
  select(current);

  // ── 전체 이력(단계별) — 평소엔 버튼 한 줄 ──
  var stageListWrap = div('display:none', []);
  categories.forEach(function(cat) {
    var keys = cat[1] || [];
    var sentCount = keys.filter(function(k){ return sentMap[k]; }).length;
    var more = el('span', {text:'보기'});
    var header = div('', [span('', stageLabel(cat[0]) + ' (발송 ' + sentCount + '/' + keys.length + ')'), more]);
    header.className = 'alim-hist-head';
    var body = div('display:none', []);
    keys.forEach(function(k){
      var meta = ALIM_META[k]; if (!meta) return;
      var sent = sentMap[k], t = metaText(meta);
      var info = div('', [el('b', {text:t.title}), el('div', {text:t.sub + (sent ? ' · ' + sent.date + ' ' + sent.time + ' 발송됨' : '')})]);
      info.className = 'money-row-text';
      var row = div('', [info, sendButton(k)]);
      row.className = 'money-row alim-hist-row';
      body.appendChild(row);
    });
    header.addEventListener('click', function(){
      var open = body.style.display === 'none';
      body.style.display = open ? 'block' : 'none';
      more.textContent = open ? '닫기' : '보기';
    });
    stageListWrap.appendChild(header);
    stageListWrap.appendChild(body);
  });
  stageListWrap.className = 'money-card alim-hist';
  var masterToggle = div('', [span('', '전체 이력 보기'), span('', '')]);
  masterToggle.className = 'alim-btn alim-master';
  masterToggle.setAttribute('role', 'button');
  masterToggle.tabIndex = 0;
  function toggleAll() { stageListWrap.style.display = stageListWrap.style.display === 'none' ? 'block' : 'none'; }
  masterToggle.addEventListener('click', toggleAll);
  masterToggle.addEventListener('keydown', function(e){ if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleAll(); } });

  alimSec.appendChild(stageCard);
  alimSec.appendChild(cards);
  alimSec.appendChild(div('', [masterToggle, stageListWrap]));

  if (alimBody) {
    // 서버 이력을 새로 받아 다시 그릴 때 화면이 두 벌 생기지 않게, 앞서 그린 것은 지움
    var old = alimBody.querySelector('.alim-sec');
    if (old) old.remove();
    alimBody.appendChild(alimSec);
  }
}

// ── 아래부터는 dash-customer-detail.js에서 이동됨 (2026-07-19, 파일명과 책임 일치시키기 위함) ──
// 2026-09-11: 13개 통합안 반영. A(방문전날)/B(일정확정)/C(결제안내)/D(취소안내)는
// 옛 여러 문구를 하나로 합친 대신 상황별 변수(#{방문유형} 등)가 생겼음. 아직
// 트리거감지 함수가 없어서(다음 단계) 지금은 고객의 현재 단계(c.stage)로 최선의
// 기본값을 추정해서 채워두고, 발송 전 미리보기에서 사람이 확인·수정할 수 있게 함
// — 자동추정이 틀려도 발송 사고로 이어지지 않도록 항상 사람 확인을 거치는 구조.
function guessContextVars(c) {
  var stage = c.stage || '';
  var visitType, visitDate, scheduleType, scheduleDate, amountType, amount, refundNote;

  if (['시공준비중','시공완료'].indexOf(stage) >= 0) { visitType = '시공'; visitDate = c.installDate; }
  else if (['선금결제','실측준비중'].indexOf(stage) >= 0) { visitType = '실측'; visitDate = c.measureDate; }
  else { visitType = '쇼룸'; visitDate = c.date; }

  if (['잔금결제','시공준비중'].indexOf(stage) >= 0) { scheduleType = '시공'; scheduleDate = c.installDate; }
  else { scheduleType = '실측'; scheduleDate = c.measureDate; }

  if (['확정견적','잔금결제','시공준비중'].indexOf(stage) >= 0) {
    amountType = '잔금';
    var estPayForAlim = (typeof getLatestEstPay === 'function') ? getLatestEstPay(c) : c;
    // 2026-10-20: 받은 돈(선금+잔금+추가 결제, 모든 견적서)을 빼서 '지금 남은 금액'으로 안내.
    // 받은 기록이 전혀 없을 때만 예전 계산(총액-선금) 사용. 0원이면 청구할 잔금 없음 - 미리보기에서 사람이 확인.
    var recvAll = (typeof getReceivedAmount === 'function') ? getReceivedAmount(c) : 0;
    var priceAll = Number(c.price) || Number(estPayForAlim.price) || 0;
    if (recvAll > 0 && priceAll > 0) amount = Math.max(priceAll - recvAll, 0);
    else amount = Math.max((Number(estPayForAlim.price)||0) - (Number(estPayForAlim.depositAmount)||0), 0) || estPayForAlim.balanceAmount;
  } else {
    amountType = '계약금';
    amount = (typeof getLatestEstPay === 'function') ? getLatestEstPay(c).depositAmount : c.depositAmount;
  }

  // 2026-12-20(N-393): 배송 전용은 '실측 수수료 10만원' 안내를 붙이지 않음(실측이 없는 주문)
  var _deliv = (typeof isDeliveryOnlyCustomer === 'function') && isDeliveryOnlyCustomer(c);
  refundNote = (!_deliv && ['실측준비중','확정견적','잔금결제','시공준비중','시공완료'].indexOf(stage) >= 0 && c.measureDate)
    ? '실측 진행 후 취소의 경우 실측 수수료 10만원을 제외한 금액을 환불해드려요.'
    : '계약금 전액을 환불해드릴게요.';

  return { visitType: visitType, visitDate: visitDate, scheduleType: scheduleType, scheduleDate: scheduleDate, amountType: amountType, amount: amount, refundNote: refundNote };
}

function fillAlimTemplate(tpl, c) {
  var fmt = function(n) { return (Number(n) || 0).toLocaleString('ko-KR'); };
  var ctx = guessContextVars(c || {});
  var map = {
    '고객명': c.clientName || '',
    '방문일시': c.date || '미정',
    '방문유형': ctx.visitType,
    '일정': ctx.visitDate || ctx.scheduleDate || '미정',
    '일정유형': ctx.scheduleType,
    '금액유형': ctx.amountType,
    '금액': fmt(ctx.amount),
    '공간': c.space ? (c.space + ' ') : '',
    '환불안내': ctx.refundNote,
    // 2026-09-14: 문구/버튼 둘 다 "https://#{결제링크}"로 통일했으므로,
    // 실제 저장된 값(보통 https://로 시작하는 완전한 링크)에서 그 접두어를
    // 떼고 채워야 "https://https://..."로 겹치지 않음.
    '결제링크': c.paymentLink ? c.paymentLink.replace(/^https?:\/\//, '') : '(결제링크 미등록 — 고객상세에서 먼저 입력해주세요)',
    '견적번호': c.estimateId || ''
  };
  var filled = (tpl || '').replace(/#\{([^}]+)\}/g, function(_, key) {
    return (key in map) ? map[key] : ('#{' + key + '}');
  });
  // #{공간}처럼 빈 값이 될 수 있는 변수가 문장 중간에 있으면 공백이 두 번
  // 겹치는 경우가 생김(예: "님,  상담") — 줄 단위로 중복 공백만 정리
  return filled.split('\n').map(function(line) { return line.replace(/ {2,}/g, ' '); }).join('\n');
}

// 2026-09-14(선혜님 지시 - "4,7번은 견적서 링크가 필요한데 설계했어?"):
// 4번(가견적)/7번(확정견적)은 고객마다 "지금 어느 견적을 봐야 하는지"가
// 고정값이 아니라 그 순간 최신 견적을 DB에서 찾아야 함(같은 고객이
// 재구매로 여러 번 견적을 만들 수 있어서, "최근 것"이 매번 바뀜) - 이력
// 탭에서 쓰던 것과 동일한 조회 패턴(client_id로 최신 1건) 재사용.
var ESTIMATE_LINK_KEYS = ['t03_estimate', 't07_final_estimate'];
function sendAlimtalk(key) {
  var arr = loadCustomers();
  var c = findCurrentDetailCustomer(arr);
  if (!c) return;
  var meta = ALIM_META[key]; if (!meta) return;
  if (ESTIMATE_LINK_KEYS.indexOf(key) === -1 || !c.id) {
    var initialMsg = fillAlimTemplate(meta.template, c);
    _openAlimtalkPreview(meta, key, c, initialMsg);
    return;
  }
  sbXHR('GET', 'estimates?client_id=eq.' + encodeURIComponent(c.id) + '&order=created_at.desc&limit=1&select=id,updated_at', null, function(err, rows) {
    var found = (!err && rows && rows[0]) ? rows[0] : null;
    var withEstId = Object.assign({}, c, { estimateId: found ? found.id : '' });
    if (!found) {
      showToast('아직 저장된 견적서가 없어요 — 링크 없이 발송돼요');
    } else {
      // 2026-09-14(선혜님 지적 - "실장님이 견적서 저장 전에 버튼부터 누르면?"):
      // 재구매 고객은 예전 견적이 이미 있어서, 오늘 상담한 새 견적을 아직
      // 저장 안 한 채로 이 버튼을 누르면 "예전 견적"이 조용히 링크로
      // 나갈 위험이 있었음(신규 고객은 아예 없다고 뜨니 안전, 재구매만 위험).
      // 강제로 막지는 않되(때로는 예전 견적을 다시 보내는 게 맞을 수도
      // 있어서), 오늘 저장된 게 아니면 미리보기에 눈에 띄게 경고를 남겨
      // 발송 직전에 사람이 판단할 수 있게 함.
      var updatedDateStr = (found.updated_at || '').slice(0, 10);
      var todayStr2 = new Date().toISOString().slice(0, 10);
      if (updatedDateStr && updatedDateStr !== todayStr2) {
        withEstId._estimateStaleWarning = '⚠️ 이 링크가 가리키는 견적서는 ' + updatedDateStr + '에 저장된 거예요. 오늘 새로 만든 견적이 아직 저장 안 됐다면, 먼저 저장부터 해주세요.';
      }
    }
    var initialMsg = fillAlimTemplate(meta.template, withEstId);
    _openAlimtalkPreview(meta, key, withEstId, initialMsg);
  });
}

// 알림톡 발송 전 미리보기+수정 모달 — "제목만 보고 바로 발송확인" 대신 실제 내용을 보여주고 고칠 수 있게 함
function _openAlimtalkPreview(meta, key, c, initialMsg) {
  var existing = document.getElementById('alimtalk-preview-overlay');
  if (existing) existing.remove();
  var overlay = document.createElement('div');
  overlay.id = 'alimtalk-preview-overlay';
  overlay.className = 'dp-ov';
  var box = document.createElement('div');
  box.className = 'dp-box';
  box.style.paddingTop = '20px';
  var headParts = (meta.tag + ' · ' + meta.desc).split(' · ').filter(function(p, i, a){ return a.indexOf(p) === i; });
  box.innerHTML =
    '<div class="dp-dark"><div class="dp-dark-label">' + escHtml(headParts.join(' · ')) + '</div><div class="dp-dark-name">' + escHtml(meta.label) + '</div></div>' +
    (meta.button ? '<div class="dp-info">딜러사 등록 시 버튼: ' + escHtml(meta.button) + '</div>' : '') +
    (c._estimateStaleWarning ? '<div class="dp-info" style="color:#B3261E;background:#FBEAE7;font-weight:500">' + dahIconHtml('warn') + escHtml(c._estimateStaleWarning.replace(/^⚠️\s*/, '')) + '</div>' : '') +
    '<textarea id="alimtalk-msg-textarea" class="dp-text" style="min-height:240px"></textarea>' +
    '<div class="dp-foot">' +
      '<button type="button" id="alimtalk-cancel-btn" class="dp-btn is-grow">취소</button>' +
      '<button type="button" id="alimtalk-send-btn" class="dp-btn is-lime is-grow">복사하기</button>' +
    '</div>';
  overlay.appendChild(box);
  document.body.appendChild(overlay);
  var textarea = document.getElementById('alimtalk-msg-textarea');
  textarea.value = initialMsg;
  textarea.scrollTop = 0; // 처음부터 읽히게(자동 커서 이동 없음 - 휴대폰 자판이 창을 가리지 않게)
  document.getElementById('alimtalk-cancel-btn').addEventListener('click', function(){ overlay.remove(); });
  document.getElementById('alimtalk-send-btn').addEventListener('click', function(){
    var finalMsg = textarea.value;
    overlay.remove();
    try {
      var logs = JSON.parse(localStorage.getItem('dah_kakao_log')||'[]');
      var now = new Date();
      var ctxForLog = (typeof guessContextVars === 'function') ? guessContextVars(c) : {};
      logs.unshift({
        name: c.clientName,
        custId: c.id || null,
        type: key,
        label: meta.label,
        date: (now.getMonth()+1)+'월 '+now.getDate()+'일',
        time: now.toLocaleTimeString('ko-KR',{hour:'2-digit',minute:'2-digit'}),
        method: meta.tag,
        message: finalMsg,
        forDate: key === 'tA_visit_dday' ? ctxForLog.visitDate : (key === 'tB_schedule_confirm' ? ctxForLog.scheduleDate : undefined)
      });
      localStorage.setItem('dah_kakao_log', JSON.stringify(logs.slice(0,200)));
    } catch(e){}
    if (typeof logEvent === 'function') logEvent('alimtalk_send', { type: key, label: meta.label, customerId: c.id, customerName: c.clientName });
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(finalMsg).then(function(){ showToast('['+meta.label+'] 메시지가 복사됐어요 — 카카오톡에 붙여넣기 하세요'); });
      }
    } catch(e){}
    closeDetail(); openDetail(c.clientName, c.id);
  });
}

// 2026-08-05: 여기 있던 copyKakao()/KAKAO_LABELS는 어디서도 호출되지 않는
// 죽은 코드였음(감사 중 발견, 제거함) — sendAlimtalk()/ALIM_META 체계로 이미 대체됨.

function renderKakaoLog() {
  var logEl = document.getElementById('kakao-log'); if (!logEl) return;
  try {
    // 2026-08-05: 이름으로만 매칭하던 버그 수정 — sentMap과 동일한 방식(id우선, 레거시는 이름폴백)
    var logs = JSON.parse(localStorage.getItem('dah_kakao_log') || '[]').filter(function(l) {
      return l.custId ? (l.custId === currentDetailId) : (l.name === currentDetailName);
    });
    if (logs.length === 0) { logEl.textContent = '발송 이력 없음'; return; }
    logEl.innerHTML = '';
    logs.slice(0,3).forEach(function(l) {
      var methodBadge = l.method === '알림톡' ? ' [알림톡]' : ' [복사]';
      logEl.appendChild(div('font-size:12px;color:var(--dark);padding:3px 0;border-bottom:1px solid var(--border)', [span('', l.date + ' ' + l.time + ' — ' + l.type + methodBadge)]));
    });
  } catch(e) {}
}
