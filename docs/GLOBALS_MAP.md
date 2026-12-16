# 전역 변수 표 (자동 생성 — 손으로 고치지 마세요)

`node scripts/gen-globals-map.js` 로 다시 만들 수 있어요. 화면 코드(dash-*, est-*, shared-*)에서 **어느 파일에서든 읽고 쓸 수 있는 이름**을 파일별로 모았습니다.
새로 늘어나는 것은 `tests/no-new-debt-check.js`가 막고 있고(기준선 `tests/debt-baseline.json`), 이 표는 "무엇이 어디 있는지" 찾는 용도입니다. 동작은 바꾸지 않았어요.

합계: 최상위 변수 이름 121개, window 속성 이름 39개 (파일 65개, 같은 이름 중복은 따로 셈)

## 같은 화면 안에서 같은 이름이 여러 파일에 있는 것 (충돌 위험 — 먼저 살펴볼 곳)

- `_curtainRowSeq` — est-calc-curtain.js, est-customer-load.js, est-misc.js
- `_vendorArrivalDates` — est-customer-load.js, est-doc-vendor.js, est-save.js
- `_vendorArrivalLocations` — est-customer-load.js, est-doc-vendor.js, est-save.js
- `_estAfterSave` — est-form-controls.js, est-save.js

## 서로 다른 화면(대시보드/견적서)에 같은 이름이 있는 것 (부딪히지 않음, 참고용)

- `SUPABASE_URL` — dash-api.js, est-utils.js
- `SUPABASE_KEY` — dash-api.js, est-utils.js
- `DRIVE_WEBHOOK_URL` — dash-api.js, est-utils.js
- `reportClientError` — dash-api.js, est-utils.js

## 이름 앞글자 묶음 (4개 이상)

- `est…` 19개: _estMoreMenuGlobalListenerBound, _estArchiveFilter, estObsRecord, estObsFlush, _estAfterSave, _estLoadedRow, _estMmState, _estEditState …
- `EST…` 11개: EST_DELETE_CONFIRM_NOTE, EST_UNCONFIRM_REASONS, EST_SAVE_ALWAYS_KEYS, EST_SESSION_RESET_VALUES, EST_RECEIPT_QUEUE_KEY, EST_BASEMENT_LAST_RANK, EST_ATTIC_RANK, EST_ROOM_ORDER …
- `current…` 8개: currentChartPeriod, currentDetailName, currentDetailId, _currentSort, _currentStageFilter, _currentDateFilter, currentCustType, currentTab
- `STAGE…` 5개: STAGE_ALIM, STAGE_BG, STAGE_NUM, STAGE_ACTIVE, STAGE_ORDER
- `DAH…` 5개: DAH_LOGO_B64, DAH_STAGE_ORDER, DAH_PRE_CONTRACT_STAGES, DAH_POST_CONTRACT_STAGES, DAH_ORDER_DEFS
- `last…` 4개: _lastEstDeleteInfo, _lastSelfCustomerWriteId, _lastSelfCustomerWriteTime, _lastValidationFailReason
- `failed…` 4개: _failedSaveVerdicts, _failedSaveReconcileRunning, _failedSaveReconcileLastAt, _failedSaveExpireRan
- `kanban…` 4개: _kanbanShown, _kanbanPinnedDone, _kanbanLastArgs, _kanbanViewLogAt

## 파일별 목록

### dash-api-settings.js
- 최상위 변수(2): `VENDOR_CATEGORIES`, `DEFAULT_VENDOR_LIST`

### dash-api-writes.js
- 최상위 변수(2): `_lastEstDeleteInfo`, `EST_DELETE_CONFIRM_NOTE`
- window 속성(4): `_custSaveInFlight`, `_custSaveQueue`, `_lastSelfCustomerWriteId`, `_lastSelfCustomerWriteTime`

### dash-api.js
- 최상위 변수(7): `SUPABASE_URL`, `SUPABASE_KEY`, `DRIVE_WEBHOOK_URL`, `_customerCache`, `_customerCacheTime`, `_estimateCacheTime`, `CACHE_FRESH_MS`
- window 속성(1): `reportClientError`

### dash-calendar.js
- 최상위 변수(3): `calCurrentYear`, `calCurrentMonth`, `calSelectedDate`

### dash-chart.js
- 최상위 변수(5): `PRE_CONTRACT_STAGES`, `_srvMonthDetail`, `SRV_MONTH_TTL`, `currentChartPeriod`, `MONTHLY_SALES_START`
- window 속성(1): `_monthClose`

### dash-customer-add.js
- 최상위 변수(1): `_addModalApi`

### dash-customer-alim.js
- 최상위 변수(2): `TIMED_ALIM_RULES`, `ESTIMATE_LINK_KEYS`

### dash-customer-as.js
- 최상위 변수(2): `AS_STATUS_STEPS`, `_asRenderSeq`

### dash-customer-detail-tabs.js
- 최상위 변수(2): `editingCustomerName`, `editingCustomerId`

### dash-customer-detail.js
- 최상위 변수(10): `STAGES`, `STAGE_ALIM`, `OTHER_ALIM_KEYS`, `ALIM_META`, `STAGE_BG`, `STAGE_NUM`, `STAGE_ACTIVE`, `currentDetailName`, `currentDetailId`, `DETAIL_TABS`

### dash-customer-estimates.js
- 최상위 변수(1): `STATUS_LABELS`
- window 속성(1): `_estMoreMenuGlobalListenerBound`

### dash-failed-saves.js
- 최상위 변수(6): `FAILED_SAVE_ARCHIVE_MAX`, `_failedSaveVerdicts`, `_failedSaveReconcileRunning`, `_failedSaveReconcileLastAt`, `FAILED_SAVE_ARCHIVE_TTL_MS`, `_failedSaveExpireRan`

