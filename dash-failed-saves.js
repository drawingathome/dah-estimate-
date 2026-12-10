/* ══════════════════════════════════════════════════
   DAH 대시보드 — 저장 실패 백업 확인/복구 화면
   ══════════════════════════════════════════════════
   2026-09-11(선혜님 - client_error_logs 알림 메일 보고 "그럼 아무 문제가
   없다고??"로 발견): 고객/견적 저장이 "권한문제 또는 동시저장충돌"로
   실패하면 내용을 localStorage(dah_failed_customer_saves, dah_failed_saves)에
   백업만 해두고, 그걸 사람이 실제로 확인/복구할 수 있는 화면이 어디에도
   없었음 - "백업됐다"는 문구만 있고 실제로는 조용히 쌓이기만 하는 상태.
   홈 화면에 눈에 띄는 배너를 띄우고, 클릭하면 각 건을 보고 그대로 다시
   저장하거나(강제 재시도) 확인 후 지울 수 있게 함. */

function getFailedSaveEntries() {
  var custEntries = [], estEntries = [];
  try { custEntries = JSON.parse(localStorage.getItem('dah_failed_customer_saves') || '[]'); } catch (e) {}
  try { estEntries = JSON.parse(localStorage.getItem('dah_failed_saves') || '[]'); } catch (e) {}
  // N-279(독립 검수): 저장값이 배열이 아니거나 null 칸이 있어도 화면·대조가 멈추지 않게 걸러냄
  if (!Array.isArray(custEntries)) custEntries = [];
  if (!Array.isArray(estEntries)) estEntries = [];
  custEntries = custEntries.filter(function (e) { return e && typeof e === 'object'; });
  estEntries = estEntries.filter(function (e) { return e && typeof e === 'object'; });
  var merged = [];
  custEntries.forEach(function (e) {
    merged.push({
      type: 'customer', savedAt: e.savedAt, reason: e.reason, customerId: e.customerId, lockUpdatedAt: e.lockUpdatedAt || '',
      payload: e.payload,
      label: (e.payload && (e.payload.client_name || e.payload.clientName)) || ('고객 #' + e.customerId)
    });
  });
  estEntries.forEach(function (e) {
    merged.push({
      type: 'estimate', savedAt: e.savedAt, reason: e.reason, estDbId: e.editingEstDbId, lockUpdatedAt: e.lockUpdatedAt || '',
      payload: e.payload,
      label: (e.payload && (e.payload.customer_name || e.payload.customerName)) || ('견적서 ' + String(e.editingEstDbId || '').slice(0, 8))
    });
  });
  merged.sort(function (a, b) { return new Date(b.savedAt) - new Date(a.savedAt); });
  return merged;
}

function removeFailedSaveEntry(type, savedAt) {
  var key = type === 'customer' ? 'dah_failed_customer_saves' : 'dah_failed_saves';
  var arr = [];
  try { arr = JSON.parse(localStorage.getItem(key) || '[]'); } catch (e) {}
  arr = arr.filter(function (e) { return e.savedAt !== savedAt; });
  localStorage.setItem(key, JSON.stringify(arr));
}

// 2026-12-09(N-275 3단계): 저장 실패 백업이 '이미 낡았는지'를 서버와 대조해 스스로 판정함(공용 정리 함수).
// 판정 규칙(안전한 쪽으로만 기운다):
//  · 서버 행의 updated_at 이 백업의 lockUpdatedAt 보다 '확실히 나중'  → 백업 이후 누가 이미 저장함 → 지우지 않고 '보관함'(dah_failed*_archive)으로 옮김
//  · 같음 → 서버가 그대로이므로 백업 내용은 아직 반영 안 된 것 → 그대로 둠(경고 유지)
//  · 서버 조회 실패 / 행 없음 / 버전 표시 없음 / 날짜 해석 불가 / 새 고객(번호 없음) → '판정불가'로 그대로 둠(절대 옮기지도 지우지도 않음)
// 날짜는 서버가 준 두 값(백업 때 적어 둔 서버 값 vs 지금 서버 값)끼리만 Date.parse 로 비교함 — 이 기기 시계는 쓰지 않음.
// 보관함에 먼저 쓰고 성공했을 때만 원래 목록에서 뺌(쓰기 실패 시 원본 유지).
function judgeFailedSaveEntry(entry, serverUpdatedAt) {
  if (!entry || !entry.lockUpdatedAt) return 'unknown';
  if (!serverUpdatedAt) return 'unknown';
  var a = Date.parse(String(entry.lockUpdatedAt)), b = Date.parse(String(serverUpdatedAt));
  if (isNaN(a) || isNaN(b)) return 'unknown';
  return b > a ? 'stale' : 'pending';
}

