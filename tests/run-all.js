#!/usr/bin/env node
// tests/run-all.js
// 4단계 검증 프로토콜 중 "Phase 4 (전문 제작 수준 최종 점검)"에 해당하는
// 자동화 가능한 항목들을 한번에 실행합니다.
//
// 사용법 (레포 루트에서):
//   node tests/run-all.js dah-dashboard.html
//   node tests/run-all.js dah-estimate.html
//
// 참고: 권한별 검사(role-permission-check)는 dah-dashboard.html에만 해당됩니다.
//
// 2026-08-27 추가: 헤더/전체폭 레이아웃처럼 두 앱(견적서+대시보드) 모두에
// 영향을 주는 큰 구조 변경을 했다면, 이 스크립트와 별개로
//   node tests/full-role-device-audit.js dah-estimate.html dah-dashboard.html
// 를 한 번 더 돌린다(마스터/실장 x PC/모바일 x 두 앱 = 8조합 스모크 테스트).
// 두 파일을 동시에 받아야 해서 이 run-all.js의 단일 target 구조에는
// 안 넣고 별도 스크립트로 둠 - CHANGE_IMPACT_CHECKLIST.md 15번 참고.

const { execSync } = require('child_process');
const path = require('path');

const target = process.argv[2];
if (!target) {
  console.error('사용법: node run-all.js <html파일경로>');
  process.exit(1);
}

const scripts = [
  ['font-check.js', [target, '390']],
  ['font-check.js', [target, '1280']],
  ['scroll-check.js', [target, '390']],
  ['scroll-check.js', [target, '1400']],
  ['touch-target-check.js', [target]] // 터치타겟은 개념 자체가 모바일 전용이라 의도적으로 390px만 검사
];

