# 코드 지도 (자동 생성 — 직접 고치지 마세요)

"이 기능이 어느 파일에 있지?"를 찾는 지도예요. 코드에서 자동으로 뽑아서 만들어요.
함수를 추가/삭제/이동했다면 `node scripts/gen-code-map.js` 를 실행해서 갱신하세요 (안 하면 자동 검사가 알려줘요).

함수 이름으로 찾으려면 아래 **"함수 찾기"** 표에서 검색하세요.

## 대시보드 앱 (dah-dashboard.html) — 브라우저가 불러오는 순서대로

| # | 파일 | 역할 | 함수 수 |
|---|---|---|---|
| 1 | `shared-staging-guard.js` | DAH 공용 — 스테이징 환경 쓰기 차단 안전장치 | 0 |
| 2 | `shared-order-defs.js` | shared-order-defs.js — 발주 종류 '정의 한 곳' (두 앱 공용: dah-dashboard.html / dah-estimate.html) | 3 |
| 3 | `dash-utils.js` | DAH 대시보드 — 순수 유틸리티 함수 모음 | 37 |
| 4 | `dash-api.js` | DAH 대시보드 — 데이터 접근 계층 (Supabase / localStorage) | 4 |
| 5 | `dash-api-settings.js` | DAH 대시보드 — 설정 접근자 (담당자/거래처/리드기준/지역비/쿠폰/담당자 이메일) | 18 |
| 6 | `dash-api-data.js` | DAH 대시보드 — 데이터 변환·로딩 (DB행↔화면 객체, 고객/견적 불러오기) | 9 |
| 7 | `dash-api-writes.js` | DAH 대시보드 — 고객 DB 쓰기 (저장/선점/보관/삭제/복구/리드보류) | 15 |
| 8 | `shared-common-utils.js` | DAH 공용 — 두 앱(대시보드/견적서)에서 완전히 동일하게 써야 하는 | 14 |
| 9 | `shared-optimistic-lock.js` | DAH 공용 — 낙관적 잠금(동시저장충돌) 락값 갱신 | 5 |
| 10 | `dash-sync-queue.js` | DAH — 오프라인/네트워크 실패 동기화 큐 (2026-08-05 신규) | 9 |
| 11 | `dash-supabase-auth.js` | DAH 대시보드 — Supabase Auth 연동 | 16 |
| 12 | `dash-realtime.js` | 실시간 동기화 (Supabase Realtime) | 9 |
| 13 | `dash-ui-helpers.js` | DAH 대시보드 — UI 헬퍼 / 입력값 검증 함수 모음 | 15 |
| 14 | `dash-core.js` | DAH 대시보드 — 앱 핵심 진입점 함수 | 1 |
| 15 | `dash-render.js` | DAH 대시보드 — 홈/견적목록/고객검색 화면 렌더링 | 13 |
| 16 | `dash-failed-saves.js` | DAH 대시보드 — 저장 실패 백업 확인/복구 화면 | 23 |
| 17 | `dash-integrity-watch.js` | 데이터 점검 카드 (2026-10-11, 선혜님 "전문업체 기준 보완" 요청) | 6 |
| 18 | `dash-render-est.js` | 견적서 탭(가견적/확정견적 목록) 렌더링 | 2 |
| 19 | `dash-render-search.js` | 고객목록(검색) 탭 렌더링 | 2 |
| 20 | `dash-memo.js` | DAH 대시보드 — 빠른 메모 문구 기능 | 2 |
| 21 | `dash-chart.js` | DAH 대시보드 — 매출 차트 기능 | 26 |
| 22 | `dash-calendar.js` | DAH 대시보드 — 일정(캘린더) 기능 | 6 |
| 23 | `dash-kanban.js` | DAH 대시보드 — 진행현황(칸반) 기능 | 10 |
| 24 | `dash-pay-history.js` | 고객상세 - 결제 탭의 "입금 내역 보기" (읽기 전용) | 3 |
| 25 | `dash-refund.js` | 고객상세 - 결제 탭의 "환불" 영역 (2026-10-14) | 4 |
| 26 | `dash-extra-pay.js` | 고객상세 - 결제 탭의 "추가 결제" 영역 (2026-10-19) | 5 |
| 27 | `dash-whats-new.js` | dash-whats-new.js — "새 소식" 한 줄 안내 (N-69 ②, 2026-11-02) | 3 |
| 28 | `dash-customer-pay.js` | 고객상세 - 결제(선금/잔금) 탭 렌더링 | 2 |
| 29 | `dash-customer-alim.js` | 고객상세 - 소통(알림톡) 탭 렌더링 | 11 |
| 30 | `dash-customer-order.js` | 고객상세 - 발주 탭 렌더링 | 15 |
| 31 | `dash-as-doc.js` | AS 서류 3장(본사 AS 신청서 · AS 방문 요청서 · AS 시공 요청서) — 2026-12-28 선혜님 승인 견본. | 0 |
| 32 | `dash-customer-as.js` | 고객상세 - AS 탭 렌더링 (React 전환 1호) | 2 |
| 33 | `dash-customer-detail.js` | DAH 대시보드 — 고객상세 모달 기능 | 10 |
| 34 | `dash-customer-detail-tabs.js` | DAH 대시보드 — 고객상세 모달: 정보탭/할일 + 하단 버튼·단계변경·삭제·복구 | 8 |
| 35 | `dash-customer-estimates.js` | DAH 대시보드 — 고객상세: 견적서 탭 · 견적서 이력/열기/불러오기 | 12 |
| 36 | `dash-customer-add.js` | 고객 추가/수정 모달 (React 전환 2호) | 3 |
| 37 | `dash-auth.js` | DAH 대시보드 — 로그인/세션/권한 기능 | 5 |
| 38 | `dash-settings.js` | DAH 대시보드 — 설정 화면 기능 | 9 |
| 39 | `dash-settings-sections.js` | DAH 대시보드 — 설정 화면 구역별 렌더링 (거래처/메모/지역비/쿠폰/연동/데이터) | 6 |
| 40 | `dash-reconcile.js` | dash-reconcile.js | 11 |
| 41 | `dash-tax-export.js` | dash-tax-export.js | 3 |
| 42 | `dash-export.js` | DAH 대시보드 — 백업 / 엑셀 내보내기 기능 | 6 |
| 43 | `dash-search.js` | DAH 대시보드 — 검색 / 날짜필터 기능 | 4 |
| 44 | `dash-stale-code.js` | dash-stale-code.js — 대시보드: "열어 둔 화면의 프로그램(코드)이 옛 버전인지" 알려줌 (2026-10-18 신규) | 5 |

## 견적서 앱 (dah-estimate.html) — 브라우저가 불러오는 순서대로