### dash-integrity-watch.js
- 최상위 변수(2): `_integrityCache`, `INTEGRITY_LABELS`

### dash-kanban.js
- 최상위 변수(9): `PIPE_STAGES`, `STAGE_ORDER`, `_currentSort`, `_currentStageFilter`, `KANBAN_DONE_LIMIT`, `_kanbanShown`, `_kanbanPinnedDone`, `_kanbanLastArgs`, `_kanbanViewLogAt`

### dash-memo.js
- 최상위 변수(1): `DEFAULT_MEMO_PHRASES`

### dash-realtime.js
- 최상위 변수(4): `_realtimeChannel`, `_supabaseRealtimeClient`, `_presenceChannel`, `_presenceCustomerId`

### dash-render-est.js
- 최상위 변수(1): `_estArchiveFilter`

### dash-render.js
- window 속성(4): `_todoMoreOpen`, `_todoLeadsOpen`, `_staffPerfViewMode`, `_staffPerfExpanded`

### dash-search.js
- 최상위 변수(2): `CHOSUNG`, `_currentDateFilter`

### dash-settings.js
- 최상위 변수(2): `_openSettingsGroupId`, `AUDIT_EVENT_TYPES`

### dash-stale-code.js
- 최상위 변수(2): `_dashRunningScriptVersions`, `_dashCodeStaleLastCheck`

### dash-supabase-auth.js
- 최상위 변수(2): `_authRefreshWaiters`, `_authAutoRefreshTimer`

### dash-sync-queue.js
- 최상위 변수(1): `PENDING_SYNC_KEY`

### dash-utils.js
- 최상위 변수(7): `STAFF_BADGE_COLORS`, `_origStaffMap`, `_srvMoney`, `SRV_MONEY_TTL`, `_moneyMismatchLoggedAt`, `DELIVERY_STAGE_LABELS`, `_dslCache`

### dash-whats-new.js
- 최상위 변수(3): `WHATS_NEW_VERSION`, `WHATS_NEW_LINES`, `_whatsNewDismissed`

### est-calc-curtain.js
- window 속성(1): `_curtainRowSeq`

### est-calc-rules.js
- 최상위 변수(6): `RAIL_UNIT_PRICE`, `RAIL_INSTALL_FEE`, `NO_INSTALL_HINT`, `BLIND_INSTALL_UNIT_PRICE`, `SVC_GROUP_ORDER`, `SVC_GROUP_LABELS`

### est-click-watch.js
- window 속성(2): `estObsRecord`, `estObsFlush`

### est-customer-load.js
- 최상위 변수(1): `_selectedPdfOpt`
- window 속성(3): `_curtainRowSeq`, `_vendorArrivalDates`, `_vendorArrivalLocations`

### est-doc-vendor.js
- window 속성(2): `_vendorArrivalDates`, `_vendorArrivalLocations`

### est-form-controls.js
- 최상위 변수(4): `currentCustType`, `_spaceTarget`, `SPACES`, `EST_UNCONFIRM_REASONS`
- window 속성(1): `_estAfterSave`

### est-misc.js
- 최상위 변수(1): `_autoSaveTimer`
- window 속성(1): `_curtainRowSeq`

### est-public-view.js
- window 속성(1): `currentTab`

### est-save-diff.js
- 최상위 변수(1): `EST_SAVE_ALWAYS_KEYS`

### est-save-stages.js
- window 속성(1): `_estLoadedRow`

### est-save.js
- 최상위 변수(3): `EST_SESSION_RESET_VALUES`, `EST_RECEIPT_QUEUE_KEY`, `_estMmState`
- window 속성(10): `_estEditState`, `_vendorArrivalDates`, `_vendorArrivalLocations`, `_lastValidationFailReason`, `_estAfterSave`, `_estMismatchAck`, `_estDirty`, `_estMmRowId`, `_estOpenMismatch`, `_estAutoFreezeDone`

### est-space-order.js
- 최상위 변수(5): `EST_BASEMENT_LAST_RANK`, `EST_ATTIC_RANK`, `EST_ROOM_ORDER`, `EST_ROOM_BEDROOM_MASTER`, `EST_TAIL_RANK`

### est-stale-watch.js
- 최상위 변수(5): `_estStaleLastCheck`, `_estTabId`, `_estStaleTimer`, `_estRunningScriptVersions`, `_estCodeStaleLastCheck`

### est-survey.js
- 최상위 변수(1): `SURVEY_SCRIPT_URL`

### est-sync-queue.js
- 최상위 변수(1): `EST_PENDING_KEY`
- window 속성(3): `_estRetrySyncInProgress`, `_reloginRetryCount`, `_reloginPromptShown`

### est-utils.js
- 최상위 변수(7): `DAH_LOGO_B64`, `INP`, `SEL`, `SUPABASE_URL`, `SUPABASE_KEY`, `DRIVE_WEBHOOK_URL`, `VENDOR_CATEGORY_MAP`
- window 속성(2): `_dahVendorListRaw`, `reportClientError`

### shared-common-utils.js
- 최상위 변수(5): `DEFAULT_REGION_FEES`, `DAH_STAGE_ORDER`, `DAH_PRE_CONTRACT_STAGES`, `DAH_POST_CONTRACT_STAGES`, `_dahPtrDownTarget`

### shared-optimistic-lock.js
- 최상위 변수(1): `SELF_LOCK_LEDGER_KEY`

### shared-order-defs.js
- 최상위 변수(1): `DAH_ORDER_DEFS`

### shared-staging-guard.js
- window 속성(1): `fetch`

