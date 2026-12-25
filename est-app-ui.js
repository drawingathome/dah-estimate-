// 2026-12-24 작성 화면: 휴대폰에서는 입력 중인 제품만 펼치고, 다 적은 다른 제품은 한 줄로 접음.
(function () {
  var mq = window.matchMedia('(max-width:640px)');
  var ROWS = '#curtain-body tr, #blind-body tr';
  function val(tr, s) { var e = /** @type {HTMLInputElement|null} */ (tr.querySelector(s)); return e ? e.value : ''; }
  function complete(tr) {
    if (tr.querySelector('.dim-bad')) return false;
    return !!((val(tr, '.mw') && val(tr, '.mh') && val(tr, '.cprice')) || (val(tr, '.bmw') && val(tr, '.bmh') && val(tr, '.blind-price')));
  }
  function open(row) {
    var top = row.getBoundingClientRect().top;
    document.querySelectorAll(ROWS).forEach(function (tr) { tr.classList.toggle('est-folded', tr !== row && complete(tr)); });
    window.scrollBy(0, row.getBoundingClientRect().top - top); // 위 줄이 접혀도 누른 줄이 제자리에 있게
  }
  function unfoldAll() { document.querySelectorAll('tr.est-folded').forEach(function (tr) { tr.classList.remove('est-folded'); }); }
  document.addEventListener('focusin', function (e) {
    var tr = e.target instanceof Element ? e.target.closest(ROWS) : null;
    if (tr && mq.matches) open(tr);
  });
  document.addEventListener('click', function (e) {
    if (!(e.target instanceof Element)) return;
    var folded = e.target.closest('tr.est-folded');
    if (folded) { open(folded); return; }
    // 저장·출력·확정 때는 전부 펼침(빠진 칸 안내가 접힌 줄에 가려지지 않게)
    if (e.target.closest('.action-bar, #hd-confirm-badge')) unfoldAll();
  }, true);
  mq.addEventListener('change', unfoldAll);
  // 2026-12-25 위 메뉴: 진단 단추 / 휴대폰 '메뉴' 열고 닫기
  var diag = document.getElementById('est-diag-btn'), menu = document.getElementById('est-menu-btn');
  if (diag) diag.addEventListener('click', function () { document.getElementById('self-diag-btn').click(); });
  if (menu) menu.addEventListener('click', function () { menu.parentElement.classList.toggle('open'); });
})();