| # | 파일 | 역할 | 함수 수 |
|---|---|---|---|
| 1 | `shared-staging-guard.js` | DAH 공용 — 스테이징 환경 쓰기 차단 안전장치 | 0 |
| 2 | `est-public-view.js` | DAH 견적서 앱 — 고객용 공개보기 모드 | 5 |
| 3 | `est-utils.js` | DAH 견적서 앱 — 유틸함수 + API 설정 | 26 |
| 4 | `shared-common-utils.js` | DAH 공용 — 두 앱(대시보드/견적서)에서 완전히 동일하게 써야 하는 | 14 |
| 5 | `shared-order-defs.js` | shared-order-defs.js — 발주 종류 '정의 한 곳' (두 앱 공용: dah-dashboard.html / dah-estimate.html) | 3 |
| 6 | `shared-optimistic-lock.js` | DAH 공용 — 낙관적 잠금(동시저장충돌) 락값 갱신 | 5 |
| 7 | `est-sync-queue.js` | DAH 견적서 앱 — 오프라인/네트워크 실패 재시도 큐 (2026-08-05 신규) | 8 |
| 8 | `dash-supabase-auth.js` | DAH 대시보드 — Supabase Auth 연동 | 16 |
| 9 | `est-form-controls.js` | DAH 견적서 앱 — 폼 상태/타입 제어 | 18 |
| 10 | `est-calc-rules.js` | DAH 견적서 앱 — 계산 규칙 (순수 함수: 화면/저장소를 전혀 안 만짐) | 25 |
| 11 | `est-product-calc.js` | DAH 견적서 앱 — 공통 계산: 합계(calcTotal)/얼림 금액/행 삭제/드래그 정렬 | 12 |
| 12 | `est-app-ui.js` | 2026-12-24 작성 화면: 휴대폰에서는 입력 중인 제품만 펼치고, 다 적은 다른 제품은 한 줄로 접음. | 0 |
| 13 | `est-calc-curtain.js` | DAH 견적서 앱 — 커튼 행 계산 (추가/폭수·금액 계산/레일 자동/복사) | 4 |
| 14 | `est-calc-blind.js` | DAH 견적서 앱 — 블라인드 행 계산 (추가/최소면적/옵션 추가금/부자재 자동/복사) | 7 |
| 15 | `est-calc-svc.js` | DAH 견적서 앱 — 기타품목 · 부자재/서비스(실측비·시공비·레일) 행 계산과 요약 | 13 |
| 16 | `est-survey.js` | DAH 견적서 앱 — 설문지 연동 | 2 |
| 17 | `est-save.js` | DAH 견적서 앱 — 저장/검증/토스트 | 23 |
| 18 | `est-click-watch.js` | est-click-watch.js — 견적서 앱: 저장 버튼 "눌림 관측" (2026-10-07 신규) | 0 |
| 19 | `est-save-diff.js` | est-save-diff.js | 2 |
| 20 | `est-save-stages.js` | DAH 견적서 앱 — 저장 단계 함수 4개 (고객 저장 → 견적서 저장 → 로컬 저장) | 9 |
| 21 | `est-stale-watch.js` | est-stale-watch.js — 견적서 앱: "내가 열어 둔 화면이 옛날 내용이 됐는지" 미리 알려줌 (2026-10-11 신규) | 8 |
| 22 | `est-space-order.js` | est-space-order.js | 6 |
| 23 | `est-doc-customer.js` | DAH 견적서 앱 — 고객용 견적서 문서 생성 | 6 |
| 24 | `est-doc-vendor.js` | DAH 견적서 앱 — 거래처별 발주서 문서 생성 | 9 |
| 25 | `est-doc-vendor-ui.js` | DAH 견적서 앱 — 발주서: 거래처 정보 입력 모달 + 발주서 선택/인쇄 | 25 |
| 26 | `est-doc-request.js` | DAH 견적서 앱 — 실측/시공 의뢰서 문서 생성 | 9 |
| 27 | `est-customer-load.js` | DAH 견적서 앱 — PDF모달 / 고객불러오기 / 계약금계산 | 25 |
| 28 | `est-misc.js` | DAH 견적서 앱 — 주소검색 / 날짜포맷 / 빈상태 / 공유 / 자동저장 | 8 |

## 설문지 (survey.html) — 브라우저가 불러오는 순서대로

| # | 파일 | 역할 | 함수 수 |
|---|---|---|---|
| 1 | `survey-app.js` | DAH 설문지 앱 — React 앱 로직 | 2 |

## 그 밖의 파일 (앱 화면이 직접 불러오지 않는 것들)

| 파일 | 역할 |
|---|---|
| `apps-script-automation-hub.js` | DAH 자동화 허브 — 구글드라이브 문서저장 + 고객명단 시트 동기화 |
| `apps-script-daily-backup.js` | DAH 데이터 자동 백업 → 구글 드라이브 |
| `apps-script-survey-to-customer.js` | 드로잉엣홈 DAH — Apps Script |
| `html2pdf.bundle.min.js` | ! For license information please see html2pdf.bundle.min.js.LICENSE.txt |
| `sw.js` | DAH Service Worker — 자가 제거 (self-destruct) |

> `apps-script-*.js` 는 구글 Apps Script 편집기에 **직접 붙여넣어야** 실제로 반영돼요(GitHub에 올리는 것만으론 안 바뀜).

## 함수 찾기 (알파벳순)

