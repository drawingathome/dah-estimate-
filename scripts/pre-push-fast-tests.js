#!/usr/bin/env node
// N-406(2026-12-20): CI는 시험 367개를 돌리는데 푸시 전 점검은 일부만 돌려서, 빠뜨린 시험이 CI에서 처음 실패할 수 있었다.
// 이 스크립트는 tests/run-all.js에 '인자 없이' 등록된 시험 중 브라우저(크롬)를 쓰지 않는 것만 골라 전부 돌린다(약 13초).
// 사용: node scripts/pre-push-fast-tests.js   (하나라도 실패하면 0이 아닌 값으로 끝남)
const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process');
const root = path.join(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'tests/run-all.js'), 'utf8');
const names = [...new Set([...src.matchAll(/scripts\.push\(\['([^']+)',\s*\[\s*\]\]\)/g)].map(m => m[1]))];
const usesBrowser = /_helpers|launch\(|puppeteer|chromium/;
const fast = names.filter(n => {
  const p = path.join(root, 'tests', n);
  return fs.existsSync(p) && !usesBrowser.test(fs.readFileSync(p, 'utf8'));
});
const failed = [];
for (const n of fast) {
  const r = spawnSync('node', [path.join('tests', n)], { cwd: root, encoding: 'utf8', timeout: 60000 });
  if (r.status !== 0) { failed.push(n); console.log('❌ ' + n + '\n' + String(r.stdout || '').split('\n').slice(-6).join('\n')); }
}
console.log(failed.length ? '❌ 빠른 시험 ' + failed.length + '/' + fast.length + '개 실패: ' + failed.join(', ') : '✅ 브라우저 없는 시험 ' + fast.length + '개 통과');
process.exit(failed.length ? 1 : 0);
