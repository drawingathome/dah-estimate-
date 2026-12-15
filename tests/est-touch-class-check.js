// N-343(2026-12-15): 아이패드(데스크톱 사이트·키보드 연결)에서도 합계 바가 꺼지도록 html.dah-touch 표시 + CSS 규칙이 있는지 확인(정적 점검).
// 실제 튕김 시험은 /tmp/pw WebKit(아이패드 설정) 시험으로 따로 함 — 이 파일은 규칙이 빠지는 사고를 막는 용도.
const fs = require('fs'); let fail = 0;
const ok = (l, c) => { console.log((c ? '✅ ' : '❌ ') + l); if (!c) fail++; };
const html = fs.readFileSync(__dirname + '/../dah-estimate.html', 'utf8');
const css = fs.readFileSync(__dirname + '/../est-styles.css', 'utf8');
ok('1. 터치 기기면 html에 dah-touch를 붙이는 스크립트가 있음', /maxTouchPoints[\s\S]{0,200}ontouchstart[\s\S]{0,200}classList\.add\('dah-touch'\)/.test(html));
ok('2. 아이패드(Macintosh 표기)도 대상에 포함', /Macintosh\|iPad\|iPhone\|Android/.test(html));
ok('3. html.dah-touch에서 합계 바를 끄는 CSS가 있음', /html\.dah-touch #sticky-total-bar\{display:none!important\}/.test(css));
ok('4. 기존 터치 조건 규칙도 그대로 있음', /@media \(hover:none\) and \(pointer:coarse\)\{\s*#sticky-total-bar\{display:none!important\}/.test(css));
ok('5. N-350: html.dah-touch에서만 입력칸 글자 16px 규칙이 있음(컴퓨터 15px 규칙은 그대로)', /html\.dah-touch input, html\.dah-touch select, html\.dah-touch textarea \{ font-size: 16px !important; \}/.test(css) && /input, select, textarea \{\s*font-size: 15px !important;/.test(css));
ok('6. N-350: 제품표 안 입력칸도 터치 기기에서 16px', /html\.dah-touch #curtain-body input, html\.dah-touch #blind-body input, html\.dah-touch #other-body input \{ font-size: 16px !important; \}/.test(css));
process.exit(fail ? 1 : 0);