| 함수 | 파일 |
|---|---|
| `_applyStaffGoalChange` | `dash-api-settings.js` |
| `_copySelectValues` | `est-product-calc.js` |
| `_deliveryOnlyMapFromEstimates` | `dash-utils.js` |
| `_doRetryEstPendingSync` | `est-sync-queue.js` |
| `_doShareEstimatePDF` | `est-customer-load.js` |
| `_estAskPhoneDuplicate` | `est-save-stages.js` |
| `_estCheckAlreadySaved` | `est-sync-queue.js` |
| `_estFindVisibleActiveCustomer` | `est-save-stages.js` |
| `_estimateWithTermsPdf` | `est-customer-load.js` |
| `_estPostReceipt` | `est-save.js` |
| `_estQueueReceipt` | `est-save.js` |
| `_estRowIsMine` | `est-save-stages.js` |
| `_estStable` | `est-sync-queue.js` |
| `_exportEstimatesExcelInner` | `dash-export.js` |
| `_exportExcelInner` | `dash-export.js` |
| `_failedSaveArchiveMatches` | `dash-failed-saves.js` |
| `_findSameSpaceInsertPoint` | `est-product-calc.js` |
| `_fitVendorBlocksToPdfs` | `est-customer-load.js` |
| `_focusCopiedSpace` | `est-product-calc.js` |
| `_fsEsc` | `dash-failed-saves.js` |
| `_getDragAfterRow` | `est-product-calc.js` |
| `_getSupabaseRealtimeClient` | `dash-realtime.js` |
| `_handleRealtimeCustomerChange` | `dash-realtime.js` |
| `_integrityAutoNote` | `dash-integrity-watch.js` |
| `_integrityDetail` | `dash-integrity-watch.js` |
| `_integrityEsc` | `dash-integrity-watch.js` |
| `_integrityKey` | `dash-integrity-watch.js` |
| `_integrityTime` | `dash-integrity-watch.js` |
| `_localReceivedAmount` | `dash-utils.js` |
| `_lockFromPath` | `dash-sync-queue.js` |
| `_openAlimtalkPreview` | `dash-customer-alim.js` |
| `_openPdfModalNow` | `est-customer-load.js` |
| `_readSelfLockLedger` | `shared-optimistic-lock.js` |
| `_readStaffGoalsMonthly` | `dash-api-settings.js` |
| `_reconWon` | `dash-reconcile.js` |
| `_reRenderVisibleListScreen` | `dash-realtime.js` |
| `_savedVendorName` | `est-doc-vendor-ui.js` |
| `_saveEstimateInner` | `est-save.js` |
| `_savePendingSyncQueue` | `dash-sync-queue.js` |
| `_saveStage_customers` | `est-save-stages.js` |
| `_saveStage_estimates` | `est-save-stages.js` |
| `_saveStage_estimatesActual` | `est-save-stages.js` |
| `_saveStage_localStorage` | `est-save-stages.js` |
| `_setPrintTitleAndPrint` | `est-customer-load.js` |
| `_shareEstimatePDFNow` | `est-customer-load.js` |
| `_showRealtimeUpdateBanner` | `dash-realtime.js` |
| `_showRequestPreview` | `est-doc-request.js` |
| `_srvReceivedFor` | `dash-utils.js` |
| `_srvRowsFor` | `dash-chart.js` |
| `_srvSum` | `dash-chart.js` |
| `_termsForPdf` | `est-customer-load.js` |
| `_vendorBlockName` | `est-customer-load.js` |
| `_vendorPdfFilename` | `est-customer-load.js` |
| `_whatsNewMarkSeen` | `dash-whats-new.js` |
| `_whatsNewSeen` | `dash-whats-new.js` |
| `addBlindRow` | `est-calc-blind.js` |
| `addCurtainRow` | `est-calc-curtain.js` |
| `AddCustomerModal` | `dash-customer-add.js` |
| `addOtherItemRow` | `est-calc-svc.js` |
| `addSvcRow` | `est-calc-svc.js` |
| `addToEstPendingQueue` | `est-sync-queue.js` |
| `addToPendingSyncQueue` | `dash-sync-queue.js` |
| `adoptSelfLock` | `shared-optimistic-lock.js` |
| `App` | `survey-app.js` |
| `appendCalRow` | `dash-calendar.js` |
| `appendExtraPaySection` | `dash-extra-pay.js` |
| `appendPasswordResetFlow` | `dash-settings.js` |
| `appendPayHistory` | `dash-pay-history.js` |
| `appendRefundSection` | `dash-refund.js` |
| `applyDiscountItems` | `est-calc-rules.js` |
| `applyFrozenBreakdown` | `est-product-calc.js` |
| `applyPermissions` | `dash-auth.js` |
| `applyRealDepositToForm` | `est-utils.js` |
| `applyTargetTotal` | `est-product-calc.js` |
| `applyVendorArrivalDefaults` | `est-doc-vendor.js` |
| `archiveEstimate` | `dash-api-writes.js` |
| `archiveFailedSaveEntry` | `dash-failed-saves.js` |
| `ASSection` | `dash-customer-as.js` |
| `auditRowHtml` | `dash-settings.js` |
| `autoAddBlindSvc` | `est-calc-blind.js` |
| `autoAddSvcFee` | `est-calc-svc.js` |
| `autoSave` | `est-misc.js` |
| `autoUpdateRail` | `est-calc-curtain.js` |
| `backupData` | `dash-export.js` |
| `blindInstallSpec` | `est-calc-rules.js` |
| `btn` | `dash-ui-helpers.js` |
| `buildContractTermsHTML` | `est-doc-customer.js` |
| `buildCustomerHTML` | `est-doc-customer.js` |
| `buildFailedSaveArchiveHtml` | `dash-failed-saves.js` |
| `buildPayHistoryEntries` | `dash-pay-history.js` |
| `buildRequestHTML` | `est-doc-request.js` |
| `buildVendorDocForOne` | `est-doc-vendor.js` |
| `buildVendorHTML` | `est-doc-vendor.js` |
| `calcAutoDeposit` | `est-calc-rules.js` |
| `calcBlindBillableSqm` | `est-calc-rules.js` |
| `calcBlindRow` | `est-calc-blind.js` |
| `calcCurtainRow` | `est-calc-curtain.js` |
| `calcDeposit` | `est-customer-load.js` |
| `calcDepositAndBalance` | `est-calc-rules.js` |
| `calcDepositRatio` | `est-calc-rules.js` |
| `calcGrandBeforeTruncation` | `est-calc-rules.js` |
| `calcManualDiscountForTarget` | `est-calc-rules.js` |
| `calcOtherItemRow` | `est-calc-svc.js` |
| `calcPerformanceRevenue` | `est-calc-rules.js` |
| `calcRailJa` | `est-calc-rules.js` |
| `calcSuggestedPanels` | `est-calc-rules.js` |
| `calcSvcRow` | `est-calc-svc.js` |
| `calcTotal` | `est-product-calc.js` |
| `categorizeSvcRow` | `est-calc-svc.js` |
| `changeStage` | `dash-customer-detail-tabs.js` |
| `changeStageByName` | `dash-kanban.js` |
| `checkDuplicate` | `dash-ui-helpers.js` |
| `checkMoneyMismatch` | `dash-utils.js` |
| `claimCustomer` | `dash-api-writes.js` |
| `claimUnassignedCustomer` | `dash-render.js` |
| `classifySvcRow` | `est-calc-rules.js` |
| `cleanupJunkCustomerRows` | `apps-script-automation-hub.js` |
| `cleanupJunkDriveDocuments` | `apps-script-automation-hub.js` |
| `clearAuthSession` | `dash-supabase-auth.js` |
| `clearCustomerDataCache` | `dash-auth.js` |
| `clearDraft` | `est-misc.js` |
| `clearFieldError` | `dash-ui-helpers.js` |
| `closeAdd` | `dash-customer-add.js` |
| `closeCustLoad` | `est-customer-load.js` |
| `closeDetail` | `dash-customer-detail-tabs.js` |
| `closedMonthRejectMessage` | `shared-common-utils.js` |
| `closeMonthAfterCheck` | `dash-chart.js` |
| `closeMonthNow` | `dash-chart.js` |
| `closePdfModal` | `est-customer-load.js` |
| `closeSpacePicker` | `est-form-controls.js` |
| `collectFormData` | `est-misc.js` |
| `collectLineItems` | `est-misc.js` |
| `collectVendorGroups` | `est-doc-vendor.js` |
| `computeMonthSnapshot` | `dash-chart.js` |
| `confirmEstimateDelete` | `dash-api-writes.js` |
| `confirmPdfPrint` | `est-customer-load.js` |
| `confirmPdfPrint_fitAsCanvas` | `est-customer-load.js` |
| `copyBlindRow` | `est-calc-blind.js` |
| `copyCurtainRow` | `est-calc-curtain.js` |
| `copyOtherItemRow` | `est-calc-svc.js` |
| `copySvcRow` | `est-calc-svc.js` |
| `csvSafeCell` | `dash-export.js` |
| `curMonthKeyLocal` | `dash-chart.js` |
| `curtainHeightFeeWarning` | `est-calc-rules.js` |
| `customerToDbRow` | `dash-api-data.js` |
| `dahAppendFieldDoneUI` | `dash-customer-order.js` |
| `dahApplyEditedFabricInfo` | `est-utils.js` |
| `dahBlindFieldRules` | `est-doc-vendor-ui.js` |
| `dahBlindFieldToSource` | `est-doc-vendor-ui.js` |
| `dahBuildOrderSnapPatch` | `est-utils.js` |
| `dahCellText` | `est-doc-vendor-ui.js` |
| `dahCheckClientErrors` | `apps-script-daily-backup.js` |
| `dahCheckCustomerPaymentMismatch` | `apps-script-daily-backup.js` |
| `dahCleanupTestData` | `apps-script-daily-backup.js` |
| `dahConfirmLogout` | `dash-failed-saves.js` |
| `dahCountDiffCells` | `est-doc-vendor-ui.js` |
| `dahCustomerDiscountRowsHtml` | `est-doc-customer.js` |
| `dahDailyBackup` | `apps-script-daily-backup.js` |
| `dahDataIntegrityScanOnly` | `apps-script-daily-backup.js` |
| `dahDiagnoseSchema` | `apps-script-daily-backup.js` |
| `dahDuplicateScanOnly` | `apps-script-daily-backup.js` |
| `dahFieldDoneAction` | `dash-customer-order.js` |
| `dahFieldDoneCanAct` | `dash-customer-order.js` |
| `dahFieldDoneShowBtn` | `dash-customer-order.js` |
| `dahIconHtml` | `shared-common-utils.js` |
| `dahIsBackdropClick` | `shared-common-utils.js` |
| `dahLevelTag` | `dash-render.js` |
| `dahLocalYmd` | `shared-common-utils.js` |
| `dahMergeOrderSnap` | `est-utils.js` |
| `dahNeedAction` | `dash-render.js` |
| `dahOrderDocEditNote` | `dash-customer-order.js` |
| `dahOrderField` | `shared-order-defs.js` |
| `dahOrderKeys` | `shared-order-defs.js` |
| `dahOrderMap` | `shared-order-defs.js` |
| `dahPeekBackup` | `apps-script-daily-backup.js` |
| `dahPeekRawName` | `apps-script-daily-backup.js` |
| `dahPickCachedCustomerIndex` | `est-save-stages.js` |
| `dahReadSavedEsts` | `dash-utils.js` |
| `dahReasonLevel` | `dash-render.js` |
| `dahReasonUrgency` | `dash-render.js` |
| `dahRefreshStructBanner` | `est-doc-vendor-ui.js` |
| `dahReqCollect` | `est-doc-request.js` |
| `dahReqHash` | `est-doc-request.js` |
| `dahReqSanitizeHtml` | `est-doc-request.js` |
| `dahRequestSavedLoad` | `est-doc-request.js` |
| `dahRequestSaveEdits` | `est-doc-request.js` |
| `dahRestoreDrill` | `apps-script-daily-backup.js` |
| `dahSafeScan` | `apps-script-daily-backup.js` |
| `dahSaveEstimateIfVendorEdited` | `est-doc-vendor-ui.js` |
| `dahScanClosedMonthDrift` | `apps-script-daily-backup.js` |
| `dahScanDbIntegrityView` | `apps-script-daily-backup.js` |
| `dahScanForDataIntegrity` | `apps-script-daily-backup.js` |
| `dahScanForDuplicates` | `apps-script-daily-backup.js` |
| `dahScanForMissingTriggers` | `apps-script-daily-backup.js` |
| `dahScanScriptVersion` | `apps-script-daily-backup.js` |
| `dahScanWeeklySaveFailures` | `apps-script-daily-backup.js` |
| `dahSetToastContent` | `shared-common-utils.js` |
| `dahShowVendorSavedToast` | `est-doc-vendor-ui.js` |
| `dahSnapClean` | `est-utils.js` |
| `dahStructDiffCells` | `est-doc-vendor-ui.js` |
| `dahTaskName` | `dash-render.js` |
| `dahTopTask` | `dash-render.js` |
| `dahUpdateCouponSummary` | `est-utils.js` |
| `dahUrgencyByCustomer` | `dash-render.js` |
| `dahVendorCellKeys` | `est-doc-vendor-ui.js` |
| `dahVendorCollectEdits` | `est-doc-vendor-ui.js` |
| `dahVendorDocEditsPatch` | `est-doc-vendor-ui.js` |
| `dahVendorEditCells` | `est-doc-vendor-ui.js` |
| `dahVendorEditsSig` | `est-doc-vendor-ui.js` |
| `dahVendorHash` | `est-doc-vendor-ui.js` |
| `dahVendorInfoCellEdits` | `est-doc-vendor-ui.js` |
| `dahVendorMarkBase` | `est-doc-vendor-ui.js` |
| `dahVendorPatchWithInfo` | `est-doc-vendor-ui.js` |
| `dahVendorQtySum` | `est-doc-vendor.js` |
| `dahVendorRestoreEdits` | `est-doc-vendor-ui.js` |
| `dahVendorSaveDocEdits` | `est-doc-vendor-ui.js` |
| `dahVendorTotalRow` | `est-doc-vendor.js` |
| `dashCheckCodeStale` | `dash-stale-code.js` |
| `dashCollectScriptVersions` | `dash-stale-code.js` |
| `dashFindStaleScripts` | `dash-stale-code.js` |
| `dashReadRunningVersions` | `dash-stale-code.js` |
| `dashShowCodeStaleBanner` | `dash-stale-code.js` |
| `daysBetween` | `dash-customer-alim.js` |
| `daysDiff` | `dash-utils.js` |
| `dbRowToCustomer` | `dash-api-data.js` |
| `deleteCustomer` | `dash-customer-detail-tabs.js` |
| `delRow` | `est-product-calc.js` |
| `delSvcRow` | `est-calc-svc.js` |
| `depositRatioNeedsConfirm` | `dash-utils.js` |
| `describeServerRejection` | `dash-sync-queue.js` |
| `dismissFailedSave` | `dash-failed-saves.js` |
| `displaySurvey` | `est-survey.js` |
| `div` | `dash-ui-helpers.js` |
| `doGet` | `apps-script-automation-hub.js`, `apps-script-daily-backup.js` |
| `doPost` | `apps-script-automation-hub.js` |
| `dtWithRo` | `dash-customer-detail.js` |
| `el` | `dash-ui-helpers.js` |
| `enableManualBaseAddr` | `shared-common-utils.js` |
| `ensureEstimateSavedThen` | `est-save.js` |
| `escHtml` | `shared-common-utils.js` |
| `estAskUnconfirmReason` | `est-form-controls.js` |
| `estAutoFreezeOnOpen` | `est-save.js` |
| `estBadDimRows` | `est-save.js` |
| `estBedroomRank` | `est-space-order.js` |
| `estCheckCodeStale` | `est-stale-watch.js` |
| `estCheckOpenMismatch` | `est-save.js` |
| `estCheckStale` | `est-stale-watch.js` |
| `estCollectFormSnapshot` | `est-save.js` |
| `estCollectScriptVersions` | `est-stale-watch.js` |
| `estDeleteDoneText` | `dash-api-writes.js` |
| `estDropPendingForDb` | `est-sync-queue.js` |
| `estDropUnchangedColumns` | `est-save-diff.js` |
| `estFabricVendorMissingSpaces` | `est-save.js` |
| `estFindStaleScripts` | `est-stale-watch.js` |
| `estFloorRankFromText` | `est-space-order.js` |
| `estFlushReceiptQueue` | `est-save.js` |
| `estimateDbRowToLocal` | `dash-api-data.js` |
| `estimateNeedsSave` | `est-save.js` |
| `estIsFinalTabUnconfirmed` | `est-form-controls.js` |
| `estIsNonSpaceName` | `est-space-order.js` |
| `estIsStaleLock` | `est-stale-watch.js` |
| `estItemLine` | `dash-customer-estimates.js` |
| `estLoadPay` | `est-doc-customer.js` |
| `estMissingInstallRows` | `est-save.js` |
| `estNormForDiff` | `est-save-diff.js` |
| `estPayBadge` | `dash-customer-estimates.js` |
| `estPersistConfirmState` | `est-form-controls.js` |
| `estPickCurtainRowForRailItem` | `est-customer-load.js` |
| `estPingOtherWindows` | `est-stale-watch.js` |
| `estRefreshPayFlow` | `est-doc-customer.js` |
| `estRenderMismatchBanner` | `est-save.js` |
| `estRoomRank` | `est-space-order.js` |
| `estSavedAtFromRow` | `dash-api-data.js` |
| `estSavedDateKst` | `dash-customer-estimates.js` |
| `estSendReceipt` | `est-save.js` |
| `estShowCodeStaleBanner` | `est-stale-watch.js` |
| `estShowSaveConflictModal` | `est-save-stages.js` |
| `estShowStaleBanner` | `est-stale-watch.js` |
| `estSpaceCoreWord` | `est-space-order.js` |
| `estSpaceOrderMap` | `est-space-order.js` |
| `estSvcState` | `est-save.js` |
| `estSyncRailSpace` | `est-form-controls.js` |
| `estVerifyStoredTotalThen` | `est-form-controls.js` |
| `expireArchivedFailedSaves` | `dash-failed-saves.js` |
| `exportEstimatesExcel` | `dash-export.js` |
| `exportExcel` | `dash-export.js` |
| `exportTaxMonth` | `dash-tax-export.js` |
| `failedSaveArchiveExpirable` | `dash-failed-saves.js` |
| `failedSavePayloadReflected` | `dash-failed-saves.js` |
| `failedSaveRetryCheck` | `dash-failed-saves.js` |
| `failedSaveStable` | `dash-failed-saves.js` |
| `failedSaveVerdictOf` | `dash-failed-saves.js` |
| `fetchDiscountCouponsFromCloud` | `est-utils.js` |
| `fetchLatestUpdatedAt` | `shared-optimistic-lock.js` |
| `fetchNewSurveys` | `apps-script-survey-to-customer.js` |
| `fetchRegionFeesFromCloud` | `est-utils.js` |
| `fetchUsedCouponIdsFromCloud` | `dash-api-settings.js` |
| `fetchVendorListFromCloud` | `est-utils.js` |
| `fetchWithRetry` | `shared-optimistic-lock.js` |
| `fillAlimTemplate` | `dash-customer-alim.js` |
| `filterCustLoad` | `est-customer-load.js` |
| `filterForStaffWithUnassigned` | `dash-utils.js` |
| `filterPipe` | `dash-kanban.js` |
| `findCurrentDetailCustomer` | `dash-customer-detail.js` |
| `findExistingCustomerByPhone` | `apps-script-survey-to-customer.js` |
| `findOtherEstimateForAmount` | `dash-extra-pay.js` |
| `firstDepositDate` | `dash-chart.js` |
| `firstDepositMonth` | `dash-chart.js` |
| `fmt` | `dash-utils.js` |
| `fmtPhone` | `dash-utils.js`, `est-form-controls.js` |
| `fmtPrice` | `est-utils.js` |
| `fmtPriceBlur` | `est-utils.js` |
| `fmtPriceFocus` | `est-utils.js` |
| `formatAuditEvent` | `dash-settings.js` |
| `formatDate` | `apps-script-survey-to-customer.js` |
| `formatKoreanDate` | `est-utils.js` |
| `formatPayHistoryLine` | `dash-pay-history.js` |
| `formatPhone` | `dash-ui-helpers.js` |
| `formatPhoneDigits` | `shared-common-utils.js` |
| `getAlimSentMap` | `dash-customer-alim.js` |
| `getAllEstPays` | `dash-utils.js` |
| `getArchivedFailedSaveEntries` | `dash-failed-saves.js` |
| `getAuthSession` | `dash-supabase-auth.js` |
| `getAuthToken` | `dash-supabase-auth.js` |
| `getAutoMaterialVendorName` | `est-utils.js` |
| `getAutoProductionVendorName` | `est-utils.js` |
| `getBlindMinSqm` | `est-calc-rules.js` |
| `getCalEvents` | `dash-calendar.js` |
| `getChosung` | `dash-search.js` |
| `getClosedMonth` | `dash-chart.js` |
| `getCustomerCurrentStage` | `dash-customer-detail.js` |
| `getCustomerOrderStatus` | `est-utils.js` |
| `getDateFilterRange` | `dash-search.js` |
| `getDefaultShapeProcessChecked` | `est-utils.js` |
| `getDiscountCoupons` | `dash-api-settings.js` |
| `getDisplayStageLabel` | `dash-utils.js` |
| `getDueAlimKeys` | `dash-customer-alim.js` |
| `getEffectiveRefunds` | `dash-utils.js` |
| `getEstExtraRows` | `dash-utils.js` |
| `getEstPendingQueue` | `est-sync-queue.js` |
| `getFailedSaveEntries` | `dash-failed-saves.js` |
| `getFieldDone` | `dash-customer-order.js` |
| `getLatestEstPay` | `dash-utils.js` |
| `getLeadStaleDays` | `dash-api-settings.js` |
| `getMasterEmail` | `dash-supabase-auth.js` |
| `getMempoPhrases` | `dash-memo.js` |
| `getMonthContractCount` | `dash-chart.js` |
| `getMonthGoalAmount` | `dash-api-settings.js` |
| `getMonthlySalesTable` | `dash-chart.js` |
| `getMonthPerformanceRevenue` | `dash-chart.js` |
| `getMonthRevenue` | `dash-chart.js` |
| `getMonthStaffPerformance` | `dash-chart.js` |
| `getOrCreateCustomerSheet` | `apps-script-automation-hub.js` |
| `getOrderWaitLabels` | `dash-customer-order.js` |
| `getOrigStaffName` | `dash-utils.js` |
| `getOtherStaffCustomers` | `dash-utils.js` |
| `getPayStatus` | `dash-utils.js` |
| `getPendingSyncQueue` | `dash-sync-queue.js` |
| `getPriceVal` | `est-utils.js` |
| `getReceivedAmount` | `dash-utils.js` |
| `getReceivedSummary` | `dash-utils.js` |
| `getRegionFees` | `shared-common-utils.js` |
| `getRegionFromAddr` | `dash-calendar.js` |
| `getRelevantOrderItems` | `dash-customer-order.js` |
| `getSettings` | `dash-settings.js` |
| `getStaffBadgeColor` | `dash-utils.js` |
| `getStaffComparison` | `dash-chart.js` |
| `getStaffEmail` | `dash-api-settings.js` |
| `getStaffEmailMap` | `dash-api-settings.js` |
| `getStaffList` | `dash-api-settings.js` |
| `getStaffMonthGoal` | `dash-api-settings.js` |
| `getUnpaidAmount` | `dash-utils.js` |
| `getUrgentOrderInfo` | `dash-customer-order.js` |
| `getVendorInfoIssues` | `est-doc-vendor.js` |
| `getVendorList` | `dash-api-settings.js` |
| `getVendorOrderBlockers` | `est-doc-vendor.js` |
| `getVendorSkippedNotices` | `est-doc-vendor.js` |
| `goTab` | `dash-core.js` |
| `guessContextVars` | `dash-customer-alim.js` |
| `hasCurtainOrBlindItem` | `est-utils.js` |
| `hasIncompleteOrder` | `dash-customer-order.js` |
| `hasOrderDataGap` | `dash-customer-order.js` |
| `hideLoading` | `dash-ui-helpers.js` |
| `hideQuickNav` | `dash-ui-helpers.js` |
| `histBtn` | `dash-customer-estimates.js` |
| `insertCustomer` | `apps-script-survey-to-customer.js` |
| `invalidateServerMoney` | `dash-utils.js` |
| `invalidateServerMonthDetail` | `dash-chart.js` |
| `isAlimDueNow` | `dash-customer-alim.js` |
| `isArchived` | `dash-utils.js` |
| `isContractedCustomer` | `dash-utils.js` |
| `isCustomerInMyScope` | `dash-utils.js` |
| `isDeliveryOnlyCustomer` | `dash-utils.js` |
| `isInstallDateSet` | `dash-customer-order.js` |
| `isLegacyNoPaymentRecord` | `dash-chart.js` |
| `isMasterUser` | `dash-utils.js` |
| `isNoInstallFee` | `est-calc-rules.js` |
| `isOrderItemDone` | `dash-customer-order.js` |
| `isOrderItemDoneFor` | `dash-customer-order.js` |
| `isPermanentRejection` | `dash-sync-queue.js` |
| `isSoftDeleted` | `dash-utils.js` |
| `joinCustomerPresence` | `dash-realtime.js` |
| `judgeFailedSaveEntry` | `dash-failed-saves.js` |
| `kanbanStageMore` | `dash-kanban.js` |
| `labelDiv` | `dash-settings.js` |
| `leaveCustomerPresence` | `dash-realtime.js` |
| `loadAppSettingsAsync` | `dash-api.js` |
| `loadCustByIdx` | `est-customer-load.js` |
| `loadCustomers` | `dash-api-data.js` |
| `loadCustomersAsync` | `dash-api-data.js` |
| `loadDaumPostcode` | `shared-common-utils.js` |
| `loadDraft` | `est-misc.js` |
| `loadEstimateForPublicView` | `est-public-view.js` |
| `loadEstimatesAsync` | `dash-api-data.js` |
| `loadMonthClose` | `dash-chart.js` |
| `loadSettings` | `dash-settings.js` |
| `loadSurveyFromSheet` | `est-survey.js` |
| `lockEstimateForm` | `est-form-controls.js` |
| `logEvent` | `dash-api.js` |
| `loginAs` | `dash-auth.js` |
| `logout` | `dash-auth.js` |
| `logSaveAttempt` | `est-save.js` |
| `logSaveStage` | `est-save.js` |
| `makeRowDraggable` | `est-product-calc.js` |
| `markArchivedChecked` | `dash-failed-saves.js` |
| `markSurveyProcessed` | `apps-script-survey-to-customer.js` |
| `markSvcManualOverride` | `est-calc-svc.js` |
| `memoSaveWithConflictGuard` | `dash-api-writes.js` |
| `moveNumericOptToExtra` | `est-calc-blind.js` |
| `newEstimate` | `est-save.js` |
| `newExtraPayRequestId` | `dash-extra-pay.js` |
| `newRefundRequestId` | `dash-refund.js` |
| `openAdd` | `dash-customer-add.js` |
| `openCustomDatePicker` | `dash-calendar.js` |
| `openCustomerLoad` | `est-customer-load.js` |
| `openDetail` | `dash-customer-detail.js` |
| `openDetailInner` | `dash-customer-detail.js` |
| `openEstimate` | `dash-customer-estimates.js` |
| `openFailedSaveArchiveModal` | `dash-failed-saves.js` |
| `openFailedSavesModal` | `dash-failed-saves.js` |
| `openInstallerInfoModal` | `est-doc-request.js` |
| `openKakaoAddr` | `shared-common-utils.js` |
| `openPdfModal` | `est-customer-load.js` |
| `openSpacePicker` | `est-form-controls.js` |
| `openVendorInfoInputModal` | `est-doc-vendor-ui.js` |
| `openVendorOrderPicker` | `est-doc-vendor-ui.js` |
| `pad2` | `dash-utils.js` |
| `parkLead` | `dash-api-writes.js` |
| `parkLeadFromHome` | `dash-render.js` |
| `parseProductString` | `est-customer-load.js` |
| `parseRecoveryTokenFromUrl` | `dash-supabase-auth.js` |
| `parseRefundError` | `dash-refund.js` |
| `patchCustomerFieldsToDb` | `dash-api-writes.js` |
| `patchStageGuarded` | `dash-api-writes.js` |
| `permanentlyDeleteCustomer` | `dash-customer-detail-tabs.js` |
| `permanentlyDeleteCustomerFromDb` | `dash-api-writes.js` |
| `pickCustomSpace` | `est-form-controls.js` |
| `pickSpace` | `est-form-controls.js` |
| `printForCustomer` | `est-doc-customer.js` |
| `printForVendor` | `est-doc-vendor-ui.js` |
| `printRequest` | `est-doc-request.js` |
| `processNewSurveys` | `apps-script-survey-to-customer.js` |
| `railInstallSpec` | `est-calc-rules.js` |
| `railMaterialSpec` | `est-calc-rules.js` |
| `recalcBlindOptionExtras` | `est-calc-blind.js` |
| `reconBuildBankRows` | `dash-reconcile.js` |
| `reconcileFailedSaves` | `dash-failed-saves.js` |
| `reconCollectAppPayments` | `dash-reconcile.js` |
| `reconDayDiff` | `dash-reconcile.js` |
| `reconDetectColumns` | `dash-reconcile.js` |
| `reconMatch` | `dash-reconcile.js` |
| `reconParseAmount` | `dash-reconcile.js` |
| `reconParseDate` | `dash-reconcile.js` |
| `reconParseTable` | `dash-reconcile.js` |
| `recordSelfLockAdvance` | `shared-optimistic-lock.js` |
| `refreshAlimSentMapFromServer` | `dash-customer-alim.js` |
| `refreshAuthSessionForce` | `dash-supabase-auth.js` |
| `refreshAuthSessionIfNeeded` | `dash-supabase-auth.js` |
| `refreshBlindVendorOptions` | `est-calc-blind.js` |
| `refreshRegionMissingWarning` | `est-calc-svc.js` |
| `refreshServerMoney` | `dash-utils.js` |
| `refreshServerMonthDetail` | `dash-chart.js` |
| `refreshStaleLeadMap` | `dash-render.js` |
| `regionFeeContent` | `est-calc-rules.js` |
| `regionFeeHint` | `est-calc-rules.js` |
| `removeArchivedFailedSave` | `dash-failed-saves.js` |
| `removeFailedSaveEntry` | `dash-failed-saves.js` |
| `removeFromPendingSyncQueue` | `dash-sync-queue.js` |
| `removeStaffEmail` | `dash-api-settings.js` |
| `renderAlimSection` | `dash-customer-alim.js` |
| `renderASSection` | `dash-customer-as.js` |
| `renderCal` | `dash-calendar.js` |
| `renderCalList` | `dash-calendar.js` |
| `renderChart` | `dash-chart.js` |
| `renderChartGoal` | `dash-chart.js` |
| `renderChartStaffRank` | `dash-chart.js` |
| `renderConfirmBadge` | `est-form-controls.js` |
| `renderCouponList` | `est-utils.js` |
| `renderCustLoadList` | `est-customer-load.js` |
| `renderDetailBottomButtons` | `dash-customer-detail-tabs.js` |
| `renderDetailEstTab` | `dash-customer-estimates.js` |
| `renderDetailEstTabInner` | `dash-customer-estimates.js` |
| `renderDetailHeader` | `dash-customer-detail.js` |
| `renderDetailInfoSection` | `dash-customer-detail-tabs.js` |
| `renderDetailMoney` | `dash-customer-detail.js` |
| `renderDetailStageSection` | `dash-customer-detail.js` |
| `renderDetailTodoSection` | `dash-customer-detail-tabs.js` |
| `renderEmptyState` | `est-misc.js` |
| `renderEstimateHistory` | `dash-customer-estimates.js` |
| `renderEstList` | `dash-render-est.js` |
| `renderFailedSavesBanner` | `dash-failed-saves.js` |
| `renderGoalProgress` | `dash-render.js` |
| `renderHome` | `dash-render.js` |
| `renderIntegrityBanner` | `dash-integrity-watch.js` |
| `renderKakaoLog` | `dash-customer-alim.js` |
| `renderKanbanCols` | `dash-kanban.js` |
| `renderMonthClosePanel` | `dash-chart.js` |
| `renderMonthlySalesTable` | `dash-chart.js` |
| `renderOrderSection` | `dash-customer-order.js` |
| `renderOrigStaffTag` | `dash-utils.js` |
| `renderOtherStaffReadOnlyRows` | `dash-render-search.js` |
| `renderPaySection` | `dash-customer-pay.js` |
| `renderPipe` | `dash-kanban.js` |
| `renderPipeKanban` | `dash-kanban.js` |
| `renderPresenceBanner` | `dash-realtime.js` |
| `renderPublicViewFromRow` | `est-public-view.js` |
| `renderQuickNav` | `dash-ui-helpers.js` |
| `renderReconResult` | `dash-reconcile.js` |
| `renderSearch` | `dash-render-search.js` |
| `renderSettings` | `dash-settings.js` |
| `renderSettingsCouponGroup` | `dash-settings-sections.js` |
| `renderSettingsDataGroup` | `dash-settings-sections.js` |
| `renderSettingsIntegrationGroup` | `dash-settings-sections.js` |
| `renderSettingsMemoLeadGroup` | `dash-settings-sections.js` |
| `renderSettingsReconcileGroup` | `dash-reconcile.js` |
| `renderSettingsRegionFeesGroup` | `dash-settings-sections.js` |
| `renderSettingsVendorGroup` | `dash-settings-sections.js` |
| `renderStaffBadge` | `dash-utils.js` |
| `renderStaffLoginList` | `dash-auth.js` |
| `renderSvcSummary` | `est-calc-svc.js` |
| `renderWorkStatusCards` | `est-utils.js` |
| `reopenAfterExtraPay` | `dash-extra-pay.js` |
| `reopenAfterRefund` | `dash-refund.js` |
| `resetEstEditingState` | `est-save.js` |
| `resolveRegionPrices` | `est-calc-rules.js` |
| `restoreAppliedDiscounts` | `est-utils.js` |
| `restoreCustomer` | `dash-customer-detail-tabs.js` |
| `restoreCustomerFromDb` | `dash-api-writes.js` |
| `restoreLineItemsToForm` | `est-customer-load.js` |
| `retryEstPendingSync` | `est-sync-queue.js` |
| `retryFailedSave` | `dash-failed-saves.js` |
| `retryPendingSurveys` | `survey-app.js` |
| `retryPendingSync` | `dash-sync-queue.js` |
| `runSelfDiagnosis` | `est-save.js` |
| `saveAuthSession` | `dash-supabase-auth.js` |
| `saveCustomerFieldsToDb` | `dash-api-writes.js` |
| `saveCustomers` | `dash-api-data.js` |
| `saveCustomerToDb` | `dash-api-writes.js` |
| `saveDocumentFile` | `apps-script-automation-hub.js` |
| `saveDocumentToDrive` | `est-utils.js` |
| `saveEstimate` | `est-save.js` |
| `saveOrderItemGuarded` | `dash-api-writes.js` |
| `savePriceOverrideToDb` | `dash-api-writes.js` |
| `saveSettings` | `dash-settings.js` |
| `sbSyncSetting` | `dash-api.js` |
| `sbXHR` | `dash-api.js` |
| `scrollToEstimatePaySection` | `dash-extra-pay.js` |
| `searchMatch` | `dash-search.js` |
| `selectPdfOpt` | `est-customer-load.js` |
| `sendAlimtalk` | `dash-customer-alim.js` |
| `sendPasswordResetEmail` | `dash-supabase-auth.js` |
| `setAsFee` | `est-form-controls.js` |
| `setCustType` | `est-form-controls.js` |
| `setDateFilter` | `dash-search.js` |
| `setDepositAuto` | `est-customer-load.js` |
| `setDiscountCoupons` | `dash-api-settings.js` |
| `setEstArchiveFilter` | `dash-render-est.js` |
| `setLastLoginEmail` | `dash-supabase-auth.js` |
| `setLeadStaleDays` | `dash-api-settings.js` |
| `setMasterEmail` | `dash-supabase-auth.js` |
| `setMemoPhrasesList` | `dash-memo.js` |
| `setOrigStaffMapFromRows` | `dash-utils.js` |
| `setOtherStaffCustomers` | `dash-utils.js` |
| `setRegionFees` | `dash-api-settings.js` |
| `setSort` | `dash-kanban.js` |
| `setStaffEmail` | `dash-api-settings.js` |
| `setStaffMonthGoal` | `dash-api-settings.js` |
| `setStageFilter` | `dash-kanban.js` |
| `setStatus` | `est-form-controls.js` |
| `setupRowDragReorder` | `est-product-calc.js` |
| `setVendorList` | `dash-api-settings.js` |
| `shareEstimatePDF` | `est-customer-load.js` |
| `showAuditLogModal` | `dash-settings.js` |
| `showAutoSaveIndicator` | `est-misc.js` |
| `showEstimateHistoryModal` | `dash-customer-estimates.js` |
| `showEstimatePickerModal` | `dash-customer-estimates.js` |
| `showFieldError` | `dash-ui-helpers.js`, `est-save.js` |
| `showLoading` | `dash-ui-helpers.js` |
| `showPublicViewContent` | `est-public-view.js` |
| `showPublicViewError` | `est-public-view.js` |
| `showPublicViewLoading` | `est-public-view.js` |
| `showRequestFromEstimate` | `dash-customer-estimates.js` |
| `showStageMenu` | `dash-kanban.js` |
| `showToast` | `shared-common-utils.js` |
| `showVendorOrderFromEstimate` | `dash-customer-estimates.js` |
| `showWhatsNew` | `dash-whats-new.js` |
| `sortCustomers` | `dash-kanban.js` |
| `span` | `dash-ui-helpers.js` |
| `splitCustomerPayments` | `dash-chart.js` |
| `splitStoredAddr` | `shared-common-utils.js` |
| `stageColorFor` | `dash-customer-detail.js` |
| `startAuthAutoRefresh` | `dash-supabase-auth.js` |
| `startRealtimeSync` | `dash-realtime.js` |
| `stopAuthAutoRefresh` | `dash-supabase-auth.js` |
| `stopRealtimeSync` | `dash-realtime.js` |
| `summarizeBlindOptionExtras` | `est-calc-rules.js` |
| `summarizeSvcDetails` | `est-calc-rules.js` |
| `summarizeSvcGroups` | `est-calc-rules.js` |
| `supabaseAuthLogin` | `dash-supabase-auth.js` |
| `switchDetailTab` | `dash-customer-detail.js` |
| `syncCustomerLocksFromRows` | `dash-api-data.js` |
| `syncCustomerPriceFromPaidEstimates` | `dash-customer-pay.js` |
| `syncCustomerRow` | `apps-script-automation-hub.js` |
| `syncCustomerToSheet` | `shared-common-utils.js` |
| `taxBuildMonthRows` | `dash-tax-export.js` |
| `taxRowsToCsv` | `dash-tax-export.js` |
| `testInsert` | `apps-script-survey-to-customer.js` |
| `testProcessSurveys` | `apps-script-survey-to-customer.js` |
| `testSaveDocument` | `apps-script-automation-hub.js` |
| `testSyncCustomer` | `apps-script-automation-hub.js` |
| `thisMonthStr` | `dash-utils.js` |
| `todayStr` | `dash-utils.js` |
| `toggleConfirmEstimate` | `est-form-controls.js` |
| `toggleDateTbd` | `est-form-controls.js` |
| `toggleHomeAccordion` | `dash-render.js` |
| `toggleInnerFields` | `est-product-calc.js` |
| `toggleInternal` | `est-form-controls.js` |
| `toggleSvcDetail` | `est-calc-svc.js` |
| `triggerSumPulse` | `est-product-calc.js` |
| `truncateByMode` | `est-calc-rules.js` |
| `truncateToThousand` | `est-calc-rules.js` |
| `unfreezeEstimateIfEditing` | `est-misc.js` |
| `unparkLead` | `dash-api-writes.js` |
| `updateEstSyncBanner` | `est-sync-queue.js` |
| `updateOrderStatus` | `est-utils.js` |
| `updateOrderStatusFromVendorGroups` | `est-utils.js` |
| `updatePasswordWithRecoveryToken` | `dash-supabase-auth.js` |
| `updateSyncBanner` | `dash-sync-queue.js` |
| `validateDate` | `dash-ui-helpers.js` |
| `validateEstimate` | `est-save.js` |
| `validateName` | `dash-ui-helpers.js` |
| `validatePhone` | `dash-ui-helpers.js` |
| `vendorCategory` | `est-utils.js` |
| `verifyBeforeClose` | `dash-chart.js` |
| `verifyRecoveryCode` | `dash-supabase-auth.js` |
| `wireVendorFieldEdit` | `est-doc-vendor-ui.js` |
| `wireVendorNameEdit` | `est-doc-vendor-ui.js` |