// N-279(독립 검수 반영): ①같은 savedAt 기록이 여럿이면 전부 보관(하나만 옮기고 전부 지우던 문제) ②이미 보관된 같은 기록은 또 쌓지 않음 ③보관함 상한(ARCHIVE_MAX)에 닿으면 보관하지 않고 원본을 그대로 둠(오래된 것을 지워 자리를 만들지 않음)
var FAILED_SAVE_ARCHIVE_MAX = 100;
function archiveFailedSaveEntry(type, savedAt, meta) {
  var key = type === 'customer' ? 'dah_failed_customer_saves' : 'dah_failed_saves';
  var akey = key + '_archive';
  try {
    var arr = JSON.parse(localStorage.getItem(key) || '[]');
    if (!Array.isArray(arr)) return false;
    var hits = arr.filter(function (e) { return e && e.savedAt === savedAt; });
    if (!hits.length) return false;
    var arch = [];
    try { arch = JSON.parse(localStorage.getItem(akey) || '[]'); } catch (e2) {}
    if (!Array.isArray(arch)) return false;
    var added = 0;
    hits.forEach(function (hit) {
      var sig = JSON.stringify(hit);
      var dup = arch.some(function (a) { var c = {}; Object.keys(a).forEach(function (k) { if (k !== 'archivedAt' && k !== 'archiveReason' && k !== 'serverUpdatedAt') c[k] = a[k]; }); return JSON.stringify(c) === sig; });
      if (dup) return;
      var copy = {}; Object.keys(hit).forEach(function (k) { copy[k] = hit[k]; });
      copy.archivedAt = new Date().toISOString();
      copy.archiveReason = '서버에 더 새로운 저장이 있어 보관(이 기기 내용이 서버에 없을 수도 있어요)';
      copy.serverUpdatedAt = meta && meta.serverUpdatedAt || '';
      arch.push(copy); added++;
    });
    if (arch.length > FAILED_SAVE_ARCHIVE_MAX) return false;
    localStorage.setItem(akey, JSON.stringify(arch));
    localStorage.setItem(key, JSON.stringify(arr.filter(function (e) { return !(e && e.savedAt === savedAt); })));
    return true;
  } catch (e) { return false; }
}

// 2026-12-09(N-275 5단계): 건별 판정 결과를 이 화면이 열려 있는 동안만 기억함(저장하지 않음). 'pending'=서버가 백업과 같은 버전 그대로(=백업이 아직 서버에 없음) → 빨강, 그 외·판정 전은 'unknown' → 노랑.
var _failedSaveVerdicts = {};
function failedSaveVerdictOf(entry) { return _failedSaveVerdicts[entry.type + '|' + entry.savedAt] || 'unknown'; }
var _failedSaveReconcileRunning = false;
var _failedSaveReconcileLastAt = 0;
// N-279(독립 검수 반영): ①예외가 나도 '실행 중' 표시가 풀리게 함 ②서버 응답이 15초 안에 안 오면 그 건은 판정불가로 넘어감 ③홈 화면이 자주 다시 그려져도 60초 안에는 다시 조회하지 않음(서버 부담)
function reconcileFailedSaves(done) {
  var result = { archived: 0, pending: 0, unknown: 0 };
  if (_failedSaveReconcileRunning) { if (done) done(null); return; }
  var nowMs = Date.now();
  if (_failedSaveReconcileLastAt && nowMs - _failedSaveReconcileLastAt < 60000) { if (done) done(null); return; }
  _failedSaveReconcileRunning = true;
  _failedSaveReconcileLastAt = nowMs;
  var list = [];
  try { list = getFailedSaveEntries(); } catch (eList) { list = []; }
  var i = 0, finished = false;
  function finish() { if (finished) return; finished = true; _failedSaveReconcileRunning = false; if (done) { try { done(result); } catch (eDone) {} } }
  function next() {
    if (i >= list.length) { finish(); return; }
    var entry = list[i++];
    var called = false, timer = null;
    function step(fn) {
      if (called) return; called = true;
      if (timer && typeof clearTimeout === 'function') clearTimeout(timer);
      try { fn(); } catch (eStep) { result.unknown++; }
      next();
    }
    try {
      var id = entry.type === 'customer' ? entry.customerId : entry.estDbId;
      if (!id || !entry.lockUpdatedAt) { result.unknown++; next(); return; }
      var table = entry.type === 'customer' ? 'customers' : 'estimates';
      if (typeof setTimeout === 'function') timer = setTimeout(function () { step(function () { result.unknown++; }); }, 15000);
      sbXHR('GET', table + '?id=eq.' + encodeURIComponent(id) + '&select=id,updated_at', null, function (err, rows) {
        step(function () {
          var serverAt = (!err && rows && rows[0]) ? rows[0].updated_at : '';
          var verdict = judgeFailedSaveEntry(entry, serverAt);
          _failedSaveVerdicts[entry.type + '|' + entry.savedAt] = verdict;
          if (verdict === 'stale') {
            if (archiveFailedSaveEntry(entry.type, entry.savedAt, { serverUpdatedAt: serverAt })) result.archived++; else result.unknown++;
          } else if (verdict === 'pending') result.pending++;
          else result.unknown++;
        });
      });
    } catch (eEntry) {
      if (!called) { called = true; if (timer && typeof clearTimeout === 'function') clearTimeout(timer); result.unknown++; next(); }
    }
  }
  next();
}