if (/dah-dashboard/.test(target)) {
  // 2026-09-15(코드정리 중 발견 - run-all.js에 등록이 안 돼있던 기존
  // 테스트 파일 10개 재등록. 여러 세션이 동시에 이 저장소를 작업하면서
  // 병합 과정에서 scripts.push 등록 줄이 누락된 것으로 추정): 실제로
  // 돌려보고 통과하는 것만 등록함(staff-full-sweep류는 전체탐색형
  // 도구라 별개로 수동 실행하는 게 맞아서 제외).
  scripts.push(['add_modal_position_check.js', []]);
  scripts.push(['legacy-product-restore-check.js', []]); // 옛 견적 금액이 2배 이상으로 보이던 것
  scripts.push(['est-pays-parse-once-check.js', []]); // 저장 견적 반복 해석(고객 등록 4초 멈춤) 재발 방지
  scripts.push(['cloud_estimate_convert_check.js', []]);
  scripts.push(['modal_mobile_position_check.js', []]);
  scripts.push(['modal_pc_position_check.js', []]);
  scripts.push(['no_archive_hide_check.js', []]);
  scripts.push(['no_reentry_needed_check.js', []]);
  // 2026-09-15(코드정리 중 발견 - 8/24 이전 기준으로 짜여있던 테스트를
  // 최신 기준(isRejected는 명시적 'rejected'만)에 맞게 고쳐서 재등록)
  scripts.push(['est_archive_filter_check.js', []]);
  scripts.push(['est-unpaid-archive-check.js', [target]]);
  scripts.push(['as-doc-check.js', [target]]);
  scripts.push(['screen-audit-fixes-check.js', []]);
  scripts.push(['pipe-search-order-check.js', []]);
  scripts.push(['toast-tap-through-check.js', []]);
  scripts.push(['xhr_timeout_check.js', []]);
  scripts.push(['login-flow-check.js', [target]]);
  scripts.push(['master-login-bypass-check.js', [target]]);
  scripts.push(['role-permission-check.js', [target]]);
  scripts.push(['dashboard-data-check.js', [target]]);
  scripts.push(['multi-device-sync-check.js', [target]]);
  // 2026-09-22(선혜님 - "실장으로 로그인했을때 오류도 꽤 많았던거 같은데
  // 꼼꼼하고 더 많이 찾아" - Q번, 9/1 355c8ef 실제사고 "확인해보고
  // 검토하고 말하니?? 없잖아" - 담당자별 성과 토글이 홈 재렌더링마다
  // 닫힘으로 되돌아가던 버그를 지키는 테스트가 하나도 없었던 것 발견):
  // 헤더 클릭으로 펼친 뒤 renderHome(true)이 다시 실행돼도 펼침 상태가
  // 유지되는지 검증
  scripts.push(['staff-perf-toggle-persist-check.js', []]);
  scripts.push(['data-safety-check.js', [target]]);
  scripts.push(['race-condition-check.js', [target]]);
  scripts.push(['home-duplication-check.js', [target]]);
  scripts.push(['settings-memo-kanban-check.js', [target]]);
  scripts.push(['order-completeness-check.js', [target]]);
  scripts.push(['order-union-check.js', [target]]); // 2026-10-27 H-30 발주 항목 합집합(견적서 여러 건)
  scripts.push(['order-install-date-check.js', [target]]); // 2026-11-07 N-141b 시공일 = 시공 발주 완료(DB 규칙과 화면 일치)
  scripts.push(['est-list-wait-reason-check.js', [target]]); // 2026-11-12 N-162 견적서 목록 '시공준비중 대기 사유' 표시
  scripts.push(['lead-followup-check.js', [target]]);
  scripts.push(['customer-list-check.js', [target]]);
  scripts.push(['revenue-consistency-check.js', [target]]);
  scripts.push(['test-port-range-check.js', []]);
  scripts.push(['perf-revenue-cap-check.js', []]);
  scripts.push(['server-month-revenue-check.js', []]);
  scripts.push(['contract-count-first-deposit-check.js', []]);
  scripts.push(['server-received-amount-check.js', []]);
  scripts.push(['multi-estimate-revenue-check.js', []]);
  scripts.push(['staff-comparison-check.js', []]);
  scripts.push(['detail-structure-check.js', [target]]);
  scripts.push(['responsive-layout-check.js', [target]]);
  scripts.push(['alim_excel_calendar_check.js', []]);
  // 2026-08-29: 알림톡 v3 재작성(체크리스트 25번 - 새 외부시스템 붙이기 전
  // 검증 습관화) - 22개 문구 존재/변수치환누락/고아항목/결제링크UI 검증
  // 2026-09-11: 22개→13개 통합 재작성으로 옛 alim_v3_rewrite_check.js가
  // 참조하던 키(t43_deposit_card 등)가 전부 없어져서 폐기, 신규 테스트로 교체
  scripts.push(['alim_13_rewrite_check.js', []]);
  // 2026-09-11: 트리거감지 1단계(시점판단 로직) 검증 — D-1/재확인/재예약리셋 등
  scripts.push(['alim_trigger_timing_check.js', []]);
  // 2026-09-11: 신규리드 선착순 배정(미배정 풀 + 클릭해서 담당) 검증
  scripts.push(['unassigned_claim_check.js', []]);
  // 2026-09-15("코드 검사 꼼꼼하게 하자" 중 발견): 위 unassigned_claim_check.js가
  // 마스터 계정으로만 검증해서, 정작 이 기능(신규리드 선착순 배정)을 써야 할
  // 스태프 계정에서는 완전히 안 보이던 심각한 버그를 놓쳤었음 - 반드시 스태프
  // 관점으로 검증하는 테스트를 별도로 추가(체크리스트 37번 참고).
  scripts.push(['staff-claim-check.js', []]);
  // 2026-09-15("이제 누락된거는 없니?? 시뮬레이션 돌려보자"): 위 개별
  // 화면별 테스트들과 별개로, "한 명의 신규(미배정) 고객"이 홈/검색/캘린더/
  // 칸반/견적서목록 5곳에 전부 보이다가 담당을 가져가면 정확히 사라지는
  // 것까지 하나로 이어서 검증하는 종단간 시뮬레이션 - 각 화면을 따로
  // 고쳤을 때 놓치기 쉬운 "전체 흐름에서 어딘가 하나가 빠지는" 회귀를 잡음.
  scripts.push(['unassigned-lifecycle-e2e-check.js', []]);
  // 2026-09-15(선혜님 지시 - 침구/카펫/쿠션 등 배송전용 주문의 진행단계
  // 표시명을 "시공 안함(배송)" 선택 여부로 자동 변환): 내부 저장값은
  // 안 건드리고 화면 표시만 바꾸는 함수(getDisplayStageLabel)가 실제로
  // 화면에 뜨는 모든 곳(고객상세/검색/칸반)에 빠짐없이 적용됐는지,
  // 그리고 의도적으로 그대로 둔 곳(칸반 컬럼헤더)은 정확히 그것만
  // 남았는지 종단간으로 검증.
  scripts.push(['delivery-stage-label-check.js', []]);
  scripts.push(['delivery-only-line-check.js', []]);
  // 2026-09-16(선혜님 - "4번 하자"): 가벼운 타입체크(tsc --noEmit) -
  // 기존 코드 노이즈는 베이스라인으로 스냅샷 떠두고, 새로 생기는 오류만
  // 잡아냄(tests/typecheck-check.js 상단 설명 참고). target과 무관하게
  // 항상 같은 결과이므로 두 앱 어느 쪽으로 실행해도 동일하게 동작.
  scripts.push(['typecheck-check.js', []]);
  scripts.push(['no-new-debt-check.js', []]); // 2026-12-16 N-363: 새 전역 속성·최상위 변수·onclick이 늘면 실패(기준선 tests/debt-baseline.json)
  // 2026-09-21(선혜님 - "전문업체라면 어떻게 하겠니? 제대로 좀 해봐"
  // 요청으로 전체 스키마 재점검 중 발견한 심각한 회귀를 계기로 신설):
  // 코드가 estimates/customers에 쓰는 필드명이 실제 DB 컬럼과 일치하는지
  // 검증 - mock 기반 재현 테스트로는 원천적으로 못 잡는 유형의 버그를 잡음.
  scripts.push(['schema-consistency-check.js', []]);
  // 2026-09-17(GitHub Issue #5 - "다음 세션 작업" 확정 설계 구현): 발주정보
  // 입력 팝업 - 숨겨진 거래처 입력칸을 큰 팝업으로 채우는 새 기능.
  scripts.push(['vendor-info-popup-check.js', []]);
  // 2026-09-17(선혜님 - "내가 마스터인데 이런 글이 왜뜨지??"): 동시열람
  // 배너가 본인의 다른 탭/기기를 "다른 사람"처럼 표시하던 버그 수정 검증.
  scripts.push(['presence-banner-check.js', []]);
  // 2026-09-17(선혜님 - "견적서 복사하기가 안되는거 같은데 확인해봐"):
  // "복사해서 새로 만들기" 흐름 전체 종단간 검증 - 원본 견적을 덮어쓰지
  // 않고 진짜 별도 견적서(POST)로 생성되는지, 고객은 중복 안 생기는지.
  scripts.push(['copy-estimate-check.js', []]);
  // 2026-09-18(선혜님 - "시공을 안하는걸로 선택했는데도 알림 문구가
  // 저렇게 뜨네" / "제품금액을 1개 이상 넣으라고 하면서 저장이 안돼"):
  // 침구(기타품목)만 있는 견적서 저장 흐름 - hasProduct 검사가
  // #other-body를 빠뜨렸던 것과, 실측/시공 예정일 검증이 커튼/블라인드
  // 없어도 무조건 요구하던 것 둘 다 수정 검증.
  scripts.push(['bedding-save-check.js', []]);
  // 2026-09-18(선혜님 - "침구 러그는 결제가 50%가 아니라 100% 결제로
  // 해야하는데"): 커튼/블라인드 없이 침구만 있으면 계약금이 자동으로
  // 100%(총액과 동일)가 되는지, 커튼이 섞이면 다시 50%로 전환되는지 검증.
  scripts.push(['deposit-ratio-check.js', []]);
  // 2026-09-18(선혜님 - "이 견적서 다시 살려줘" / "인쇄가 왜이렇게
  // 되지??"): 예전 견적서를 불러와서 품목을 완전히 바꿔도 "저장 당시
  // 금액 고정"이 안 풀려서 인쇄/저장에 예전 스냅샷이 계속 나오던 버그.
  scripts.push(['unfreeze-estimate-check.js', []]);
  // 2026-09-21: "미수금" 계산이 견적서(dah_saved)와 고객레벨(customers
  // 테이블) 두 소스 중 하나만 보다가, 실제 입금 기록이 있는데도 전액
  // 미수금으로 잘못 표시되던 버그 검증 (김은/시험거 실사례로 발견)
  scripts.push(['received_amount_source_mismatch_check.js', []]);
  // 2026-09-21(선혜님 - "결제가 되어야 넘어가는거 아니야?? 구조를 확실히
  // 확인해봐" - 시험처 고객 사례): 결제 전(상담/가견적 단계)에 이미
  // 입력된 실측예정일이 캘린더에서 확정된 일정과 똑같이 보이던 문제 -
  // "미확정(결제 전)" 표시로 구분되는지 검증
  scripts.push(['cal-unconfirmed-schedule-check.js', []]);
  scripts.push(['customer-repurchase-no-duplicate-check.js', []]);
  scripts.push(['customer-add-same-name-single-confirm-check.js', []]);
  scripts.push(['customer-add-slow-timing-check.js', []]);
  scripts.push(['est-delete-preview-check.js', []]);
  scripts.push(['memo-draft-stale-check.js', []]);
  scripts.push(['contract-rule-single-source-check.js', []]);
  scripts.push(['received-amount-single-source-check.js', []]);
  scripts.push(['kanban-board-check.js', []]); // 2026-12-25: 진행현황 새 화면(탭·길게 눌러 끌기·보던 위치 유지·담당자 뱃지)
  scripts.push(['kanban-expected-amount-check.js', []]);
  scripts.push(['kanban-parked-hidden-check.js', []]);
  scripts.push(['kanban-done-limit-check.js', []]);
  scripts.push(['kanban-search-archived-check.js', []]); // 2026-12-10 N-292: 진행현황 검색에 보관 고객이 섞이지 않음
  scripts.push(['kanban-search-staff-filter-check.js', []]); // 2026-12-17 N-357: 진행현황 검색에도 실장 권한 필터(남의 고객 안 보임)
  scripts.push(['staff-other-customers-readonly-check.js', []]); // 2026-12-20 N-399~401: 실장 '다른 담당자 고객 보기만' — 화면용 목록·저장소엔 본인 담당만, 검색에만 읽기 전용 줄
  scripts.push(['consult-date-edit-check.js', []]); // 2026-12-21 N-412: 고객 상세 '상담일' 칸 눌러서 수정(마스터·실장 본인 담당)
  scripts.push(['kanban-more-search-stage-check.js', []]); // 2026-12-17 N-356: 검색 지우면 10장 복귀, 더 보기 뒤 단계 변경 시 칸 상태 유지(보호형·관찰형)
  scripts.push(['home-stale-lead-alert-check.js', []]);
  scripts.push(['pay-concurrent-edit-check.js', []]);
  scripts.push(['integrity-auto-note-check.js', []]);
  scripts.push(['scenario-customers-money-check.js', []]);
  scripts.push(['journey-consistency-check.js', []]);
  scripts.push(['whats-new-check.js', []]);
  scripts.push(['font-subset-check.js', []]);
  scripts.push(['estimate-delete-ux-check.js', []]);
  scripts.push(['integrity-rule-labels-check.js', []]);
  scripts.push(['reconcile-check.js', []]);
  scripts.push(['tax-export-check.js', []]);
  scripts.push(['view-security-invoker-check.js', []]);
  scripts.push(['refund-revenue-check.js', []]);
  scripts.push(['extra-pay-check.js', []]);
  scripts.push(['pay-draft-date-check.js', []]);
  scripts.push(['pay-save-customer-price-sync-check.js', []]);
  scripts.push(['save-changed-only-check.js', []]);
  scripts.push(['extra-pay-other-estimate-check.js', []]);
  scripts.push(['est-card-pay-badge-check.js', []]);
  scripts.push(['est-card-dates-mapping-check.js', []]);
  scripts.push(['refund-ui-check.js', []]);
  scripts.push(['refund-method-check.js', []]); // N-244 환불 방법·합계 환불
  scripts.push(['home-wide-layout-check.js', []]); // N-246 홈 PC 배치(점검 줄이 끼어도 목표 카드 맨 위)
  scripts.push(['home-todo-merge-check.js', []]); // N-247 홈 처리 필요 한 고객 한 줄·급한 순·5건+더 보기
  scripts.push(['refund-cases-check.js', []]); // 2026-10-28 H-13 환불 경우의 수(전액·잔금·마감월 거절 안내·실장 읽기 전용·환불 취소) 가짜 서버 시험
  // 2026-09-22("다 해야지"로 전 영역 재검사 - 결제탭 서버재확인과 같은
  // 계열): 발주탭도 로컬캐시만 보고 있어서 다른 기기 견적서의 발주
  // 품목을 놓칠 위험 발견 + 두 안전장치(결제탭/발주탭)끼리 캐시를 두고
  // 충돌하던 것도 함께 발견/수정
  scripts.push(['order-tab-server-verify-check.js', []]);
  // 2026-09-24(선혜님 - "카카오 등록 전에 한번 더 파자" - 알림톡 발송여부가
  // 결제탭/발주탭과 같은 계열로 로컬전용이던 것 발견): 다른 기기에서 보낸
  // 알림톡이 이 기기 로컬에도 반영돼 중복발송을 막는지 검증
  scripts.push(['alimtalk-sent-server-sync-check.js', []]);
  // 2026-09-21: 계약금만으로 총액이 다 채워진 경우 잔금 UI가 "완납"과
  // 앞뒤가 맞게 표시되는지 검증 (시험가 두번째 견적서 실사례로 발견)
  scripts.push(['no_balance_needed_ui_check.js', []]);
  // 2026-09-21: getLatestEstPay/getAllEstPays도 getReceivedAmount와
  // 같은 견적서-고객레벨 소스 불일치 함정이 있었음을 전수점검으로
  // 발견해서 같이 수정 - 검증
  scripts.push(['est_pay_source_fallback_check.js', []]);
  // 2026-09-21(근본원인 수정 - 김은/시험거 실사례): 결제탭이 "이 고객
  // 견적서가 있는지"를 로컬 캐시로만 판단하다가, 서버엔 있는데 로컬
  // 캐시엔 없는 경우(다른 기기 등) 예전 고객레벨 방식으로 조용히
  // 되돌아가던 문제 - 서버로 재확인 후 자동 교정하는지 검증
  scripts.push(['pay_tab_server_verify_check.js', []]);
  // 2026-09-21(선혜님 - "안전하게 해야지" 지시로 신설): 서버 재확인
  // 응답이 도착하는 도중 사용자가 이미 입력을 시작했으면 화면을
  // 재렌더링하지 않고 입력값을 보호하는지 검증.
  scripts.push(['pay-tab-input-protection-check.js', []]);
  // 2026-09-18: 위 테스트가 인위적으로 조건을 만들어 검증했다면, 이
  // 테스트는 실제 loadEstDbId 흐름 + 실제 삭제버튼 클릭 + 실제 인쇄까지
  // 전부 진짜로 재현 - 3가지 겹친 버그(얼림/실측시공비 잔존/계약금
  // 수동편집 보호)를 종단간으로 검증.
  scripts.push(['estimate-conversion-check.js', []]);
  // 2026-09-18(선혜님 - "안되잖아"): 인쇄시 편집화면의 계약금 요약
  // 카드(#lockable-rail-svc)가 .container 밖에 있어서 안 숨겨지던 버그.
  scripts.push(['print-hide-check.js', []]);
  scripts.push(['print-toast-hidden-check.js', []]);
  scripts.push(['home-reason-group-check.js', []]);
  scripts.push(['kst-date-check.js', []]);
  // 2026-09-18(선혜님 - "다 적어도 이렇게 뜨는데 왜 이래"): 원단
  // 거래처 자동완성에 가공소/블라인드/부자재가 섞여서 실수로 잘못
  // 선택하기 쉽던 문제 - 원단 전용 목록으로 분리해서 근본 해결.
  scripts.push(['fabric-vendor-list-check.js', []]);
  // 2026-09-18(선혜님 - "레일만 시공하려는건데" / "그럼 청구는 되지만
  // 실측이나 시공에서 안뜨잖아"): svc-body에 위치 칸 신설, 커튼 없이
  // 레일만 있는 경우도 실측/시공 의뢰서에 정확히 나오는지 검증.
  scripts.push(['rail-only-check.js', []]);
  // 2026-09-18(선혜님 - "코드정리하고 버그 없는지 확인해"): 위 rail-
  // only-check.js가 실측/시공의뢰서 반영을 검증했다면, 이건 저장→서버
  // 전송→다시 불러오기 전체 사이클에서 위치 정보가 안 사라지는지,
  // 그리고 hasProduct 검사도 svc-body를 인식하는지 검증.
  scripts.push(['rail-save-restore-check.js', []]);
  // 2026-09-19(선혜님 - "시험가님 견적서가 1개였는데 내가 한개를 더
  // 넣었어..."): 한 고객이 여러 견적서를 가지면 customers.price가
  // 최신 것으로만 덮어써지던 버그 - 다른 견적서 조회 후 합산되는지 검증.
  scripts.push(['customer-price-sum-check.js', []]);
  // 2026-09-19(선혜님 - "다시 열어보니 실측+레일비가... 이게 말이
  // 되니?????????"): 자동계산 svc 항목(실측비/시공비/레일)의 수동수정
  // 값이 저장/복원 시 실제로 보존되는지, 심각한 데이터 유실 버그였음.
  scripts.push(['svc-manual-override-check.js', []]);
  // 2026-09-19(선혜님 - "안됐잖아!!!!!"): 위 svc-manual-override-check가
  // 놓친 "인쇄까지 확인" 경로 - 단가 override시 수량이 곱해져 최종
  // 금액이 부풀려지던 진짜 버그를 여기서 발견·수정.
  scripts.push(['svc-override-qty-print-check.js', []]);
  // 2026-09-19(선혜님 - "그게 중요하니??? 금액이 차이가 나는게 말이
  // 안되는데"): applyFrozenBreakdown()에 근본 안전장치 - 저장된 총액이
  // 지금 화면 재계산과 안 맞으면 얼림을 아예 적용 안 하고 재계산값을 둠.
  scripts.push(['frozen-total-sanity-check.js', []]);
  // 2026-09-21(선혜님 - "니가 한 자료 계속 똑같은 문제가 생기지
  // 무조건 원인 찾아!!" - 시험하 견적서 재발 조사): 저장 요청이
  // 영원히 응답 없으면 버튼이 영구히 잠기던 치명적 경로 - 타임아웃
  // 으로 해결됐는지 검증(16초 이상 걸리는 느린 테스트).
  scripts.push(['save-timeout-unlock-check.js', []]);
  // 2026-09-21(선혜님 - "계약금은 100만원 걸었는데 왜 이게 불일치
  // 하지????이거 예전에도 같은 오류 있었잖아"): 계약금 입력창과
  // 요약표시(검은 박스)가 항상 일치하는지 검증(즉시/4초뒤 재확정 둘 다).
  scripts.push(['deposit-summary-sync-check.js', []]);
  // 2026-09-19(선혜님 - "레일이 여러개면 묶어서 정리가 안되니 너무
  // 복잡한데??"): 레일·시공비 요약 카드에서 같은 항목이 개수만큼
  // 그대로 반복되던 것을 "N개"로 묶어서 정리.
  scripts.push(['svc-summary-grouping-check.js', []]);
  // 2026-09-11: 감사로그(변경이력) 조회 화면 검증
  scripts.push(['audit_log_check.js', []]);
  // 2026-09-11: AS 관리 화면(GitHub 이슈#4) — 접수 등록/상태변경 검증
  scripts.push(['as_management_check.js', []]);
  // 2026-09-11: 네이버예약 붙여넣기 자동채우기 검증
  scripts.push(['naver_paste_parse_check.js', []]);
  // 2026-09-14: 4번/7번 가견적·확정견적서 발송 시 최신 견적ID 자동조회 검증
  scripts.push(['estimate_link_autofetch_check.js', []]);
  // 2026-09-14: 견적서 링크가 오래된(오늘 아닌) 견적을 가리킬 때 경고배너 검증
  scripts.push(['estimate_stale_warning_check.js', []]);
  // 2026-09-14: 소통(알림톡) 탭 UX 개선 검증 - 발송라벨/기본접힘/중복제거
  scripts.push(['alim_tab_ux_check.js', []]);
  // 2026-09-14: 정보탭/소통탭 "지금 할 일" 개수 일치 검증 (서로 다른 로직 쓰던 버그)
  scripts.push(['alim_todo_consistency_check.js', []]);
  // 2026-09-15: 로그인 토큰이 자동갱신될 때 실시간 동기화 채널에도 새
  // 토큰이 반영되는지 검증 (예전엔 최초 토큰 그대로 굳어있다가 만료후
  // 계속 연결실패하던 버그)
  scripts.push(['realtime_token_refresh_check.js', []]);
  // 2026-09-15: 견적서 이력/복원 기능 검증 (DB 트리거로 자동 백업된
  // 이전 버전을 화면에서 보고 복원할 수 있는지)
  scripts.push(['estimate_history_restore_check.js', []]);
  // 2026-09-15: 정보탭 개선 검증 - 중복금액 병합/버튼 정리(⋮메뉴)
  scripts.push(['info_tab_polish_check.js', []]);
  // 2026-09-14: 진행 단계 표시가 "N/전체" 숫자 형식으로 정확히 나오는지 검증
  scripts.push(['stage_progress_number_check.js', []]);
  // 2026-09-14: 6번 결제안내 버튼 URL("https://#{결제링크}")이 저장된
  // 링크값과 합쳐질 때 "https://https://" 이중 접두어가 안 생기는지 검증
  scripts.push(['payment_link_button_check.js', []]);
  // 2026-09-15: "새 견적서" 버튼이 이전 고객의 확정상태를 초기화하는지
  // 검증 - 시험머 고객 사례("데이터 다 날아감")로 발견
  scripts.push(['confirm_state_reset_check.js', []]);
  // 2026-09-22(선혜님 - "더하기 계산이 안맞는게 더 문제야" - 시험나 고객
  // 견적서 실사례): 요약카드(renderSvcSummary)가 행 추가/자동생성 때만
  // 갱신되고, 기존 행 단가를 직접 고치거나 복제/삭제할 때는 안 갱신되던
  // 문제 + 복제본이 자동관리 태그를 물려받아 원본과 혼선 생기던 문제
  scripts.push(['svc-summary-sync-check.js', []]);
  // 2026-09-22(진짜 근본원인 발견 - "서울 시공비 40,000원" 사건): 실측비
  // 칸 옆 시공비 칸에 실수로 다른 값을 잘못 입력해도 화면상 자동계산값과
  // 구분이 안 되던 문제 - 직접수정시 눈에 띄는 표시가 붙는지 검증
  scripts.push(['manual-override-visual-marker-check.js', []]);
  // 2026-10-01(선혜님 - 시험다 고객 사례 "실제 도로명주소를 넣었는데 상세주소만
  // 저렇게 보이는거야"): "정규식으로 추측해서 쪼갠다"는 방식(splitAddrDetail)
  // 자체를 완전히 제거하고 전체 주소를 그대로 보존하는 방식으로 교체 -
  // split-addr-detail-check.js는 그 제거된 함수의 단위테스트라 함께 삭제하고
  // addr-no-split-check.js로 교체.
  scripts.push(['addr-no-split-check.js', []]);
  // 2026-10-02(선혜님 - 시험사 고객 사례 "주소 왜 여전히 안되냐 너 확인한거 맞다면서!!"):
  // 진짜 원인은 불러오기 로직이 아니라 c-addr 입력칸이 자유 타이핑 가능했던 것 - readOnly +
  // 클릭시 자동 주소검색 연결로 전환, 재발 감시.
  scripts.push(['addr-input-readonly-check.js', []]);
  // 2026-10-02(선혜님 - "검색을 항상 눌러서 적은거야" 지적으로 발견한 진짜 전파 경로):
  // "최근 주소" 칩으로 과거의 깨진 주소가 재사용되는 걸 막는지 회귀 감시.
  // 2026-10-02(선혜님 - "검색결과 선택하고~ 최근주소는 쓰지도 않았다" 지적으로 발견한 진짜
  // 원인): Daum 우편번호 API의 autoRoadAddress fallback 누락 - 정상 검색 흐름에서도 발생
  // 가능했던 버그. 재발 감시.
  scripts.push(['daum-autoroadaddress-fallback-check.js', []]);
  scripts.push(['addr-building-name-check.js', []]);
  // 2026-10-02(선혜님 - "시험다/시험사 결제했는데 상담에 뜨니, 쌍둥이 함수도 찾고
  // 앞으로 이런 버그 안생기게 하는 방향도 찾아" 요청으로 구조 개선): customers
  // deposit/balance 동기화는 이제 DB 트리거가 전담 - JS에 그 책임이 다시 생기면 잡아냄.
  scripts.push(['no-js-side-payment-sync-check.js', []]);
  // 2026-10-02(선혜님 - "전문업체 기준으로 확인해" / "해결방법은 뭔데" 요청으로
  // 추가): 매일 자동 이상탐지 스캔(dahScanForDataIntegrity)에 오늘 발견한 3가지
  // 사고 패턴이 정확히 반영되는지, 그리고 "최근 7일" 필터로 경고피로가 방지되는지
  // 감시.
  scripts.push(['daily-scan-anomaly-detection-check.js', []]);
  // 2026-10-04(선혜님 - "오류 없는거 확실해??? 전수검사!!" 요청으로 추가): Apps
  // Script 파일 전체(브라우저 테스트 대상 밖이라 기존 회귀망에서 완전히 벗어나
  // 있었음)에서 issues/report 선언누락 같은 숨은 ReferenceError를 ESLint로 전수
  // 감시.
  scripts.push(['apps-script-lint-check.js', []]);
  // 2026-10-06(선혜님 - 매일 아침 issues is not defined 실패 메일, "해결해"): 정적 검사(린트)만으로는 부족해서, 구글 서비스를
  // 가짜로 대체한 환경에서 dahDailyBackup()을 실제로 끝까지 실행(정상/이상 데이터/점검 하나가 죽는 날)해 검증.
  scripts.push(['apps-script-run-check.js', []]);
  // 2026-10-05(선혜님 - "주소 해결됐다고하지만 주소 여전히 오류야 제대로 확인해", 시험너 고객 재발):
  // 기본주소 없이 상세주소만 저장되는 사고(맨 앞 공백 서명)를 견적서 화면/고객추가 모달 양쪽에서 차단.
  scripts.push(['addr-empty-base-guard-check.js', []]);
  // 2026-10-06(선혜님 - "상세주소랑 따로 넣어도 왜 이렇게 뜨지?? 이 오류 여러번 말했지??", 9/15부터 반복): 상세주소를 따로 저장(addr_detail)하고
  // 모달/견적서 화면이 정확히 다시 나눠 보여주는지 + 최근 주소 칩 제거 확인.
  scripts.push(['addr-detail-roundtrip-check.js', []]);
  // 2026-10-06(선혜님 - "어떻게 하면 니가 오류를 찾을 수 있을까"): 저장·열기 때 화면 상태를 서버에 영수증으로 남기는 장치(전송 실패 시 기기 보관·재전송 포함).
  // 2026-10-06(선혜님 - 시험바님 견적서 "저장 눌렀어, 프린트까지 했는데" 서버엔 없음): 서버가 받았을 때만 저장됨 표시 + 인쇄·PDF 전 저장/확인(고객용·실측요청서·발주서 공통).
  scripts.push(['estimate-save-integrity-check.js', []]);
  scripts.push(['save-receipt-check.js', []]);
  // 2026-10-07(선혜님 - 17:30경 저장을 눌렀는데 서버에 요청 0건): 저장 버튼 눌림 관측(가림/비활성/저장 미시작/로그인 덮개/탭 상태, 기기 순환 기록 + 서버 전송). 현실적인 로그인 + 실제 클릭으로 시험.
  scripts.push(['obs-click-watch-check.js', []]);
  scripts.push(['est-scroll-jump-obs-check.js', []]);
  scripts.push(['est-diag-switch-check.js', []]);
  scripts.push(['est-touch-total-bar-check.js', []]);
  scripts.push(['est-touch-class-check.js', []]); // 2026-12-15 N-343: 아이패드 데스크톱 표기에서도 합계 바 끄기(html.dah-touch)
  // 2026-10-06(선혜님 - 칸반엔 100만원만 받았다고 뜨는데 결제 탭은 완납, 여러 번 전달): 로그인 토큰 만료 순간에 저장하면 401로 거절돼 서버에 안 닿던 문제 -
  // 401 재시도 / 요청 전 갱신 / 동시 갱신 합치기 / 갱신 실패 시 무한 루프 없음 / 결제 저장 실패 경고를 실제 화면에서 검증.
  scripts.push(['auth-expiry-retry-check.js', []]);
  // 2026-10-01(선혜님 - "전문가입장에서도 보라니깐 놔둬도 될 정도이니??" 지적으로 재점검):
  // 견적서 공개보기가 테이블 전체 직접조회 대신 좁은 rpc 함수만 쓰는지 회귀 감시.
  scripts.push(['public-estimate-view-narrowed-check.js', []]);
  // 2026-10-01(선혜님 - 시험나 고객 "컴퓨터에서는 결제완료, 아이패드에서는
  // 미수금" 신고): est가 있으면 customers 테이블 동기화가 영원히 안 되던
  // 문제를 고친 뒤 회귀 감시.
  scripts.push(['customer-level-pay-sync-check.js', []]);
  // 2026-10-01(선혜님 - "시험나 외 다른 고객이 문제있는건 확인 가능하니?? 쌍둥이 함수
  // 모두 확인해" - 배포 전 실제 DB 전수조회로 발견한 긴급 위험): 레거시 고객(견적서엔
  // 입금기록 0, customers 레벨에만 과거 거액 입금)이 새 견적서에 결제 입력시 과거
  // 기록이 지워지지 않는지 감시.
  scripts.push(['legacy-customer-pay-protection-check.js', []]);
  // 같은 세션에서 발견한 쌍둥이: customers.price/performance_revenue 동기화도 다른
  // 견적서 합계 조회가 실패하면 0으로 간주해 과거 누적금액을 지울 위험이 있었음 - 감시.
  scripts.push(['customer-price-sum-fail-protection-check.js', []]);
  // 2026-09-22(선혜님 - "선금 75만원 입력했는데 왜 또 50%로 뜨니?? 아까도
  // 물어본건데" - 시험나 실사례): 품목표 수정시 "얼려둔 예전 스냅샷"
  // 보호를 푸는 로직이 "사용자가 방금 직접 입력한 계약금" 보호까지
  // 같이 지워버려서 50% 자동계산이 실제 입금액을 덮어쓰던 문제
  scripts.push(['deposit-manual-protection-check.js', []]);
  // 2026-09-22(선혜님 - "확정을 해도 자꾸 풀리는데?? 왜 자꾸 같은 오류가
  // 생기지" - 시험나 실사례): loadEstDbId URL로 견적서를 불러올 때
  // 저장된 실제 계약금을 화면에 채우는 코드가 아예 없어서, 인쇄화면이
  // 매번 50% 자동추정치로 표시되던 문제
  scripts.push(['est-load-deposit-restore-check.js', []]);
  scripts.push(['multi-estimate-deposit-check.js', []]); // 2026-10-29 N-44 견적 2건 이상 고객: 열기·복사·고객불러오기에서 계약금이 '이 견적 입금'이어야 함(고객 합계가 덮어쓰면 실패, 1건 고객 대조 2종)
  scripts.push(['print-deposit-balance-real-check.js', []]);
  scripts.push(['restore-option-row-dup-check.js', []]);
  scripts.push(['open-mismatch-banner-check.js', []]);
  scripts.push(['auto-freeze-check.js', []]);
  // 2026-09-22(선혜님 - "저거까지 봐야 하는거 아니야?? 관련된 경로 모두
  // 확인해"로 전 경로 재점검 - loadEstDbId 안에 비동기로 별도 실행되는
  // 고객레벨 계약금 복원 콜백이 먼저 채워진 값을 나중에 작은/오래된
  // 값으로 덮어쓸 수 있던 경쟁상태 발견): applyRealDepositToForm에
  // 다운그레이드 방지 가드 추가로 모든 호출 경로 한번에 안전해짐
  scripts.push(['deposit-race-downgrade-check.js', []]);
  // 2026-09-22(선혜님 - "안바뀌엇고 열면 자꾸 50%로 된다니깐" - 시험나
  // 실사례 끝까지 추적한 진짜 최종 원인): 할인쿠폰이 있는 견적서를 불러올
  // 때, 할인 복원이 계약금 복원보다 먼저 실행되면서 생기는 "보호 안 된
  // 임시 50%값"을 방금 위에서 만든 다운그레이드 방지 가드가 "이미 있는
  // 진짜 값"으로 착각해 진짜 계약금을 거부하던 문제 + 품목 복원 과정
  // 자체가 "사용자 편집"으로 오인되던 문제(isRestoringEstimate 플래그로 해결)
  scripts.push(['deposit-with-discount-restore-check.js', []]);
  // 2026-09-22(선혜님 - "PC에서 확정을 하고 핸드폰에서 보면 확정이
  // 풀려있어" - 시험나 실사례): estimate_status가 확정 버튼(estimateConfirmedAt)
  // 과 무관하게 "가견적서/최종견적서" 탭 상태만 보고 저장되던 문제
  scripts.push(['estimate-status-confirm-sync-check.js', []]);
  // 2026-10-10(선혜님 - 확정이 누가/왜 풀렸는지 알 수 없었음): 확정 취소 시 사유 선택 필수 + 입금 경고 + 영수증 기록.
  scripts.push(['unconfirm-reason-check.js', []]);
  // 2026-10-17(선혜님 - 시험너 "확정을 눌러도 가견적으로 바뀜"): 확정/해제 즉시 서버 저장 + 서버 확정을 화면이 덮어 지우지 않음
  scripts.push(['confirm-persist-check.js', []]);
  scripts.push(['code-stale-check.js', []]);
  scripts.push(['dash-code-stale-check.js', []]);
  // 2026-09-22(선혜님 - "비슷하게 예상되는 다른 오류들에 대해 찾아봐"로
  // 발견 - 정확히 같은 계열): 구글시트 동기화/로컬캐시 저장에도 확정
  // 버튼이 아니라 탭 상태만 보고 확정여부를 정하던 문제가 2곳 더 있었음
  scripts.push(['confirm-status-consistency-check.js', []]);
  // 2026-09-22(선혜님 - "2번과 3번 확실히 고쳐" - 주소분리가 9/15 두 번,
  // 오늘까지 세 번 재발한 근본 대응): 추측 알고리즘을 더 다듬는 대신,
  // 주소검색 완료 즉시 상세주소 칸으로 자동 포커스 이동시켜 애초에
  // 추측이 필요 없게 함
  scripts.push(['addr-detail-autofocus-check.js', []]);
  // 2026-09-22(선혜님 - "위에 중복된 오류들 정리한것 해결을 먼저" - 체크리스트
  // 35번 "발주서 카테고리는 항상 세트"가 자동검사 없이 글로만 있던 것 확인
  // 후 신설): 원단/캔가공소/레일자재/블라인드 4개 카테고리가 항상 일관되게
  // 처리되는지(전체보기에서 특정 카테고리만 누락되는 회귀 등) 검증
  scripts.push(['vendor-category-set-consistency-check.js', []]);
  // 2026-09-22(선혜님 - "위는 확실히 직접 확인하고 근본적으로 처리한거니"
  // 재확인 - M번(iOS 지연호출)이 grep 정적분석만이었던 걸 인정하고 실제
  // 실행 테스트 신설): window.print()가 클릭과 같은 태스크 안에서(5ms
  // 이내) 동기 호출되는지 실측 - 비동기 지연되면 iOS 사파리가 조용히 차단함
  scripts.push(['ios-print-timing-check.js', []]);
  // 2026-09-22(선혜님 - "실장으로 로그인했을때 오류도 꽤 많았던거 같은데
  // 꼼꼼하고 더 많이 찾아" - O번, 9/1 bb58be6 실제사고 "다른 담당자
  // 견적서 다시보기시 이름이 잘못 찍히던 버그"를 지키는 테스트가 하나도
  // 없었던 것 발견): loadEstDbId로 다른 담당자 견적서를 열어도 c-staff가
  // 정확히 복원되는지(기본값 장선혜로 안 빠지는지) 검증
  scripts.push(['est-load-staffname-restore-check.js', []]);
  scripts.push(['orig-staff-tag-check.js', []]);
  scripts.push(['orig-staff-tag-browser-check.js', []]);
  // 2026-09-22(선혜님 - "쌍둥이 버그 잡아볼까? 예전에 이 문제가 있었는데
  // 또 생기는 이유도 확인해봐"): "확정" 개념이 9/14(공개보기 페이지),
  // 오늘(대시보드/견적서 앱)까지 최소 3번 서로 다른 필드로 잘못 판별돼
  // 재발한 패턴 - 앞으로 또 재발하면 자동으로 잡히게 정적 검사 신설
  scripts.push(['confirm-source-of-truth-check.js', []]);
  // 2026-09-22("다 해야지" 전영역 재검사): est-doc-customer.js에도 구글드라이브
  // 저장여부가 탭 상태로 판별되던 같은 계열 버그 발견/수정
  scripts.push(['drive-save-confirm-check.js', []]);
  // 2026-09-22("쌍둥이함수까지 찾아" 지시로 발견): est-doc-customer.js
  // (고객용 문서)가 renderSvcSummary(내부화면)와 똑같은 4그룹 분류를
  // 각자 다른 기준으로 따로 계산하고 있어서 서로 다른 금액이 나올 수
  // 있던 구조를 categorizeSvcRow 공용함수로 통합 - 검증
  scripts.push(['svc-categorize-unify-check.js', []]);
  // 2026-09-21(선혜님 - "전문업체는 원인을 어떻게 찾을까"로 저장 흐름
  // 전 구간 재점검 - 로그가 아예 없던 조기종료 지점(버튼 고착) 발견해
  // 수정 + 15초 이상 고착시 자동복구까지 추가): 검증
  scripts.push(['save_button_stuck_recovery_check.js', []]);
  // 2026-09-15: 편집세션 상태 리셋을 "레지스트리 객체" 구조로 통합 -
  // 새 변수가 생겨도 이름만 등록하면 자동으로 리셋되는지 검증
  scripts.push(['est_session_reset_registry_check.js', []]);
  // 2026-08-29(선혜님 제안 - "1번도 2번도 아니고 자동 감시 테스트를
  // 만들자"): 대시보드/견적서 앱은 서로 다른 도메인이라 코드 공유가
  // 안 되고, 같은 목적의 로직이 양쪽에 따로 구현되면서 한쪽만 고치면
  // 조용히 어긋나는 문제(fmtPhone, 실측의뢰서 그룹핑 로직 등)가 오늘
  // 실제로 있었음. 양쪽 파일을 다 확인하는 특수한 테스트라, 중복 실행
  // 방지를 위해 dah-dashboard 대상일 때 한 번만 돌림(target 인자 자체는
  // 안 쓰고 dash-*.js/est-*.js 전체를 직접 스캔함).
  scripts.push(['cross-app-twin-check.js', []]);
  // 2026-09-14(선혜님 지시 - "쌍둥이함수 찾아", 정보탭↔소통탭 "지금 할
  // 일" 불일치 버그로 발견): 대시보드 "안에서" 같은 판단을 두 곳에
  // 따로 구현하는 문제는 cross-app-twin-check.js로는 못 잡음 - 별도
  // 감시 테스트 신설.
  scripts.push(['intra-app-twin-check.js', []]);
  // 2026-09-06(선혜님 지시 - "지금 하자", 전문업체 기준 개선점으로
  // "새로 만든 안전장치에 영구 테스트가 없다"는 걸 해결하기 위해 추가):
  // shared-staging-guard.js(스테이징 쓰기차단 안전장치)도 두 앱이 공유하는
  // 파일이라 cross-app-twin-check.js와 같은 이유로 한 번만 돌림.
  scripts.push(['staging-guard-check.js', []]);
  // 2026-09-19(선혜님 - "완납 표시가 제대로 표시 되야 하는데 그런게
  // 없네"): 결제 관리 화면에 선금+잔금=총액이면 완납 배지 표시 신설.
  scripts.push(['paid-badge-check.js', []]);
  // 2026-10-10(선혜님 - 잔금 남음/딱 맞음을 칸반·목록에서도 눈으로 확인): getPayStatus 공용 판정 + 칸반/목록 표시.
  scripts.push(['pay-status-chip-check.js', []]);
  // 2026-10-10(선혜님 - 성과매출은 지난달 숫자가 안 바뀌어야 한다): 월 마감 저장·고정·마스터 전용.
  scripts.push(['month-close-check.js', []]);
  scripts.push(['pay-history-check.js', []]);
  scripts.push(['pay-history-ui-check.js', []]);
  scripts.push(['save-conflict-modal-check.js', []]);
  // 2026-09-19(선혜님 - "2건에 대한 건 없고 이거뿐이야" → "그래야지"):
  // "진행중인 견적" 요약이 최신 견적서 하나가 아니라 전체 합계로
  // 표시되는지 검증.
  scripts.push(['ongoing-est-sum-check.js', []]);
  // 2026-09-21(선혜님 - "견적서 확인을 누르면... 제일 마지막 견적만
  // 확인이 되고 있어"): 견적서 2건 이상이면 선택 모달이 뜨는지 검증.
  scripts.push(['estimate-picker-check.js', []]);
  // 2026-09-21(선혜님 - "결제 화면이 무슨 견적서에 대한 결제건인지
  // 확인이 안되게 되어있고"): 견적서 다건 합계 안내 표시 검증.
  scripts.push(['pay-multi-estimate-check.js', []]);
  // 2026-09-21(선혜님 - "그럼 언제 하라는거지??????" - 견적서별 결제
  // 관리로 구조 전환): 견적서 각각에 결제 저장/표시, 미수금·받은금액
  // 계산 5곳 통일 검증.
  scripts.push(['pay-per-estimate-check.js', []]);
  scripts.push(['pay-est-customer-lock-refresh-check.js', []]);
  scripts.push(['stale-watch-check.js', []]);
  scripts.push(['cust-lock-adopt-cache-check.js', []]);
  // 2026-10-11: 홈 "데이터 점검" 카드(DB 이상 데이터 뷰를 읽어 이상 있을 때만 표시) 검증
  scripts.push(['integrity-banner-check.js', []]);
  // 2026-10-13(시험바 사례): 견적서 삭제 후 고객 금액·잠금값이 서버 값으로 갱신되는지
  scripts.push(['estimate-delete-refreshes-customer-check.js', []]);
  scripts.push(['unpaid-per-estimate-check.js', []]);
  // 2026-09-21(선혜님 - 시험러/시험하 고객 실제 발생 확인): 실측/시공
  // 예정일 수정시 예전 "미정" 플래그가 안 지워지던 버그 검증.
  scripts.push(['date-tbd-clear-check.js', []]);
  // 2026-09-21(선혜님 - "위 내용 코드 정리해줘 버그가 많을꺼 같은데"
  // 전수 점검 중 발견): 견적서 단위 결제가 매출차트/처리필요배지에도
  // 정확히 반영되는지 검증(매출 계산과 미수금 판단의 핵심 회귀 방지).
  scripts.push(['est-based-pay-sync-check.js', []]);
  // 2026-09-22(선혜님 - "코드정리 싹 해봐" 요청으로 전수 점검 중 발견):
  // 다음 5개 테스트가 실제로는 유효한 회귀 검증인데 run-all.js 등록이
  // 통째로 빠져 있어서, 지금까지 한 번도 CI에서 실행된 적이 없었음 -
  // 확인 과정에서 실제 결함(payment_order_gating: 타이밍 문제,
  // customer_count_label: 검증하던 기능 자체가 정책변경으로 사라짐,
  // detail_tab_overflow/grouped_todo/order_data_gap: 시나리오가 그 뒤
  // 바뀐 로직과 안 맞음)도 함께 발견해서 수정한 뒤 등록.
  scripts.push(['payment_order_gating_check.js', []]);
  scripts.push(['customer_count_label_check.js', [target]]);
  scripts.push(['detail_tab_overflow_check.js', [target]]);
  scripts.push(['grouped_todo_check.js', [target]]);
  scripts.push(['order_data_gap_check.js', [target]]);
  // 2026-09-22(선혜님 - "누락된거는 없니??" 재확인 요청으로 발견):
  // 오늘 실제 버그(0원 결제저장 미차단, prompt 다이얼로그 처리, 검증
  // 결과 무관 exit(0))를 직접 고쳤던 파일인데 등록을 깜빡했음 - 이
  // 파일은 다른 테스트들과 달리 target(html경로)이 아니라 뷰포트
  // 폭(width)을 인자로 받고 dah-dashboard.html을 내부에 고정해서 씀
  // (다른 회귀 방지: target 문자열을 그대로 넘기면 parseInt가 NaN이
  // 되어 항상 기본값 390(모바일)으로만 조용히 실행되고 PC는 한 번도
  // 검증이 안 되는 상태였음 - 반드시 '390'/'1024' 같은 폭 문자열로).
  scripts.push(['full_lifecycle_simulation.js', ['390']]);
  scripts.push(['full_lifecycle_simulation.js', ['1024']]);
  // daily-error-digest-filter-check.js(db74ef2, 다른 세션이 신설)도
  // 등록이 빠져있었음 - 함께 등록.
  scripts.push(['daily-error-digest-filter-check.js', []]);
  // 2026-09-22(선혜님 - "누락된거는 없니??" 재확인 중 다시 발견): 다른
  // 세션이 만든 데이터 정합성 자동점검(dahScanForDataIntegrity) 로직
  // 검증 테스트도 등록이 빠져있었음 - 함께 등록.
  scripts.push(['data-integrity-scan-check.js', []]);
  // 2026-09-22: 이 확인(테스트 등록 누락 자동감지) 자체도 등록 - 앞으로
  // 새 테스트를 만들고 등록을 깜빡하면 CI가 바로 잡아주게 함.
  scripts.push(['registration-check.js', []]);
  // 2026-09-22(선혜님 - "근본적으로 수정할 부분을 설계해봐"): 핵심 개념
  // 레지스트리(CONCEPT_REGISTRY.json)가 실제 코드/테스트와 어긋나지
  // 않는지 - 오늘 발견한 10개 계보의 공통 원인("이 개념이 어디 있는지
  // 사람이 기억에만 의존")에 대한 근본 대응
  scripts.push(['concept-registry-check.js', []]);
  // 2026-09-24(선혜님 - "우리 설계를 탄탄하게 하는 방법은?" - 원칙2 "로컬은
  // 캐시일 뿐, 서버가 진실"을 자동 감시로 전환): 새로 생기는 dah_ 로컬저장소
  // 키가 서버동기화 흔적 없이 방치되면 경고 - 결제/발주/알림톡 세 사건이
  // 이 패턴이었음. 실행 중 dah_photos(최초 커밋부터 UI 없이 방치된 미완성
  // 기능) 실제로 찾아냄.
  scripts.push(['local-only-storage-check.js', []]);
  // 2026-09-24(선혜님 - "이렇게 나누면 나중에 내가 힘들어지니? 안힘들게 하는 법도 찾아"):
  // 파일을 나눈 뒤 생기는 두 가지 불편을 자동으로 막음 -
  // (1) 새 파일을 HTML 태그/타입체크 설정에 등록하는 걸 깜빡함 → 등록 검사
  // (2) "이 기능이 어느 파일에 있지?"를 찾기 어려워짐 → 자동 생성 코드 지도(CODE_MAP.md)가
  //     낡으면 알려줌
  scripts.push(['file-registration-check.js', []]);
  scripts.push(['code-map-check.js', []]);
  // 2026-09-28(선혜님 - "전문업체서 잡으면 어떻게 하겠니" - est-save.js는 재발 버그가 가장 많이
  // 몰린 파일): 저장 로직의 "지금 동작"(서버로 나가는 요청/확인창/토스트/로컬저장)을 8개
  // 시나리오로 기록해두고, 앞으로 이 코드를 고칠 때 글자 하나라도 달라지면 알려줌.
  scripts.push(['save-golden-master-check.js', []]);
  // 2026-09-30(선혜님 - "지금 고쳐야지" - 시험가 견적서 사례로 발견한 근본원인): 재시도 큐가
  // 0건 반영(권한문제/동시저장충돌)을 성공으로 착각하고 조용히 삭제하던 버그를 고침 - 회귀 감시.
  scripts.push(['est-retry-queue-golden-master-check.js', []]);
  scripts.push(['est-retry-queue-lock-check.js', []]); // 2026-10-15 재시도 큐 동시편집 잠금
  scripts.push(['extra-pay-closed-month-check.js', []]); // 2026-10-28 H-28① 추가결제 화면의 마감월 거절(저장·삭제) 버튼 동작
scripts.push(['pay-closed-month-local-rollback-check.js', []]); // 2026-10-28 H-28② 결제 칸에서 마감월 거절 뒤 이 기기 값이 서버 값으로 돌아오는지(관찰+역검증: 재열기 제거 시 실패)
scripts.push(['staff-reduce-deposit-check.js', []]); // 2026-10-28 H-34② 이미 기록된 선금을 줄이려 할 때 DB 거절 문구 안내+이 기기 값 복구(역검증: 마스터 문구 분기를 끄면 2건 실패)
scripts.push(['no-public-repo-url-check.js', []]); // 2026-10-29 N-39 화면·인쇄물이 공개 저장소 주소를 쓰지 않는지(비공개 전환 대비, 역검증: 옛 주소로 되돌리면 실패)
  scripts.push(['closed-month-reject-check.js', []]); // 2026-10-26 H-17 마감월 입력 거부 시 재시도 큐·재로그인 오인 방지
  scripts.push(['est-first-save-closed-month-check.js', []]); // 2026-10-27 H-28① 견적서 첫 저장 경로의 마감월 거절 처리
  scripts.push(['stage-auto-note-check.js', []]); // 2026-10-26 N-12 고객상세 자동 이동 안내
  scripts.push(['est-retry-queue-already-saved-check.js', []]); // 2026-10-23 재시도 대기 중복·이미 저장된 내용 허위 실패 방지
  scripts.push(['memo-concurrent-edit-check.js', []]); // 2026-10-15 메모 동시편집 충돌방지
  scripts.push(['est-register-customer-dup-check.js', []]); // 2026-10-25 견적에서 고객 등록 중 연결 실패 후 재시도 중복 방지(전수표 T-09)
  scripts.push(['staff-offboard-failure-check.js', []]); // 2026-10-25 담당자 퇴사 이관 실패시 완료 표시·로그인 차단 방지(전수표 T-12)
  scripts.push(['restore-customer-failure-check.js', []]); // 2026-10-25 고객 복구 실패·대상 불명 시 거짓 성공·이름 폴백 방지(전수표 T-14)
  scripts.push(['survey-to-customer-script-check.js', []]); // 2026-10-25 설문→고객 자동등록: 등록 거절시 유실 방지·중복 조회 실패시 미룸·전화 표기 차이(전수표 T-15)
  scripts.push(['no-master-pw-upload-check.js', []]); // 2026-10-25 비밀번호류를 서버 설정표에 올리지 않음(전수표 T-19)
  scripts.push(['schema-contract-check.js', []]); // 2026-10-26 조회 주소의 표·열 이름이 실제 DB에 있는지(스키마 계약)
  scripts.push(['deploy-compare-check.js', []]); // 2026-10-26 F-5 배포 후 파일 비교가 낡은 파일·404·통신 끊김을 실제로 잡는지
  scripts.push(['delete-zero-rows-check.js', []]); // 2026-10-26 R-09 id 지정 삭제가 0건이면 성공으로 착각하지 않는지
  scripts.push(['copied-row-drag-check.js', []]); // 2026-10-26 복사한 줄도 끌어서 순서 이동이 되는지(복사본에 끌기가 안 붙던 버그)
  scripts.push(['estimate-row-workflow-check.js', []]); // 2026-10-26 P-1 견적서 작성 업무 흐름(불러오기→복사→이동→이름수정→저장목록→다시불러오기→문서순서→삭제) 한 번에 재생
  scripts.push(['settings-seed-master-only-check.js', ['dah-dashboard.html']]); // 2026-10-25 설정표 최초 올리기는 마스터 화면만(전수표 T-04)
  scripts.push(['order-status-concurrent-check.js', []]); // 2026-10-25 발주 현황 동시편집 충돌방지(전수표 T-01)
  scripts.push(['order-snapshot-write-check.js', []]); // 2026-11-28 N-223 1단계: 발주완료·의뢰서 인쇄 때 발주 당시 값(orderSnap) 기록
  scripts.push(['est-order-status-lock-check.js', []]); // 2026-10-25 견적서 앱 발주 현황 잠금(전수표 T-01)
  scripts.push(['price-override-concurrent-check.js', []]); // 2026-10-16 금액 수동확정 동시편집
  scripts.push(['refund-redeposit-check.js', []]); // 2026-10-16 환불 후 재결제(임시저장 삭제·완납 확인창)
  // 2026-09-30(선혜님 - "전문업체 기준으로 봤을때 맞아?" 지적으로 발견): idempotency key
  // 자기치유 로직이 모든 진입경로(빈화면/edit/copy)에서 실제로 작동하는지 회귀 감시.
  scripts.push(['idempotency-key-self-heal-check.js', []]);
  // 2026-09-30(선혜님 - "니가 다 해결됐다고 말해도... 한번더 확인해" 요청): 오늘 고친 4가지
  // 문제가 전부 함께 작동하는 하루 전체 업무 흐름을 통째로 재현하는 통합 테스트.
  scripts.push(['estimate-lifecycle-integration-check.js', []]);
  // 2026-09-30(선혜님 - "쌍둥이 함수 찾아" 요청으로 발견): survey-app.js 설문 재시도에도
  // idempotency key가 없어 중복제출 위험이 있던 것을 견적서와 같은 방식으로 수정 - 회귀 감시.
  scripts.push(['survey-retry-idempotency-check.js', []]);
  // 2026-09-28(선혜님 - "밑에 세개를 그러면 놔두는게 베스트야?" - est-product-calc.js는 재발 버그의 중심):
  // 계산 규칙(폭수/블라인드 면적/쿠폰 순차 할인/절사/계약금)을 화면 코드에서 떼어내
  // est-calc-rules.js(순수 함수)로 모으면서, 그 전에 현재 계산을 4천여 개 조합으로 기록해 둠.
  //  - calc-golden-master-check: 실제 화면을 통해 돌린 계산 결과가 기록과 글자 단위로 같은지
  //  - calc-rules-unit-check: 규칙 파일이 화면을 안 만지는지(순수성) + 손으로 계산한 기대값(브라우저 없이 1초)
  scripts.push(['calc-golden-master-check.js', []]);
  scripts.push(['calc-rules-unit-check.js', []]);
  // 2026-09-28(선혜님 - "React 전환부터" - dash-customer-as.js를 React 컴포넌트 첫 전환 대상으로 삼기 전,
  // 지금 화면 동작(폼 상태/목록 표시/서버 요청 내용)을 기록해둠 - React로 다시 짠 뒤 같은지 비교하는 용도.
  scripts.push(['as-section-golden-master-check.js', []]);
  // 2026-09-29(선혜님 - "고객 추가 모달의 로직 통합부터" - dash-customer-add.js와 dah-dashboard.html
  // 인라인 스크립트에 흩어져 있던 saveCustomer/openAdd 로직을 dash-customer-add.js 한 곳으로 합침):
  // 통합 전 동작을 기록해두고 비교.
  scripts.push(['customer-add-golden-master-check.js', []]);
  const dashDir = path.dirname(target);
  const dashJsFiles = ['dash-api.js','dash-auth.js','dash-calendar.js','dash-chart.js','dash-core.js',
    'dash-customer-detail.js','dash-export.js','dash-kanban.js','dash-memo.js','dash-render.js',
    'dash-search.js','dash-settings.js','dash-ui-helpers.js','dash-utils.js']
    .map(f => path.join(dashDir, f));
  scripts.push(['anti-pattern-check.js', dashJsFiles]);
}

