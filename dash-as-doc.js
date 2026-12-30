/* AS 서류 3장(본사 AS 신청서 · AS 방문 요청서 · AS 시공 요청서) — 2026-12-28 선혜님 승인 견본.
   발주서처럼 서류가 바로 뜨고 칸을 눌러 고친 뒤, 그림으로 만들어 카카오톡으로 보냄. 고친 내용·사진은 저장하지 않음. */
(function () {
  var PLACE_DEFAULT = '캔가공소';
  var TITLES = { hq: 'AS 신청서', visit: 'AS 방문 요청서', install: 'AS 시공 요청서' };

  function vendors(cat) {
    var list = typeof getVendorList === 'function' ? getVendorList() : [];
    return list.filter(function (v) { return v && Array.isArray(v.categories) && v.categories.indexOf(cat) >= 0 && v.name; });
  }
  // 발주처 = 이 고객에게 실제로 쓴 블라인드 업체(발주 기록 먼저, 없으면 최신 견적서). 한 곳일 때만 채우고, 여럿이거나 모르면 비움(잘못 보내기 방지)
  function customerBlindVendor(c) {
    var o = (c.orderStatus || {}).blind || {};
    var names = o.vendors && o.vendors.length ? o.vendors : String(o.vendor || '').split(',');
    names = names.map(function (n) { return String(n).trim(); }).filter(Boolean);
    if (!names.length) {
      var saved = [];
      try { saved = JSON.parse(localStorage.getItem('dah_saved') || '[]'); } catch (e) {}
      var mine = saved.filter(function (e) { return (c.id && e.clientId) ? e.clientId === c.id : e.clientName === c.clientName; });
      mine.sort(function (a, b) { return (b.savedAt || b.date || '') > (a.savedAt || a.date || '') ? 1 : -1; });
      names = (mine[0] && mine[0].blindVendors) || [];
    }
    var uniq = names.filter(function (n, i) { return n.indexOf('미지정') !== 0 && names.indexOf(n) === i; });
    return uniq.length === 1 ? uniq[0] : '';
  }
  // 발주 시기 = 실제 발주일(블라인드 먼저, 없으면 커튼 제작). 기록이 없으면 빈칸
  function orderedDate(c) {
    var os = c.orderStatus || {};
    var v = (os.blind && os.blind.orderDate) || (os.production && os.production.orderDate) || '';
    return String(v).slice(0, 10);
  }
  function esc(s) { return escHtml(String(s == null ? '' : s)); }
  function ed(v, cls) { return '<div class="asd-ed' + (cls ? ' ' + cls : '') + '" contenteditable="true">' + esc(v) + '</div>'; }
  // 라벨·값 한 쌍. wide 는 한 줄 전체.
  function pair(label, value, cls, wide, field) {
    return '<div class="l">' + label + '</div><div class="v' + (cls ? ' ' + cls : '') + (wide ? ' w' : '') + '"' + (field ? ' data-f="' + field + '"' : '') + ' contenteditable="true">' + esc(value) + '</div>';
  }
  function itemTable(cols, values) {
    return '<table><thead><tr>' + cols.map(function (c) { return '<th style="width:' + c[1] + '">' + c[0] + '</th>'; }).join('') + '</tr></thead><tbody><tr>'
      + values.map(function (v) { return '<td contenteditable="true">' + esc(v) + '</td>'; }).join('') + '</tr></tbody></table>'
      + '<button type="button" class="asd-add" data-html2canvas-ignore="true">+ 줄 추가</button>';
  }
  function box(title, value) { return '<div class="asd-box"><div class="h"><i></i>' + title + '</div>' + ed(value, 'body') + '</div>'; }

  function paperHtml(kind, c, rec) {
    var addr = [c.addr, c.addrDetail].filter(Boolean).join(' ');
    var installer = vendors('install').length === 1 ? vendors('install')[0] : null;
    var instText = installer ? [installer.name, installer.phone].filter(Boolean).join(' · ') : '';
    var ordered = orderedDate(c);
    var staff = rec.staff_name && rec.staff_name !== '마스터' ? rec.staff_name : '장선혜';
    var fee = (rec.fee_type || '무상') + (rec.fee_type === '유상' ? ' · ' + Number(rec.fee_amount || 0).toLocaleString('ko-KR') + '원' : '');
    var h = '<div class="asd-head"><img src="/logo.png" alt="드로잉엣홈"><div>' + TITLES[kind] + '</div></div>';
    if (kind === 'hq') {
      h += '<div class="asd-info">' + pair('접수일', rec.receipt_date || todayStr()) + pair('발주처', customerBlindVendor(c), '', false, 'vendor')
        + pair('업체명', '드로잉엣홈') + pair('고객명', c.clientName) + pair('발주 시기', ordered) + pair('담당자', staff)
        + pair('수거 장소', PLACE_DEFAULT, 'key', true, 'pickup') + pair('납품 장소', PLACE_DEFAULT, 'key', true, 'deliver') + '</div>'
        + '<p class="asd-say">*아래와 같이 AS 신청합니다.</p>'
        + itemTable([['위치', '16%'], ['제품', '28%'], ['사이즈', '18%'], ['손잡이', '13%'], ['증상', '25%']], ['', '', '', '', rec.symptom])
        + box('코멘트', '')
        + '<div class="asd-photos"></div>';
    } else {
      // 방문·시공 요청서는 기사님이 보는 서류 — 실측·시공 의뢰서와 같은 '방문 고객' 상자
      var word = kind === 'visit' ? '방문' : '시공';
      var when = kind === 'visit' ? (rec.visit_date || '협의') : '협의';
      h += '<div class="asd-cust"><div class="top"><span>방문 고객</span><div class="asd-whenwrap"><div class="when">' + word + '일 ' + '<div class="asd-date">' + esc(when) + '</div></div>'
        + '<input type="date" class="asd-cal-input" tabindex="-1" aria-label="' + word + '일" data-html2canvas-ignore="true"></div></div>'
        + '<div class="who">' + ed(c.clientName, 'name') + ed(c.phone, 'phone') + '</div>' + ed(addr, 'addr') + '</div>'
        + '<div class="asd-strip"><div><span>설치기사</span>' + ed(instText) + '</div><div><span>담당자</span>' + ed(staff) + '</div></div>'
        + '<p class="asd-say">*아래와 같이 ' + word + '요청 합니다.</p>';
      if (kind === 'visit') {
        h += '<div class="asd-info">' + pair('발주 시기', ordered) + pair('비용', fee) + pair('제품', '', '', true) + pair('증상', rec.symptom, '', true) + '</div>' + box('기사님 확인 내용', '');
      } else {
        h += itemTable([['위치', '16%'], ['제품', '28%'], ['실측 사이즈', '20%'], ['손잡이', '13%'], ['작업 내용', '23%']], ['', '', '', '', '']) + box('코멘트', '');
      }
    }
    return h;
  }

  function loadShotLib(cb) {
    if (window['html2canvas']) return cb(null);
    var s = document.createElement('script');
    s.src = '/vendor/html2canvas.min.js?v=1';
    s.onload = function () { cb(null); };
    s.onerror = function () { s.remove(); cb(new Error('load')); };
    document.head.appendChild(s);
  }

  function openAsDoc(kind, customer, rec) {
    var old = document.getElementById('asd-ov'); if (old) old.remove();
    var ov = document.createElement('div');
    ov.id = 'asd-ov';
    var chips = kind === 'hq' ? vendors('blind').map(function (v) { return '<button type="button" data-vendor="' + esc(v.name) + '">' + esc(v.name) + '</button>'; }).join('') : '';
    var photoPick = kind === 'hq'
      ? ['전체 사진', '고장 부위 사진'].map(function (n) { return '<label>' + n + ' 고르기<input type="file" accept="image/*" multiple data-slot="' + n + '" hidden></label>'; }).join('') : '';
    ov.innerHTML = '<div class="asd-bar"><span>' + TITLES[kind] + ' · 칸을 누르면 고칠 수 있어요</span><button type="button" class="asd-close">✕ 닫기</button></div>'
      + (chips ? '<div class="asd-tools"><b>발주처</b>' + chips + '</div>' : '')
      + (photoPick ? '<div class="asd-tools"><b>사진</b>' + photoPick + '</div>' : '')
      + '<div class="asd-paper" spellcheck="false">' + paperHtml(kind, customer, rec) + '</div>'
      + '<div class="asd-foot"><button type="button" class="asd-make">그림으로 만들어 보내기</button></div>';
    document.body.appendChild(ov);
    var paper = /** @type {HTMLElement} */ (ov.querySelector('.asd-paper'));
    var make = /** @type {HTMLButtonElement} */ (ov.querySelector('.asd-make'));
    var dirty = false, ready = null;
    function changed() { dirty = true; ready = null; make.textContent = '그림으로 만들어 보내기'; }
    paper.addEventListener('input', changed);
    // 2026-12-30 선혜님: 날짜를 눌러도 고치기 어려움 → 누르면 달력이 뜸(손으로 적는 것도 그대로 됨)
    var cal = /** @type {HTMLInputElement|null} */ (paper.querySelector('.asd-cal-input'));
    if (cal) {
      var dateBox = paper.querySelector('.asd-date');
      var openCal = function () { try { /** @type {any} */ (cal).showPicker(); } catch (e) { cal.focus(); cal.click(); } };
      paper.querySelector('.when').addEventListener('click', openCal);
      cal.addEventListener('change', function () {
        if (!cal.value) { dateBox.textContent = '협의'; return changed(); } // 달력에서 지우면 '협의'로
        var d = new Date(cal.value + 'T00:00:00');
        dateBox.textContent = (d.getMonth() + 1) + '월 ' + d.getDate() + '일 (' + '일월화수목금토'.charAt(d.getDay()) + ')';
        changed();
      });
    }
    ov.querySelector('.asd-close').addEventListener('click', function () {
      if (dirty && !confirm('고친 내용과 고른 사진은 저장되지 않아요. 닫을까요?')) return;
      ov.remove();
    });
    ov.querySelectorAll('[data-vendor]').forEach(function (b) {
      b.addEventListener('click', function () { paper.querySelector('[data-f="vendor"]').textContent = b.getAttribute('data-vendor'); changed(); });
    });
    paper.querySelectorAll('.asd-add').forEach(function (b) {
      b.addEventListener('click', function () {
        var body = /** @type {HTMLElement} */ (b.previousElementSibling).querySelector('tbody');
        var row = /** @type {HTMLElement} */ (body.rows[0].cloneNode(true));
        row.querySelectorAll('td').forEach(function (td) { td.textContent = ''; });
        body.appendChild(row); changed();
      });
    });
    ov.querySelectorAll('input[type="file"]').forEach(function (inp) {
      inp.addEventListener('change', function () {
        var input = /** @type {HTMLInputElement} */ (inp);
        Array.from(input.files || []).forEach(function (file) {
          var rd = new FileReader();
          rd.onload = function () {
            var fig = document.createElement('figure');
            fig.innerHTML = '<figcaption>' + input.getAttribute('data-slot') + '<button type="button" data-html2canvas-ignore="true">빼기</button></figcaption><img alt="">';
            fig.querySelector('img').src = String(rd.result);
            fig.querySelector('button').addEventListener('click', function () { fig.remove(); changed(); });
            paper.querySelector('.asd-photos').appendChild(fig); changed();
          };
          rd.readAsDataURL(file);
        });
        input.value = '';
      });
    });
    function send(file) {
      var nav = /** @type {any} */ (navigator);
      function save() {
        var a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name;
        document.body.appendChild(a); a.click(); a.remove();
        showToast('그림을 저장했어요 — 카카오톡에서 첨부해 주세요');
      }
      if (nav.canShare && nav.canShare({ files: [file] })) {
        nav.share({ files: [file] }).catch(function (e) {
          if (e && e.name === 'AbortError') return;
          if (e && e.name === 'NotAllowedError') { make.textContent = '한 번 더 눌러 보내기'; return; }
          save();
        });
      } else save();
    }
    make.addEventListener('click', function () {
      if (ready) return send(ready);
      make.disabled = true; make.textContent = '그림 만드는 중...';
      function fail() { make.disabled = false; make.textContent = '그림으로 만들어 보내기'; showToast('⚠️ 그림을 만들지 못했어요. 다시 눌러 주세요'); }
      loadShotLib(function (err) {
        if (err) return fail();
        window['html2canvas'](paper, { scale: 2, backgroundColor: '#ffffff', windowWidth: 900,
          onclone: function (d) { var p = d.querySelector('.asd-paper'); p.classList.add('is-shot'); } })
          .then(function (cv) {
            cv.toBlob(function (blob) {
              if (!blob) return fail();
              make.disabled = false; make.textContent = '보내기';
              ready = new File([blob], TITLES[kind].replace(/ /g, '_') + '_' + (customer.clientName || '') + '.png', { type: 'image/png' });
              send(ready);
            }, 'image/png');
          }, fail);
      });
    });
  }
  /** @type {any} */ (window).openAsDoc = openAsDoc;
})();
