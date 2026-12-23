#!/usr/bin/env bash
# N-235: 푸시 직전 점검(F-28 재발 방지) — CI의 빠른 3단계를 로컬에서 먼저 돌려 '?v= 누락' 같은 실패를 푸시 전에 잡는다.
# 사용: bash scripts/pre-push-check.sh   (실패하면 0이 아닌 값으로 끝나 푸시를 막는다)
set -e
cd "$(dirname "$0")/.."
echo "1/7 캐시버전 정합성";  node scripts/bump-cache-versions.js --check
echo "2/7 시험 등록 확인";   node tests/registration-check.js
echo "3/7 코드 지도 최신 여부"; node scripts/gen-code-map.js >/dev/null && git diff --quiet CODE_MAP.md || { echo "❌ CODE_MAP.md가 최신이 아니에요 — 커밋에 포함하세요"; exit 1; }
# F-54(2026-12-15): 새 시험 파일에 내 작업 폴더 절대경로(/home/claude/dah-estimate-)가 박혀 CI에서 "Cannot find module"로 실패한 사고 재발 방지
if git ls-files tests | grep -v "^tests/run-all.js$" | xargs grep -ln "/home/claude/dah-estimate-" 2>/dev/null | grep . ; then echo "❌ 위 시험 파일에 작업 폴더 절대경로가 있어요 — require('./_helpers') / path.join(__dirname,'..') 같은 상대경로로 바꾸세요"; exit 1; fi
# F-57·F-62(2026-12-19): 타입 오류로 CI 첫 단계가 두 번 실패(window._kanbanLast, est-form-controls 배열 묶기) — 푸시 전에 같은 검사를 돌린다.
# CI와 같은 타입스크립트(package-lock 5.9.3)가 필요해서 node_modules가 없으면 먼저 설치한다(크롬 내려받기는 건너뜀, 약 1분).
[ -x node_modules/.bin/tsc ] || PUPPETEER_SKIP_DOWNLOAD=1 PUPPETEER_SKIP_CHROMIUM_DOWNLOAD=1 npm ci --silent
echo "4/7 새 전역변수·onclick 빚 검사 + 타입 검사(CI와 같은 방식)"; node tests/no-new-debt-check.js >/tmp/nodebt-prepush.log 2>&1 || { tail -6 /tmp/nodebt-prepush.log; echo "❌ 새 전역 변수·onclick이 늘었어요(F-64: 12-20 CI 첫 단계 실패) — 함수 속성·모듈 변수로 바꾸세요"; exit 1; }
echo "   타입 검사"; node tests/typecheck-check.js >/tmp/typecheck-prepush.log 2>&1 || { grep -E "예시|새로 생긴" /tmp/typecheck-prepush.log | head -12; echo "❌ 새 타입 오류 — CI 첫 단계에서 실패합니다. 위 줄을 고치세요"; exit 1; }
# N-406(2026-12-20): CI가 돌리는 시험 중 브라우저 없이 도는 51개(약 13초)를 푸시 전에 전부 돌린다.
echo "5/7 브라우저 없는 시험 전부(CI와 같은 것)"; node scripts/pre-push-fast-tests.js || { echo "❌ 위 시험이 CI에서도 실패합니다 — 고친 뒤 푸시"; exit 1; }
# F-63·N-388(2026-12-20): 고객용 견적서·저장 화면을 바꿨는데 '저장 기록(골든마스터)' 시험을 안 돌리고 푸시해 CI 두 번째 단계에서 실패한 사고 재발 방지 — 5개 약 2.5분.
# 크롬 경로(DAH_PUPPETEER_PATH, DAH_CHROME_PATH)가 없으면 건너뛰되 건너뛴 사실을 크게 표시한다(건너뛰면 CI에서 처음 알게 될 수 있음).
if [ -n "$DAH_PUPPETEER_PATH" ] && [ -n "$DAH_CHROME_PATH" ]; then
  echo "6/7 저장 기록(골든마스터) 시험 5개"
  for t in tests/*golden-master-check.js; do node "$t" >/tmp/golden-prepush.log 2>&1 || { tail -15 /tmp/golden-prepush.log; echo "❌ $t 실패 — 의도한 변경이면 먼저 차이를 확인하고 --update, 아니면 코드를 고치세요"; exit 1; }; done
else
  echo "6/7 ⚠️ 저장 기록(골든마스터) 시험을 건너뜀(DAH_PUPPETEER_PATH·DAH_CHROME_PATH 없음) — 견적서 출력·저장·고객 추가를 바꿨다면 반드시 직접 돌린 뒤 푸시"
fi
# N-431(2026-12-23): 고객용 견적서(인쇄 A4 쪽수·빈 장, 폰 화면 잘림, 실측·시공 날짜)를 바꾸고 폰/인쇄 시험을 안 돌려 N-425 폰 잘림·수량 중복 표시를 CI에서야 알게 된 사고 재발 방지 — 3개 약 2분.
if [ -n "$DAH_PUPPETEER_PATH" ] && [ -n "$DAH_CHROME_PATH" ]; then
  echo "7/7 고객용 견적서 인쇄·폰 시험 3개"
  for t in tests/customer-doc-print-pages-check.js tests/customer-doc-mobile-layout-check.js tests/customer-doc-schedule-region-check.js; do node "$t" >/tmp/customerdoc-prepush.log 2>&1 || { grep -E "^❌" /tmp/customerdoc-prepush.log | head -8; echo "❌ $t 실패 — 인쇄·폰 화면을 확인하고 고친 뒤 푸시"; exit 1; }; done
else
  echo "7/7 ⚠️ 고객용 견적서 인쇄·폰 시험을 건너뜀(DAH_PUPPETEER_PATH·DAH_CHROME_PATH 없음) — 고객용 견적서를 바꿨다면 반드시 직접 돌린 뒤 푸시"
fi
echo "✅ 푸시 전 점검 통과 (전체 시험은 CI에서)"
