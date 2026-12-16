// scripts/gen-globals-map.js
// 2026-12-16 N-363 3단계: 화면 코드의 '전역 변수' 표(docs/GLOBALS_MAP.md)를 코드에서 뽑아 만든다(손으로 쓰지 않음).
// 담는 것: 파일별 (1) 첫 칸부터 시작하는 var/let/const 이름 (2) window.이름 = 로 만든 속성 이름 (3) 이름 앞글자 묶음 요약.
// 읽기만 하고 코드는 바꾸지 않음. 사용법: node scripts/gen-globals-map.js
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const files = fs.readdirSync(root).filter(f => /^(dash-|est-|shared-).*\.js$/.test(f)).sort();
const rows = []; const allNames = {};
for (const f of files) {
  const lines = fs.readFileSync(path.join(root, f), 'utf-8').split('\n');
  const vars = [], wins = []; let inBlock = false;
  for (const raw of lines) {
    let line = raw;
    if (inBlock) { if (line.includes('*/')) { inBlock = false; line = line.slice(line.indexOf('*/') + 2); } else continue; }
    if (/^\s*\/\*/.test(line) && !line.includes('*/')) { inBlock = true; continue; }
    if (/^\s*(\/\/|\*)/.test(line)) continue;
    const m = line.match(/^(?:var|let|const)\s+([A-Za-z_$][\w$]*)/);
    if (m) vars.push(m[1]);
    for (const w of (line.match(/\bwindow\.([A-Za-z_$][\w$]*)\s*=(?!=)/g) || [])) wins.push(w.replace(/^window\./, '').replace(/\s*=$/, ''));
  }
  const uv = [...new Set(vars)], uw = [...new Set(wins)];
  rows.push({ f, uv, uw });
  uv.concat(uw).forEach(n => { (allNames[n] = allNames[n] || []).push(f); });
}
// 대시보드(dash-*)와 견적서(est-*)는 서로 다른 화면이라 같은 이름이어도 부딪히지 않음 → 같은 화면 안(dash끼리/est끼리/shared 포함)에서만 '충돌 위험'으로 봄
const appOf = f => /^dash-/.test(f) ? 'dash' : /^est-/.test(f) ? 'est' : 'shared';
const dup = Object.entries(allNames).filter(([n, fs2]) => { const u = [...new Set(fs2)]; if (u.length < 2) return false; const apps = u.map(appOf); return apps.filter(a => a === 'dash' || a === 'shared').length > 1 && apps.includes('dash') || apps.filter(a => a === 'est' || a === 'shared').length > 1 && apps.includes('est') || apps.filter(a => a === 'shared').length > 1; });
const crossApp = Object.entries(allNames).filter(([n, fs2]) => { const u = [...new Set(fs2)]; return u.length > 1 && new Set(u.map(appOf)).size > 1 && !dup.some(d => d[0] === n); });
const groups = {};
Object.keys(allNames).forEach(n => { const k = (n.replace(/^_+/, '').match(/^[a-z]+|^[A-Z]+(?![a-z])/) || ['기타'])[0]; (groups[k] = groups[k] || []).push(n); });
const topGroups = Object.entries(groups).filter(([, v]) => v.length >= 4).sort((a, b) => b[1].length - a[1].length).slice(0, 15);
let out = '# 전역 변수 표 (자동 생성 — 손으로 고치지 마세요)\n\n';
out += '`node scripts/gen-globals-map.js` 로 다시 만들 수 있어요. 화면 코드(dash-*, est-*, shared-*)에서 **어느 파일에서든 읽고 쓸 수 있는 이름**을 파일별로 모았습니다.\n';
out += '새로 늘어나는 것은 `tests/no-new-debt-check.js`가 막고 있고(기준선 `tests/debt-baseline.json`), 이 표는 "무엇이 어디 있는지" 찾는 용도입니다. 동작은 바꾸지 않았어요.\n\n';
let tv = 0, tw = 0; rows.forEach(r => { tv += r.uv.length; tw += r.uw.length; });
out += `합계: 최상위 변수 이름 ${tv}개, window 속성 이름 ${tw}개 (파일 ${rows.length}개, 같은 이름 중복은 따로 셈)\n\n`;
out += '## 같은 화면 안에서 같은 이름이 여러 파일에 있는 것 (충돌 위험 — 먼저 살펴볼 곳)\n\n';
out += dup.length ? dup.map(([n, fl]) => `- \`${n}\` — ${[...new Set(fl)].join(', ')}`).join('\n') + '\n\n' : '없음\n\n';
out += '## 서로 다른 화면(대시보드/견적서)에 같은 이름이 있는 것 (부딪히지 않음, 참고용)\n\n' + (crossApp.length ? crossApp.map(([n, fl]) => `- \`${n}\` — ${[...new Set(fl)].join(', ')}`).join('\n') : '없음') + '\n\n';
out += '## 이름 앞글자 묶음 (4개 이상)\n\n' + topGroups.map(([k, v]) => `- \`${k}…\` ${v.length}개: ${v.slice(0, 8).join(', ')}${v.length > 8 ? ' …' : ''}`).join('\n') + '\n\n';
out += '## 파일별 목록\n\n';
rows.filter(r => r.uv.length || r.uw.length).forEach(r => {
  out += `### ${r.f}\n`;
  if (r.uv.length) out += `- 최상위 변수(${r.uv.length}): ${r.uv.map(n => '`' + n + '`').join(', ')}\n`;
  if (r.uw.length) out += `- window 속성(${r.uw.length}): ${r.uw.map(n => '`' + n + '`').join(', ')}\n`;
  out += '\n';
});
fs.writeFileSync(path.join(root, 'docs', 'GLOBALS_MAP.md'), out);
console.log('docs/GLOBALS_MAP.md 생성: 변수 ' + tv + ' / window ' + tw + ' / 중복 이름 ' + dup.length);