// 2026-12-09(N-275 6단계): 보관함 정리(만료). 검수 지적(N-279)대로 '서버가 더 새롭다'만으로는 지우지 않음.
// 지우는 조건은 전부 충족할 때만: ①보관 후 30일 이상 지남(보관 시각이 미래·10년 초과로 이상하면 건드리지 않음) ②서버에서 그 행을 지금 다시 읽는 데 성공 ③백업 내용(payload)의 모든 항목이 서버의 지금 값과 완전히 같음(= 내용이 이미 서버에 있음).
// 하나라도 다르면(서버가 더 새롭게 바뀌어 달라진 경우 포함) 지우지 않고 계속 보관 — 내용이 서버에 있는지 확인이 안 되는 것은 사람이 판단할 일. 조회 실패·행 없음·빈 백업도 보관.
// 기기 시계가 틀려도 ③이 막아 줌(시계 때문에 일찍 만료돼도 서버에 이미 있는 내용만 지워짐).
var FAILED_SAVE_ARCHIVE_TTL_MS = 30 * 24 * 3600 * 1000;
var _failedSaveExpireRan = false;
function failedSaveStable(v) {
  if (v === null || v === undefined) return 'null';
  if (Array.isArray(v)) return '[' + v.map(failedSaveStable).join(',') + ']';
  if (typeof v === 'object') return '{' + Object.keys(v).sort().map(function (k) { return JSON.stringify(k) + ':' + failedSaveStable(v[k]); }).join(',') + '}';
  return JSON.stringify(String(v));
}
// 백업 내용이 서버 행에 전부 들어 있으면 true(비어 있으면 false)
function failedSavePayloadReflected(payload, row) {
  if (!payload || typeof payload !== 'object' || !row) return false;
  var keys = Object.keys(payload);
  if (!keys.length) return false;
  for (var i = 0; i < keys.length; i++) {
    var k = keys[i];
    var a = payload[k], b = row[k];
    var same = (a !== null && typeof a === 'object') || (b !== null && b !== undefined && typeof b === 'object')
      ? failedSaveStable(a) === failedSaveStable(b)
      : String(a == null ? '' : a) === String(b == null ? '' : b);
    if (!same) return false;
  }
  return true;
}
function failedSaveArchiveExpirable(entry, nowMs) {
  var t = Date.parse(String(entry && entry.archivedAt));
  if (isNaN(t)) return false;
  var age = nowMs - t;
  return age >= FAILED_SAVE_ARCHIVE_TTL_MS && age < 3650 * 24 * 3600 * 1000;
}
// N-279b(6단계 검수 반영): 지울 때 '검증한 바로 그 한 건'만 지움 — 보관 시각·저장 시각·내용(payload)이 모두 같은 건이 정확히 1건일 때만. 1건이 아니면 아무것도 지우지 않음.
function _failedSaveArchiveMatches(arr, e) {
  var sig = failedSaveStable(e.payload);
  return arr.filter(function (x) { return x && x.savedAt === e.savedAt && x.archivedAt === e.archivedAt && failedSaveStable(x.payload) === sig; });
}
function removeArchivedFailedSave(type, entry) {
  var akey = type === 'customer' ? 'dah_failed_customer_saves_archive' : 'dah_failed_saves_archive';
  try {
    var arr = JSON.parse(localStorage.getItem(akey) || '[]');
    if (!Array.isArray(arr)) return false;
    var m = _failedSaveArchiveMatches(arr, entry);
    if (m.length !== 1) return false;
    var out = arr.filter(function (x) { return x !== m[0]; });
    localStorage.setItem(akey, JSON.stringify(out));
    return true;
  } catch (e) { return false; }
}
// 서버와 비교했지만 지울 수 없었던 건에 '확인한 시각'을 적어, 다음 번에는 다른 건을 먼저 확인하게 함(앞의 20건이 영원히 다름이어도 뒤의 건이 굶지 않음). 24시간 안에 확인한 건은 건너뜀.
function markArchivedChecked(type, entry) {
  var akey = type === 'customer' ? 'dah_failed_customer_saves_archive' : 'dah_failed_saves_archive';
  try {
    var arr = JSON.parse(localStorage.getItem(akey) || '[]');
    if (!Array.isArray(arr)) return;
    var m = _failedSaveArchiveMatches(arr, entry);
    if (m.length !== 1) return;
    m[0].expiryCheckedAt = new Date().toISOString();
    localStorage.setItem(akey, JSON.stringify(arr));
  } catch (e) {}
}
function expireArchivedFailedSaves(done) {
  var result = { deleted: 0, kept: 0 };
  if (_failedSaveExpireRan) { if (done) done(null); return; }
  _failedSaveExpireRan = true; // 한 번 열 때 한 번만(새로고침하면 다시)
  var nowMs = Date.now();
  var todo = [];
  try {
    [['customer', 'dah_failed_customer_saves_archive'], ['estimate', 'dah_failed_saves_archive']].forEach(function (pair) {
      var arr = []; try { arr = JSON.parse(localStorage.getItem(pair[1]) || '[]'); } catch (e) {}
      if (!Array.isArray(arr)) return;
      arr.forEach(function (e) {
        if (!e || typeof e !== 'object' || !failedSaveArchiveExpirable(e, nowMs)) return;
        var id = pair[0] === 'customer' ? e.customerId : e.editingEstDbId;
        if (!id) return;
        var ck = Date.parse(String(e.expiryCheckedAt || ''));
        if (!isNaN(ck) && nowMs - ck >= 0 && nowMs - ck < 24 * 3600 * 1000) return; // 24시간 안에 확인한 건은 건너뜀
        todo.push({ type: pair[0], id: id, entry: e, ck: isNaN(ck) ? 0 : ck });
      });
    });
  } catch (e) { todo = []; }
  todo.sort(function (a, b) { return a.ck - b.ck; }); // 한 번도 안 본 건·가장 오래전에 본 건부터
  todo = todo.slice(0, 20); // 한 번에 최대 20건만 조회(서버 부담)
  var i = 0, finished = false;
  function finish() { if (finished) return; finished = true; if (done) { try { done(result); } catch (e) {} } }
  function next() {
    if (i >= todo.length) { finish(); return; }
    var it = todo[i++], called = false, timer = null;
    function step(fn) { if (called) return; called = true; if (timer && typeof clearTimeout === 'function') clearTimeout(timer); try { fn(); } catch (e) { result.kept++; } next(); }
    try {
      var table = it.type === 'customer' ? 'customers' : 'estimates';
      if (typeof setTimeout === 'function') timer = setTimeout(function () { step(function () { result.kept++; }); }, 15000);
      // 필요한 열만 읽음(고객 행 전체를 받아 오지 않음). 열 이름에 이상한 글자가 있으면 전체(*)로 읽음.
      var cols = Object.keys(it.entry.payload || {}); var colOk = cols.length > 0 && cols.every(function (c) { return /^[A-Za-z0-9_]+$/.test(c); });
      var sel = colOk ? ('id,' + cols.join(',')) : '*';
      sbXHR('GET', table + '?id=eq.' + encodeURIComponent(it.id) + '&select=' + sel, null, function (err, rows) {
        step(function () {
          var row = (!err && rows && rows[0]) ? rows[0] : null;
          if (row && failedSavePayloadReflected(it.entry.payload, row) && removeArchivedFailedSave(it.type, it.entry)) result.deleted++;
          else { result.kept++; markArchivedChecked(it.type, it.entry); }
        });
      });
    } catch (e) { if (!called) { called = true; if (timer && typeof clearTimeout === 'function') clearTimeout(timer); result.kept++; next(); } }
  }
  next();
}