if (/dah-estimate/.test(target)) {
  scripts.push(['vendor-qty-total-check.js', []]); // 2026-12-25 발주서 총 수량 합산·재계산
  // 2026-09-15(코드정리 중 발견 - 등록 누락됐던 기존 테스트 재등록)
  scripts.push(['lineitems_fix_check.js', []]);
  // 2026-09-15("모두 고쳐"로 끝까지 파서 원인 발견 후 등록): 로그인
  // 세션 미설정으로 저장이 조용히 멈추던 문제를 setupValidSession()
  // 헬퍼 사용으로 해결
  scripts.push(['estimate_app_flow_check.js', []]);
  scripts.push(['estimate-calc-check.js', [target]]);
  scripts.push(['estimate-validation-check.js', [target]]);
  scripts.push(['estimate-customer-link-check.js', [target]]);
  scripts.push(['estimate-duplicate-blindspot-check.js', [target]]);
  scripts.push(['master-vs-staff-feature-check.js', []]);
  scripts.push(['est-editing-state-reset-check.js', [target]]);
  scripts.push(['est-final-tab-unconfirmed-check.js', [target]]);
  scripts.push(['est-top-buttons-listener-check.js', []]); // 2026-12-19 N-375: 상단 5개 버튼 인라인 onclick 없이 클릭 동작(코드 구조 2단계 첫 시험)
  scripts.push(['customer-doc-svc-lines-sum-check.js', [target]]);
  scripts.push(['customer-doc-discount-detail-check.js', []]); // 2026-11-28 N-225: 고객용 견적서 할인 항목별 표시
  scripts.push(['rebuy-cache-match-check.js', []]); // 2026-11-28 N-226: 재구매가 옛 시공완료 고객에 붙지 않게
  scripts.push(['rebuy-save-flow-check.js', []]); // 2026-11-28 N-226: 재구매 저장 흐름 재현(옛 코드 PATCH→새 코드 새 고객)
  scripts.push(['rebuy-open-flow-check.js', []]); // 2026-11-28 N-229: 시공완료 고객 '견적서' 버튼 → 재구매 새 견적
  scripts.push(['request-doc-save-check.js', []]); // 2026-11-28 N-231: 실측·시공요청서 고친 내용·비고 저장/복원
  scripts.push(['vendor-doc-save-check.js', []]); // 2026-11-28 N-233: 발주서 고친 칸 닫기·인쇄·완료 때 저장/복원
  scripts.push(['vendor-doc-stale-keep-check.js', []]); // 2026-12-12 N-312: 견적이 바뀌어 못 넣은 옛 고침을 저장 때 지우지 않음
  scripts.push(['vendor-doc-restore-guard-check.js', []]); // 2026-12-12 N-314: 서버 기록을 못 불러온 채 발주서를 고쳐 닫아도 옛 고침을 덮지 않음
  scripts.push(['vendor-save-failure-visible-check.js', []]); // 2026-12-12 N-326·N-327: 발주서 저장 실패를 화면에 알림·발주완료는 응답 뒤 표시·조회 실패 시 저장 안 함·고침 건수 감소 확인
  scripts.push(['vendor-fabricinfo-snap-check.js', []]); // 2026-12-12 N-328 안1: 제작 발주서에서 고친 원단정보가 발주 기록(orderSnap i)에 들어감
  scripts.push(['vendor-pinfo-yardage-link-check.js', []]); // 2026-12-15 N-342: 제작 발주서 원단정보 끝 'N마'를 고치면 견적서 원단량·원단 발주서 마수에도 반영
  scripts.push(['vendor-pinfo-reopen-check.js', []]); // 2026-12-15 N-345: 원단정보 마수를 고쳐도 적은 글자(업체+제품명+마수)가 다시 열어도 그대로 복원
  scripts.push(['vendor-pinfo-multiline-check.js', []]); // 2026-12-15 N-346: 업체↵원단명↵마수 줄바꿈 입력을 정확히 읽고 견적서·원단 발주서·다시 열기에 반영
  scripts.push(['vendor-doc-pairing-check.js', []]); // 2026-12-07 N-254: 발주서 공간·원단·사이즈가 견적서와 다르면 인쇄·발주완료 차단
  scripts.push(['vendor-doc-rowkey-check.js', []]); // 2026-12-07 N-261: 발주서 고친 칸이 줄 추가·삭제·이동 뒤에도 원래 줄에만 붙음
  scripts.push(['vendor-doc-reopen-writeback-row-check.js', []]); // 2026-12-22 N-415: 끈길이처럼 견적서로 되돌려 쓴 칸을 고친 뒤 다시 열어도 같은 줄의 원단명 수정이 복원됨
  scripts.push(['request-doc-savebtn-check.js', []]); // 2026-12-22 N-416: 실측·시공 의뢰서에 인쇄 없이 '💾 저장' 단추
  scripts.push(['field-done-check.js', []]); // 2026-12-23 N-426: 실측·시공 완료 기록 + 홈 알림 연결 + 색 3단계
  scripts.push(['sync-queue-stale-lock-check.js', []]); // 2026-12-07 N-257: 저장 대기열의 낡은 잠금 요청이 영원히 반복되지 않고 백업·정리됨
  scripts.push(['failed-save-retry-lock-check.js', []]); // 2026-12-09 N-275 1단계: '이 내용 그대로 다시 저장'이 서버 최신을 낡은 백업으로 덮어쓰지 않음
  scripts.push(['failed-save-reconcile-check.js', []]); // 2026-12-09 N-275 3단계: 낡은 저장 실패 백업을 서버와 대조해 보관함으로 옮김(판정불가는 그대로)
  scripts.push(['failed-save-archive-view-check.js', []]); // 2026-12-09 N-275 4단계: 낡은 것으로 보관된 저장 실패 백업을 읽기 전용으로 볼 수 있음
  scripts.push(['failed-save-banner-color-check.js', []]); // 2026-12-09 N-275 5단계: 빨강은 서버에 아직 없음이 확인된 백업만, 비교 못 한 건 노랑
  scripts.push(['logout-backup-warning-check.js', []]); // 2026-12-10 N-278 B안: 로그아웃 전 확인되지 않은 저장 실패 기록 안내
  scripts.push(['failed-save-review-fixes-check.js', []]); // 2026-12-09 N-279: N-275 독립 검수 지적 수정(중복 savedAt·보관함 상한·깨진 저장값·멈춤·이스케이프·id 비교·문구)
  scripts.push(['failed-save-archive-expiry-check.js', []]); // 2026-12-09 N-275 6단계: 보관 30일 넘고 내용이 서버에 그대로 있는 것만 보관함에서 정리
  scripts.push(['est-samepc-stale-ping-check.js', []]); // 2026-12-08 N-265: 같은 PC 다른 창이 저장하면 오래된 창에 즉시 안내
  scripts.push(['stage-change-single-send-check.js', []]); // 2026-12-08 N-264: 단계 변경 저장 요청이 화면 멈춤보다 먼저 나가고, 같은 단계 재클릭은 다시 보내지 않음
  scripts.push(['order-docedit-note-check.js', []]); // 2026-12-08 N-261 3단계: 발주 현황에 발주서 직접 고친 칸 표시
  scripts.push(['doc-unsaved-gate-check.js', []]); // 2026-12-07 N-256: 저장 안 된 견적서로 실측요청서·발주서를 만들면 먼저 저장
  scripts.push(['pay-no-estimate-confirm-check.js', []]); // 2026-12-07 N-262-4: 견적서 없는 고객에게 입금을 넣을 때 실제 입금인지 확인
  scripts.push(['dash-rebuy-link-check.js', []]); // 2026-11-28 N-227: 대시보드 두 곳이 시공완료 고객에 붙지 않고 새 줄 만듦
  scripts.push(['rebuy-prev-purchase-check.js', []]); // 2026-11-28 N-230 ③: 고객 상세에 같은 연락처 다른 구매 표시
  scripts.push(['blind-opt-numeric-auto-check.js', [target]]);
  scripts.push(['est-addr-detail-select-check.js', []]);
  scripts.push(['pleat-width-rounding-check.js', [target]]);
  // 2026-09-06(선혜님 지시 - "지금 하자", 전문업체 기준 개선점 - "새로
  // 만든 안전장치에 영구 테스트가 없다"는 걸 해결하기 위해 추가):
  // shared-optimistic-lock.js(낙관적잠금 락값갱신 공용함수) 검증.
  scripts.push(['optimistic-lock-check.js', []]);
  scripts.push(['pay-changestage-lock-sync-check.js', []]);
  // 2026-10-08(선혜님 - "완납되었는데 상담으로 뜬다", 시험마 사례): 단계 변경은 "단계(와 확정일)만" 서버로 보내고, 낡은 값으로 고객 전체를 덮어쓰지 않는지(락 없음, 서버 최신 행 반영, 실패 시 단계만 재시도 큐).
  scripts.push(['stage-partial-patch-check.js', []]);
  scripts.push(['stage-conflict-guard-check.js', []]);
  scripts.push(['db-stage-move-reflect-check.js', []]);
  scripts.push(['paid-stage-mismatch-home-check.js', []]);
  scripts.push(['stage-alert-and-pay-jump-check.js', []]);
  // 2026-10-08(같은 뿌리): 메모·결제링크·실측/시공일·발주체크도 "바꾸는 필드만" 서버로 보내는지, 큐에서 서로 덮이지 않는지, 새로고침이 대기 중인 값을 되돌리지 않는지.
  scripts.push(['field-partial-patch-check.js', []]);
  // 2026-10-08(선혜님 - 시험마 "시공비 이상하네 … 여러번 말했어"): 자동 시공 행(실측/시공/블라인드시공/레일)을 저장하고 열 때 그대로 복원(재계산 중복·빠짐 방지), 임시 초안 중복 방지, 시공비 없이 저장 시 경고.
  scripts.push(['svc-rows-persist-check.js', []]);
  scripts.push(['rail-same-space-reopen-check.js', []]); // 2026-11-20 N-202: 같은 공간 이름 커튼이 2줄 이상일 때 다시 열면 레일·레일시공비 행이 늘어나던 것
  scripts.push(['rail-space-rename-check.js', []]); // 2026-12-07 N-252·N-253: 커튼 공간을 바꿔도 레일·레일시공비 위치가 안 바뀌어 다시 열면 연결 없는 줄이 생기던 것
  scripts.push(['kst-date-sweep-check.js', []]); // 2026-11-20 N-198: 견적일·발주 처리일·쿠폰 만료 비교가 세계표준시라 한국시간 0~9시에 하루 전으로 찍히던 것
  scripts.push(['vendor-order-blank-check.js', []]); // 2026-11-20 N-199: 제작 사이즈·폭수, 레일 가로가 비어 있는 발주서 막기
  scripts.push(['vendor-rail-only-row-check.js', []]); // 2026-11-20 N-199: '레일만' 커튼 행은 원단·제작 발주에서 제외(선혜님 결정)
  scripts.push(['trunc-mode-check.js', []]); // 2026-11-23 N-210: 견적마다 끝자리 처리 선택(1,000원 절사 기본/100원/없음)
  scripts.push(['target-total-check.js', []]); // 2026-11-28 N-224: 최종 금액으로 맞추기(직접입력 할인 자동 계산)
  scripts.push(['est-approved-header-check.js', []]); // 2026-12-25 승인 견본: 작성 화면 윗부분
  scripts.push(['cust-open-existing-estimate-check.js', []]); // 2026-11-24 N-211: 고객 불러오기 주소로 열어도 기존 견적이 있으면 이어서 수정(견적 중복 생성 방지)
  scripts.push(['zero-price-restore-check.js', []]); // 2026-11-26 N-212b: 단가 0원 줄(레일만·무상)을 다시 열면 0이 복원돼 저장·확정이 막히지 않음
  scripts.push(['open-edit-before-check.js', []]); // 2026-11-20 N-205: 연 직후 사람이 고친 것을 '열 때 금액 차이'로 기록·경고하던 것
  scripts.push(['confirm-saves-first-check.js', []]); // 2026-11-20 N-204: 확정 전 저장·서버 금액 대조(수정이 저장 안 된 채 확정되던 것)
  scripts.push(['region-fee-missing-guard-check.js', []]); // 2026-11-20 N-195: 지역 실측비·시공비 행 빠짐 경고(블라인드 시공비 행을 지역 행으로 잘못 세던 것)
  // 2026-09-08(선혜님 지적 - "얼렁뚱땅 넘어가지 마... 이래서 너를
  // 믿겠니??"로 발견된 신뢰 문제 해결): 같은 종류의 select값 유실
  // 버그가 세 번 재발했음(8/29, 9/8 1차 오진단, 9/8 2차) - 말이 아니라
  // 테스트로 다음 재발을 잡도록 영구 등록.
  scripts.push(['curtain-select-value-integrity-check.js', []]);
  // 2026-09-12: 형상가공 기본값 복원 검증 (예전 데이터 X로 잘못 복원되던 버그)
  scripts.push(['shape_process_default_check.js', []]);
  // 2026-09-15에 등록했던 estimate_copy_no_overwrite_check.js는 2026-09-30에 제거함 -
  // "오늘 이미 저장된 견적 찾기" 안전장치 자체가 사라져서 이 테스트가 검증하던 개념
  // (willCheckDuplicate, skipTodayDuplicateCheck)이 전부 무의미해졌음. "복사해서 새로
  // 만들기가 원본을 덮어쓰지 않는지"는 이제 copy-estimate-check.js와
  // estimate-duplicate-blindspot-check.js가 실제 네트워크 요청 레벨에서 더 확실하게 검증.
  // 2026-09-12: 캔가공소 자체 도착장소(시공팀 시공)와 원단/레일/블라인드
  // 도착장소(캔가공소 수신)가 서로 다른 필드로 올바르게 분리됐는지 검증
  scripts.push(['production_output_location_check.js', []]);
  // 2026-09-12: 캔가공소 자체 도착장소가 고정값이 아니라 건별 시공팀장
  // 입력값을 따라 동적으로 바뀌는지 검증
  scripts.push(['production_dynamic_installer_check.js', []]);
  scripts.push(['field-parity-check.js', []]);
  // 2026-09-14: 고객용 견적서 공개보기(로그인 없이 ?view=id로 보는 화면) 검증
  scripts.push(['est_public_view_check.js', []]);
  // 2026-09-15: 저장 버튼을 눌렀는데 검증실패로 조용히 멈춰도 "시도 기록"이
  // 무조건 남는지 검증 - "인테리어오월" 견적서 실종 사건으로 발견한 위험
  scripts.push(['save_attempt_log_check.js', []]);
  // 2026-09-22(선혜님 - 시험나 견적서 사고 - "쌍둥이함수까지 찾아" 요청
  // 으로 발견한 심각한 버그): 신규 견적서 재저장시 매출기준금액이
  // 이중계산돼서 부풀려지던 버그(Prefer 헤더가 isEditMode와 반대로
  // 되어 있었음) 재발 방지.
  scripts.push(['est-save-resave-doublecount-check.js', []]);
  scripts.push(['est-sync-queue-prefer-header-check.js', []]);
  scripts.push(['save-roundtrip-real-flow-check.js', []]);
  scripts.push(['doc-space-order-check.js', []]);
  scripts.push(['customer-doc-mobile-layout-check.js', []]);
  scripts.push(['customer-doc-qty-schedule-check.js', []]);
  scripts.push(['customer-doc-other-row-layout-check.js', []]); // 2026-12-21 F-65·N-413: 고객용 견적서 기타 품목 — 사이즈/제품명 글자 겹침 없음·수량 칸 제목·'N개' 표기(PC·태블릿·폰)
  scripts.push(['est-mobile-row-fit-check.js', []]); // 2026-12-22 N-417: 폰 360·390·430px — 커튼·블라인드 줄 버튼이 카드 밖으로 안 나감·블라인드 줄 폭=커튼 줄 폭·'맞추기' 한 줄
  scripts.push(['est-money-input-guards-check.js', []]); // 2026-12-22 N-418: 할인 %>100 경고·계약금>합계 시 합계로·계약금 숫자만·가로/높이 0 이하 빨강+저장 막기
  scripts.push(['customer-doc-heading-align-check.js', []]); // 2026-12-22 N-419: 고객용 견적서 구역 제목 왼쪽 끝이 표와 맞음(PC·폰·인쇄)
  scripts.push(['customer-doc-print-pages-check.js', []]); // 2026-12-23 N-423: 가견적서 A4 인쇄 — 13줄까지 1장, 빈 장·안내문만 단독 장 없음
  scripts.push(['customer-doc-schedule-region-check.js', []]); // 2026-12-23 N-425: 시공 견적서만 상단에 실측·시공 날짜, 배송이면 숨김
  scripts.push(['text-contrast-check.js', []]); // 2026-12-22 N-420: 안내 문구 글자 대비 4.5:1 이상(버전표시·고객용 견적서 사업자 줄)
  scripts.push(['save-network-resilience-check.js', []]); // 2026-12-22 N-421: 저장 연타·끊김·끊긴 뒤 재시도 때 중복 저장/영구 잠김 없음(가짜 서버)
  scripts.push(['orange-button-contrast-check.js', []]); // 2026-12-22 N-422: 주황 바탕 흰 글자 버튼 글자 대비 4.5:1 이상(선혜님 선택)
  scripts.push(['doc-nav-title-check.js', []]);
  scripts.push(['public-view-mobile-check.js', []]);
  scripts.push(['public-view-slow-network-check.js', []]);
  scripts.push(['doc-pdf-print-check.js', []]);
  scripts.push(['customer-delete-atomic-check.js', []]);
  scripts.push(['customer-family-phone-check.js', []]);
  scripts.push(['zero-price-save-check.js', []]);
  scripts.push(['est-dup-409-check.js', []]);
  scripts.push(['est-save-other-staff-customer-check.js', []]); // 2026-12-20 N-404: 실장이 다른 담당자 고객을 DB에서 읽게 돼도 견적서 앱이 남의 고객에 이어 저장하지 않음
  scripts.push(['dash-dup-409-check.js', []]);
  scripts.push(['dash-save-stage-patch-check.js', []]); // 2026-11-07 N-142 ②⑤ 저장 후 서버가 옮긴 단계 반영 + 수정 409 처리
  scripts.push(['estimate-delete-rejected-keeps-local-check.js', []]); // 2026-11-07 N-144 ⓐ 서버가 삭제를 거절하면 로컬 목록 유지
  scripts.push(['sync-queue-rejection-check.js', []]); // 2026-11-07 N-145 재시도 대기열: 확정 거절만 제거·일시 오류 유지·백업 id
  scripts.push(['order-rule-parity-check.js', []]); // 2026-11-09 N-146 ⓖ 화면 발주 판정 == DB 규칙 기대값(572 시나리오; DB 쪽은 db/test/order_rule_parity.js)
  scripts.push(['staff-perf-contract-count-check.js', []]); // 2026-11-09 N-149 담당자별 성과 건수 = 홈 계약건수(첫 선금 달 기준)
  scripts.push(['home-install-overdue-alert-check.js', []]); // 2026-11-09 N-148 홈 처리필요: 시공일 지났는데 시공준비중이면 알림
  scripts.push(['home-month-kpi-check.js', []]);
  scripts.push(['vendor-blind-order-check.js', []]);
  scripts.push(['vendor-doc-unified-check.js', []]); // 2026-11-14 N-137 ⑬: 발주서 4종 상단·용어·거래처 칸 통일
  scripts.push(['vendor-multi-pdf-check.js', []]); // 2026-11-14 N-137 ①: 거래처 여러 곳이면 거래처별 PDF
  scripts.push(['vendor-save-name-check.js', []]); // 2026-11-14 N-137 ③: 인쇄 중 발주처 수정이 저장 이름에 반영
  scripts.push(['monthly-sales-table-check.js', []]); // 2026-11-14 N-166⑤·N-167: 월별 영업 실적표
  scripts.push(['staff-month-goal-check.js', []]); // 2026-11-15 N-169: 실장 달별 목표(홈·월별표·설정)
  scripts.push(['order-status-reprint-check.js', []]); // 2026-11-15 N-159 ⑨: 발주 재처리 시 발주일 유지·고객 번호 없음 안내
  scripts.push(['vendor-doc-field-writeback-check.js', []]); // 2026-11-15 N-159 ④: 블라인드 발주서 A칸 원본 저장·B칸 표시만·안내 유지
  scripts.push(['vendor-fabric-writeback-check.js', []]); // 2026-11-28 N-218: 원단 발주서 마수·원단코드 견적서 저장 + 발주완료 때 견적서 저장
  scripts.push(['backdrop-drag-close-check.js', []]); // 2026-11-17 N-178: 창 안에서 글자를 끌어 선택하다 밖에서 떼면 창이 닫히던 문제(공간 선택·고객 추가·고객 상세)
  scripts.push(['est-new-customer-dup-guard-check.js', []]); // 2026-11-19 N-183: 견적서 앱이 새 고객을 만들기 전에 같은 연락처 고객(다른 담당자·시공완료 포함)을 서버에 확인 — 마스터 고객을 실장이 다시 등록해도 경고 없이 두 줄 되던 구멍
  scripts.push(['vendor-doc-pdf-pc-mobile-check.js', []]); // 2026-11-15 N-173: 발주서 PDF 캡처가 PC·폰에서 같은지
  scripts.push(['save-fabric-vendor-warn-check.js', []]); // 2026-11-15 N-165 P2: 저장 때 원단 거래처 빈칸 안내
  scripts.push(['home-order-urgent-check.js', []]); // 2026-11-15 N-165 P2: 시공 7일 안 발주 미기록 홈 경고
  scripts.push(['order-defs-single-source-check.js', []]); // 2026-11-15 N-165 P3: 발주 종류 이름 정의 한 곳
  scripts.push(['vendor-skipped-notice-check.js', []]); // 2026-11-14 N-137 ⑦: 제작·레일 발주서가 빠질 때 이유 안내
  scripts.push(['vendor-order-guard-check.js', []]);
  scripts.push(['chart-summary-contract-check.js', []]);
  scripts.push(['public-view-id-clean-check.js', []]);
  scripts.push(['public-view-error-msg-check.js', []]);
  scripts.push(['uptime-check-test.js', []]);
  scripts.push(['vercel-cache-headers-check.js', []]);
  scripts.push(['public-view-fast-open-check.js', []]);
  scripts.push(['dash-badge-nav-check.js', []]);
  scripts.push(['doc-address-amount-check.js', []]);
  scripts.push(['row-drag-reorder-check.js', []]);
  scripts.push(['estimate-side-contrast-check.js', []]);
  scripts.push(['customer-detail-layout-check.js', []]);
  scripts.push(['curtain-select-default-check.js', []]);
}

