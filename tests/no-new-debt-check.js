#!/usr/bin/env node
// tests/no-new-debt-check.js
// 2026-12-16 N-363(코드 구조 1단계, 독립 자문 1순위): "나빠지지 않게 막는" 검사(타입체크와 같은 기준선 방식).
// 화면 코드(dash-*.js, est-*.js, shared-*.js, dah-*.html)에서 아래 3가지 '빚'이 파일별 기준선보다 늘면 실패:
//   1) window.이름 = 대입 (새 전역 속성 — 42fbea6 CI 타입검사 실패의 원인 유형, F-57)
//   2) 첫 칸부터 시작하는 var/let/const 선언 (최상위 전역 변수)
//   3) onclick= 인라인 이벤트 (html 안 + js 문자열 안)
// 줄어드는 건 환영(기준선 갱신 권장). 새 파일은 기준선 0으로 보므로, 꼭 필요하면 `node tests/no-new-debt-check.js --update` 로 기준선을 갱신(코드 리뷰에서 이유 설명).
// 사용법: node tests/no-new-debt-check.js [--update]
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const BASE = path.join(__dirname, 'debt-baseline.json');
const files = fs.readdirSync(root).filter(f => /^(dash-|est-|shared-).*\.js$/.test(f) || /^dah-(dashboard|estimate)\.html$/.test(f)).sort();

function count(file) {
  const lines = fs.readFileSync(path.join(root, file), 'utf-8').split('\n');
  let win = 0, topVar = 0, onclick = 0, inBlock = false;
  for (const raw of lines) {
    let line = raw;
    if (inBlock) { if (line.includes('*/')) { inBlock = false; line = line.slice(line.indexOf('*/') + 2); } else continue; }
    if (/^\s*\/\*/.test(line) && !line.includes('*/')) { inBlock = true; continue; }
    if (/^\s*(\/\/|\*|<!--)/.test(line)) continue;           // 주석 줄은 세지 않음
    if (!/\.html$/.test(file) && /^(var|let|const)\s/.test(line)) topVar++;
    win += (line.match(/\bwindow\.[A-Za-z_$][\w$]*\s*=(?!=)/g) || []).length;
    onclick += (line.match(/\bonclick\s*=/gi) || []).length;
  }
  return { win, topVar, onclick };
}

const now = {}; files.forEach(f => { now[f] = count(f); });
if (process.argv.includes('--update')) {
  fs.writeFileSync(BASE, JSON.stringify(now, null, 1) + '\n');
  console.log('기준선 저장:', files.length + '개 파일');
  process.exit(0);
}
if (!fs.existsSync(BASE)) { console.log('❌ tests/debt-baseline.json 이 없어요 — node tests/no-new-debt-check.js --update 로 만든 뒤 커밋하세요'); process.exit(1); }
const base = JSON.parse(fs.readFileSync(BASE, 'utf-8'));
const names = { win: 'window.이름 = 대입(새 전역 속성)', topVar: '최상위 var/let/const(전역 변수)', onclick: 'onclick= 인라인 이벤트' };
let bad = 0, better = 0, totals = { win: 0, topVar: 0, onclick: 0 };
for (const f of files) {
  const b = base[f] || { win: 0, topVar: 0, onclick: 0 };
  for (const k of ['win', 'topVar', 'onclick']) {
    totals[k] += now[f][k];
    if (now[f][k] > b[k]) { bad++; console.log(`❌ ${f}: ${names[k]} ${b[k]} → ${now[f][k]} (늘었어요)`); }
    else if (now[f][k] < b[k]) better += (b[k] - now[f][k]);
  }
}
console.log(`현재 합계: window 대입 ${totals.win} / 최상위 변수 ${totals.topVar} / onclick ${totals.onclick}`);
if (better) console.log(`✅ 기준선보다 ${better}건 줄었어요(기준선 갱신 권장: --update)`);
if (bad) { console.log('\n❌ 새 빚이 늘었어요 — 모듈 변수·이벤트 연결로 바꾸거나, 꼭 필요하면 --update 로 기준선 갱신(이유를 커밋에 적기)'); process.exit(1); }
console.log('✅ 새로 늘어난 전역·onclick 없음');