// 2026-12-09(N-275 4단계): 보관함(서버가 이미 더 새로워 낡은 것으로 판정돼 옮겨 둔 백업) 읽기 전용 목록.
// 사람이 누르는 지우기 단추는 없음. 자동 정리는 6단계(expireArchivedFailedSaves)에서 '30일 이상 + 내용이 서버에 그대로 있음'이 확인된 것만.
function getArchivedFailedSaveEntries() {
  var out = [];
  [['customer', 'dah_failed_customer_saves_archive'], ['estimate', 'dah_failed_saves_archive']].forEach(function (pair) {
    var arr = [];
    try { arr = JSON.parse(localStorage.getItem(pair[1]) || '[]'); } catch (e) {}
    if (!Array.isArray(arr)) return;
    arr.forEach(function (e) {
      var pl = e.payload || {};
      out.push({
        type: pair[0], savedAt: e.savedAt, archivedAt: e.archivedAt || '', reason: e.reason || '', archiveReason: e.archiveReason || '',
        label: pair[0] === 'customer' ? (pl.client_name || pl.clientName || ('고객 #' + e.customerId)) : (pl.customer_name || pl.customerName || ('견적서 ' + String(e.editingEstDbId || '').slice(0, 8))),
        payload: pl
      });
    });
  });
  out.sort(function (a, b) { return String(b.archivedAt).localeCompare(String(a.archivedAt)); });
  return out;
}