// 2026-09-28(선혜님 - CI가 두 번 연속 실패했는데 로그 저장소(github blob 호스트)가 이 환경에서
// 막혀 있어 "어느 테스트가 왜 실패했는지"를 볼 수 없었음): 실패한 테스트 이름과 실패 줄을
// GitHub Actions "주석(::error::)"으로도 남기게 함 - 주석은 API로 조회할 수 있어서, 앞으로 CI가
// 실패하면 원인을 바로 알 수 있음. RUN_ONLY=a.js,b.js 로 일부 테스트만 골라 돌릴 수도 있음.
const { spawnSync } = require('child_process');
const ghEscape = (t) => String(t).replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
const only = process.env.RUN_ONLY ? process.env.RUN_ONLY.split(',').map(x => x.trim()).filter(Boolean) : null;
const toRun = only ? scripts.filter(([sc]) => only.includes(sc)) : scripts;
if (only) console.log('▶ RUN_ONLY: ' + toRun.map(([sc]) => sc).join(', ') + ' (' + toRun.length + '개만 실행)');

let anyFail = false;
const failedScripts = [];
for (const [script, args] of toRun) {
  const scriptPath = path.join(__dirname, script);
  const r = spawnSync('node', [scriptPath, ...args], { encoding: 'utf8', maxBuffer: 512 * 1024 * 1024 });
  const out = (r.stdout || '') + (r.stderr || '');
  process.stdout.write(out);
  if (r.status !== 0) {
    anyFail = true;
    failedScripts.push(script);
    if (process.env.GITHUB_ACTIONS) {
      const lines = out.split('\n');
      const bad = lines.filter(l => /^\s*(❌|Δ|Error|TypeError|ReferenceError|기록:|지금:)/.test(l) || /스크립트 자체 에러/.test(l)).slice(0, 60);
      const tail = lines.filter(l => l.trim()).slice(-8);
      const msg = ['종료코드 ' + r.status + (r.signal ? ' / 신호 ' + r.signal : ''), ...bad, '--- 마지막 줄 ---', ...tail].join('\n').slice(0, 9000);
      console.log('::error title=' + ghEscape('회귀 실패 ' + script).replace(/:/g, '%3A').replace(/,/g, '%2C') + '::' + ghEscape(msg));
    }
  }
}
if (process.env.GITHUB_ACTIONS && failedScripts.length) {
  console.log('::error title=' + ghEscape('회귀 실패 요약').replace(/:/g, '%3A') + '::' + ghEscape(failedScripts.length + '개 실패: ' + failedScripts.join(', ')));
}

console.log('\n========================================');
console.log(anyFail ? '❌ 일부 검사 실패 — 위 로그 확인 필요' : '✅ 전체 검사 통과');
console.log('========================================');
process.exitCode = anyFail ? 1 : 0;