function _fsEsc(v) {
  return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function buildFailedSaveArchiveHtml(entries) {
  if (!entries.length) return '<div style="text-align:center;color:#B0A99F;padding:60px 20px;font-size:13px">보관된 기록이 없어요.</div>';
  var html = '<div style="font-size:12px;color:#8E8078;margin-bottom:12px;line-height:1.6">서버에 이미 더 새로운 저장이 있어서 경고에서 빼고 옮겨 둔 것들이에요. <b>이 기기에 있던 내용이 서버에 없을 수도 있으니</b>, 필요하면 열어서 확인해 주세요. 보관한 지 30일이 넘고 내용이 이미 서버에 그대로 있는 것만 자동으로 정리되고, 나머지는 계속 남아 있어요.</div>';
  entries.forEach(function (e) {
    html += '<div style="background:#fff;border:1px solid #EEE6DC;border-radius:8px;padding:12px;margin-bottom:10px">' +
      '<div style="font-size:13px;font-weight:700">' + (e.type === 'customer' ? '👤 ' : '📋 ') + _fsEsc(e.label) + '</div>' +
      '<div style="font-size:11px;color:#B0A99F;margin-top:2px">보관된 시각 ' + _fsEsc(String(e.archivedAt).slice(0, 16).replace('T', ' ')) + ' · ' + _fsEsc(e.archiveReason) + '</div>' +
      '<pre style="background:#FAF7F5;padding:8px;border-radius:6px;font-size:11px;overflow-x:auto;white-space:pre-wrap;word-break:break-all;margin:8px 0 0">' + _fsEsc(JSON.stringify(e.payload, null, 2)) + '</pre></div>';
  });
  return html;
}

function openFailedSaveArchiveModal() {
  var existing = document.getElementById('failed-save-archive-modal');
  if (existing) existing.remove();
  var entries = getArchivedFailedSaveEntries();
  var ov = document.createElement('div');
  ov.id = 'failed-save-archive-modal';
  ov.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:#F5F2EE;z-index:10000;overflow-y:auto';
  var nav = document.createElement('div');
  nav.style.cssText = 'position:sticky;top:0;background:#282828;color:#fff;padding:14px 16px;display:flex;justify-content:space-between;align-items:center;z-index:1';
  nav.innerHTML = '<span style="font-size:14px;font-weight:700">낡은 저장 실패 기록 보관함 (' + entries.length + '건)</span>';
  var closeBtn = document.createElement('button');
  closeBtn.textContent = '✕ 닫기';
  closeBtn.style.cssText = 'padding:6px 12px;background:none;color:#fff;border:1px solid rgba(255,255,255,0.3);border-radius:4px;cursor:pointer;font-size:12px;font-family:inherit';
  closeBtn.onclick = function () { ov.remove(); };
  nav.appendChild(closeBtn);
  ov.appendChild(nav);
  var content = document.createElement('div');
  content.style.cssText = 'padding:16px';
  content.innerHTML = buildFailedSaveArchiveHtml(entries);
  ov.appendChild(content);
  document.body.appendChild(ov);
}

function renderFailedSavesBanner() {
  var existing = document.getElementById('failed-saves-banner');
  if (existing) existing.remove();
  var entries = getFailedSaveEntries();
  if (entries.length === 0) {
    // N-275 4단계: 확인할 것은 없지만 보관함에 낡은 기록이 있으면 눈에 덜 띄는 회색 줄로만 알림(경고 아님)
    var archived = getArchivedFailedSaveEntries();
    var homeEl = document.getElementById('home');
    if (archived.length === 0 || !homeEl) return;
    var note = document.createElement('div');
    note.id = 'failed-saves-banner';
    note.style.cssText = 'padding:6px 20px;text-align:right;cursor:pointer';
    note.innerHTML = '<span style="font-size:11px;color:#B0A99F;text-decoration:underline">📦 서버가 더 새로워 보관 중인 저장 실패 기록 ' + archived.length + '건 (내용이 서버에 없을 수 있어요 · 보기)</span>';
    note.onclick = openFailedSaveArchiveModal;
    homeEl.insertBefore(note, homeEl.firstChild);
    return;
  }
  var wrap = document.getElementById('home');
  if (!wrap) return;
  var banner = document.createElement('div');
  banner.id = 'failed-saves-banner';
  banner.style.cssText = 'background:#FBEAE7;border-bottom:2px solid #E4483A;padding:12px 20px;display:flex;align-items:center;justify-content:space-between;cursor:pointer';
  // N-275 5단계: 빨강은 '이 기기의 백업이 서버보다 새로움(서버에 아직 없음)'이 확인된 건만. 서버와 비교 못 했거나 아직 비교 전인 건은 노랑으로 따로 셈.
  var redCount = entries.filter(function (e) { return failedSaveVerdictOf(e) === 'pending'; }).length;
  var yellowCount = entries.length - redCount;
  if (redCount > 0) {
    banner.innerHTML = '<span style="font-size:13px;font-weight:700;color:#C0392B">⚠️ 서버에 아직 저장되지 않은 저장 실패가 ' + redCount + '건 있어요' + (yellowCount ? ' <span style="font-weight:400">(서버와 비교하지 못한 ' + yellowCount + '건 별도)</span>' : '') + '</span><span style="font-size:12px;font-weight:700;color:#C0392B">확인하기 →</span>';
  } else {
    banner.style.background = '#FFF8E1';
    banner.style.borderBottom = '2px solid #E0B040';
    banner.innerHTML = '<span style="font-size:13px;font-weight:700;color:#8A6D1D">🟡 서버와 비교하지 못한 저장 실패 기록이 ' + yellowCount + '건 있어요 — 서버에 저장 안 된 내용일 수 있으니 직접 확인해 주세요</span><span style="font-size:12px;font-weight:700;color:#8A6D1D">확인하기 →</span>';
  }
  banner.onclick = openFailedSavesModal;
  wrap.insertBefore(banner, wrap.firstChild);
}

// 2026-12-09(N-275 1단계, 선혜님 "김혜임·이민선 확정했는데 자꾸 수정하라고 뜬다" → 전문업체 검수): '이 내용 그대로 다시 저장'은 예전엔 조건 없이
// PATCH 해서, 서버에 이미 확정·잔금이 저장된 뒤에 낡은 백업으로 누르면 옛 상태로 덮어썼음. 이제 백업을 만들 때 적어 둔 '서버 버전 표시(lockUpdatedAt)'가
// 있는 기록만, 그 버전과 서버가 아직 같을 때(updated_at=eq.)만 저장함. 표시가 없는 기록(예전 기록)은 버튼을 막고 '지금 값과 비교하기'로 직접 확인하게 함.
// 새 고객 등록(POST, 고객 번호 없음)은 덮어쓸 기존 행이 없어 이 조건을 적용하지 않음.
function failedSaveRetryCheck(entry) {
  if (entry && entry.type === 'customer' && !entry.customerId) return { ok: true, lock: null };
  var lock = entry && entry.lockUpdatedAt ? String(entry.lockUpdatedAt) : '';
  if (!lock) return { ok: false, lock: null };
  return { ok: true, lock: lock };
}

function retryFailedSave(entry) {
  var chk = failedSaveRetryCheck(entry);
  if (!chk.ok) {
    alert('이 기록은 저장할 때의 서버 버전 정보가 없어서, 그대로 다시 저장하면 지금 서버의 최신 내용을 옛 내용으로 덮어쓸 수 있어요.\n\'지금 값과 비교하기\'로 확인한 뒤 필요한 내용만 직접 다시 입력해 주세요.');
    return;
  }
  if (!confirm('백업된 내용을 그대로 다시 저장할까요?\n(서버에 저장된 내용이 이 백업을 만든 때와 같을 때만 저장돼요. 그 사이 다른 곳에서 저장됐다면 저장되지 않아요)')) return;
  var method, path;
  if (entry.type === 'customer') {
    method = entry.customerId ? 'PATCH' : 'POST';
    path = entry.customerId ? ('customers?id=eq.' + entry.customerId) : 'customers';
  } else {
    method = 'PATCH';
    path = 'estimates?id=eq.' + entry.estDbId;
  }
  if (method === 'PATCH' && chk.lock) path += '&updated_at=eq.' + encodeURIComponent(chk.lock);
  sbXHR(method, path, entry.payload, function (err) {
    if (err) {
      if (err.zeroRows) { alert('저장되지 않았어요. 그 사이 서버 내용이 먼저 바뀌어서, 낡은 백업으로 덮어쓰지 않게 막았어요.\n\'지금 값과 비교하기\'로 확인해 주세요.'); return; }
      alert('다시 저장하는 데 실패했어요: ' + (err.message || err) + '\n잠시 후 다시 시도해주세요.'); return;
    }
    showToast('다시 저장했어요');
    removeFailedSaveEntry(entry.type, entry.savedAt);
    openFailedSavesModal();
    renderFailedSavesBanner();
    if (entry.type === 'customer' && typeof renderHome === 'function') renderHome();
  });
}

function dismissFailedSave(entry) {
  // 2026-09-14(선혜님 - "확인함을 누르면 지워지는데 상관없니"로 발견):
  // 문구가 "되돌릴 수 없어요"라고만 떠서 마치 실제 고객/견적 데이터가
  // 지워지는 것처럼 오해하기 쉬웠음 - 이건 브라우저에 남겨둔 "여분의
  // 백업 사본"만 지우는 거고 실제 DB는 전혀 안 건드린다는 걸 문구에
  // 명확히 함.
  if (!confirm('이 백업 사본만 지울게요(실제 고객/견적 데이터는 그대로예요).\n다시 확인하고 싶으면 "지금 값과 비교하기"를 먼저 눌러보세요. 지울까요?')) return;
  removeFailedSaveEntry(entry.type, entry.savedAt);
  openFailedSavesModal();
  renderFailedSavesBanner();
}

function openFailedSavesModal() {
  var existing = document.getElementById('failed-saves-modal');
  if (existing) existing.remove();
  var entries = getFailedSaveEntries();

  var ov = document.createElement('div');
  ov.id = 'failed-saves-modal';
  ov.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:#F5F2EE;z-index:9999;overflow-y:auto';

  var nav = document.createElement('div');
  nav.style.cssText = 'position:sticky;top:0;background:#282828;color:#fff;padding:14px 16px;display:flex;justify-content:space-between;align-items:center;z-index:1';
  nav.innerHTML = '<span style="font-size:14px;font-weight:700">저장 실패 확인 (' + entries.length + '건)</span>';
  var closeBtn = document.createElement('button');
  closeBtn.textContent = '✕ 닫기';
  closeBtn.style.cssText = 'padding:6px 12px;background:none;color:#fff;border:1px solid rgba(255,255,255,0.3);border-radius:4px;cursor:pointer;font-size:12px;font-family:inherit';
  closeBtn.onclick = function () { ov.remove(); };
  nav.appendChild(closeBtn);
  ov.appendChild(nav);

  var content = document.createElement('div');
  content.style.cssText = 'padding:16px';

  if (entries.length === 0) {
    content.innerHTML = '<div style="text-align:center;color:#B0A99F;padding:60px 20px;font-size:13px">확인할 저장 실패가 없어요.</div>';
  }

  entries.forEach(function (entry) {
    var card = document.createElement('div');
    card.style.cssText = 'background:#fff;border:1px solid #EEE6DC;border-radius:8px;padding:14px;margin-bottom:12px';

    var when = new Date(entry.savedAt);
    var whenStr = when.getFullYear() + '.' + (when.getMonth() + 1) + '.' + when.getDate() + ' ' + String(when.getHours()).padStart(2, '0') + ':' + String(when.getMinutes()).padStart(2, '0');

    var head = document.createElement('div');
    head.style.cssText = 'display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:8px';
    head.innerHTML = '<div><div style="font-size:14px;font-weight:700">' + (entry.type === 'customer' ? '👤 ' : '📋 ') + _fsEsc(entry.label) + '</div>' +
      '<div style="font-size:11px;color:#B0A99F;margin-top:2px">' + whenStr + ' · ' + _fsEsc(entry.reason) + '</div></div>';
    card.appendChild(head);
    var verdict = failedSaveVerdictOf(entry);
    var badge = document.createElement('div');
    badge.style.cssText = 'font-size:11px;font-weight:700;margin-bottom:8px;' + (verdict === 'pending' ? 'color:#C0392B' : 'color:#8A6D1D');
    badge.textContent = verdict === 'pending' ? '🔴 서버에 아직 저장되지 않은 내용이에요(서버는 이 백업을 만든 때 그대로예요)' : '🟡 서버와 비교하지 못했어요(조회 실패·옛 기록·확인 전). 지금 값과 비교해 보세요';
    card.appendChild(badge);

    var detailsToggle = document.createElement('button');
    detailsToggle.textContent = '백업된 내용 보기';
    detailsToggle.style.cssText = 'font-size:11px;color:#8E8078;background:none;border:none;padding:0;cursor:pointer;text-decoration:underline';
    var pre = document.createElement('pre');
    pre.style.cssText = 'display:none;background:#FAF7F5;padding:10px;border-radius:6px;font-size:11px;overflow-x:auto;white-space:pre-wrap;word-break:break-all;margin:8px 0 0';
    pre.textContent = JSON.stringify(entry.payload, null, 2);
    detailsToggle.onclick = function () { pre.style.display = pre.style.display === 'none' ? 'block' : 'none'; };

    var checkBtn = document.createElement('button');
    checkBtn.textContent = '🔍 지금 값과 비교하기';
    checkBtn.style.cssText = 'font-size:11px;color:#8E8078;background:none;border:none;padding:0;cursor:pointer;text-decoration:underline;margin-left:14px';
    var toggleRow = document.createElement('div');
    toggleRow.style.cssText = 'margin-bottom:8px';
    toggleRow.appendChild(detailsToggle);
    toggleRow.appendChild(checkBtn);
    card.appendChild(toggleRow);
    card.appendChild(pre);
    var diffBox = document.createElement('div');
    diffBox.style.cssText = 'display:none;margin-bottom:10px';
    card.appendChild(diffBox);
    // 2026-09-14(선혜님 - "이거는 계속 이런데?!!! 처리 안해줄래?"로 발견):
    // 이 백업들이 localStorage(브라우저 자체)에만 있어서, 저는 원격에서
    // 직접 지워드릴 수가 없음 - 대신 직접 지금 실제 저장된 값과
    // 한 눈에 비교해서, 이미 반영됐는지 그 자리에서 바로 판단할 수
    // 있게 함(예전 이메일 알림 때처럼 "몇 개만 보고 자동으로 판단"하지
    // 않고, 백업된 값 전부를 하나하나 눈으로 직접 대조해서 스스로
    // 판단하시게).
    checkBtn.onclick = function () {
      if (diffBox.style.display !== 'none') { diffBox.style.display = 'none'; return; }
      diffBox.style.display = 'block';
      diffBox.innerHTML = '<div style="font-size:11px;color:#B0A99F;padding:8px 0">조회 중...</div>';
      var table = entry.type === 'customer' ? 'customers' : 'estimates';
      // N-279: 고객도 번호(id)로 조회(같은 전화번호 고객이 여럿이면 엉뚱한 고객과 비교하던 문제). 번호가 없는 새 고객만 전화번호로 조회.
      var filterField = entry.type === 'customer' ? (entry.customerId ? 'id' : 'phone') : 'id';
      var filterVal = entry.type === 'customer' ? (entry.customerId || (entry.payload && entry.payload.phone)) : entry.estDbId;
      if (!filterVal) { diffBox.innerHTML = '<div style="font-size:11px;color:#C0392B;padding:8px 0">비교할 기준값이 없어요.</div>'; return; }
      sbXHR('GET', table + '?' + filterField + '=eq.' + encodeURIComponent(filterVal) + '&select=*', null, function (err, rows) {
        if (err || !rows || !rows[0]) { diffBox.innerHTML = '<div style="font-size:11px;color:#C0392B;padding:8px 0">지금 값을 못 가져왔어요(이미 삭제됐거나 네트워크 문제).</div>'; return; }
        var current = rows[0];
        var rowsHtml = '';
        var allMatch = true;
        Object.keys(entry.payload).forEach(function (key) {
          if (key === 'line_items') return; // 품목 배열은 통째로 비교하기엔 너무 길어서 별도 표시
          var backedUp = entry.payload[key];
          var currentVal = current[key];
          var match = String(backedUp == null ? '' : backedUp) === String(currentVal == null ? '' : currentVal);
          if (!match) allMatch = false;
          rowsHtml += '<tr><td style="padding:3px 6px;color:#8E8078">' + _fsEsc(key) + '</td>' +
            '<td style="padding:3px 6px;' + (match ? '' : 'color:#C0392B') + '">' + (backedUp === '' ? '(빈값)' : _fsEsc(String(backedUp))) + '</td>' +
            '<td style="padding:3px 6px;' + (match ? '' : 'font-weight:700') + '">' + (currentVal === '' || currentVal == null ? '(빈값)' : _fsEsc(String(currentVal))) + '</td></tr>';
        });
        var lineItemsNote = '';
        if (entry.payload.line_items) {
          var curCount = Array.isArray(current.line_items) ? current.line_items.length : 0;
          var backedCount = entry.payload.line_items.length;
          lineItemsNote = '<div style="font-size:11px;margin-top:6px;' + (curCount === backedCount ? 'color:#8E8078' : 'color:#C0392B') + '">품목 개수 — 백업: ' + backedCount + '개 / 지금: ' + curCount + '개' + (curCount === backedCount ? '' : ' (달라요)') + '</div>';
          if (curCount !== backedCount) allMatch = false;
        }
        diffBox.innerHTML = '<div style="font-size:12px;font-weight:700;margin-bottom:6px;color:' + (allMatch ? '#3A7D44' : '#C0392B') + '">' + (allMatch ? '✅ 지금 저장된 값과 완전히 일치해요 — 안심하고 지우셔도 돼요' : '⚠️ 지금 값과 다른 부분이 있어요 — 아래 빨간 글씨 확인해주세요') + '</div>' +
          '<table style="width:100%;font-size:11px;border-collapse:collapse"><tr style="font-weight:700;border-bottom:1px solid #EEE6DC"><td style="padding:3px 6px">항목</td><td style="padding:3px 6px">백업된 값</td><td style="padding:3px 6px">지금 값</td></tr>' + rowsHtml + '</table>' + lineItemsNote;
      });
    };

    var btnRow = document.createElement('div');
    btnRow.style.cssText = 'display:flex;gap:8px';
    var retryBtn = document.createElement('button');
    retryBtn.textContent = '이 내용 그대로 다시 저장';
    retryBtn.style.cssText = 'flex:1;padding:9px 0;background:#282828;color:#fff;border:none;border-radius:6px;font-size:12px;font-weight:700;cursor:pointer;font-family:inherit';
    retryBtn.onclick = function () { retryFailedSave(entry); };
    if (!failedSaveRetryCheck(entry).ok) {
      retryBtn.textContent = '그대로 다시 저장할 수 없어요 (서버 버전 정보 없음)';
      retryBtn.style.background = '#B0A99F';
      retryBtn.style.cursor = 'not-allowed';
    }
    var dismissBtn = document.createElement('button');
    dismissBtn.textContent = '확인함 (지우기)';
    dismissBtn.style.cssText = 'padding:9px 14px;background:#fff;color:#8E8078;border:1px solid #EEE6DC;border-radius:6px;font-size:12px;font-weight:700;cursor:pointer;font-family:inherit';
    dismissBtn.onclick = function () { dismissFailedSave(entry); };
    btnRow.appendChild(retryBtn);
    btnRow.appendChild(dismissBtn);
    card.appendChild(btnRow);

    content.appendChild(card);
  });

  ov.appendChild(content);
  document.body.appendChild(ov);
}

/* 2026-12-10 N-278 B안(선혜님 결정): 로그아웃 전에 '서버에 저장됐는지 확인되지 않은 저장 실패 기록'이 있으면 먼저 알려 주고 선택하게 함.
   고객 기록은 로그아웃 때 이 기기에서 지워지고(dash-auth.js clearCustomerDataCache), 견적서 기록은 남음 — 둘 다 사실대로 안내.
   기록이 없으면 예전과 똑같은 확인창. 확인창 문구만 바뀌고 로그아웃 동작 자체는 그대로. */
function dahConfirmLogout() {
  var base = '로그아웃 하시겠습니까?';
  var list = [];
  try { list = getFailedSaveEntries(); } catch (e) { list = []; }
  if (!list.length) return confirm(base);
  var cust = list.filter(function (e) { return e.type === 'customer'; }).length;
  var est = list.length - cust;
  var msg = '⚠️ 서버에 저장됐는지 확인되지 않은 저장 실패 기록이 ' + list.length + '건 있어요.\n';
  if (cust) msg += '· 고객 기록 ' + cust + '건은 로그아웃하면 이 기기에서 지워지고 되돌릴 수 없어요.\n';
  if (est) msg += '· 견적서 기록 ' + est + '건은 이 기기에 남아요(다음에 로그인하는 사람 화면에도 보일 수 있어요).\n';
  msg += '\n먼저 홈 화면의 "저장 실패" 안내에서 확인하려면 [취소]를 누르세요.\n그래도 로그아웃할까요?';
  return confirm(msg);
}
