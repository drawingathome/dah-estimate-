# DAH (Drawing at Home) 업무관리 시스템

드로잉엣홈(커튼·블라인드 인테리어) 고객관리·견적·발주 자동화 시스템.
순수 HTML/JS로 작성된 3개의 웹앱 + Supabase(DB) + Google Apps Script(자동화)로 구성됩니다.

---

## 1. 전체 구조

```
[고객] → survey.html (사전 설문)
              ↓
[스태프/마스터] → dah-dashboard.html (고객관리·매출·설정)
              ↓
              → dah-estimate.html (견적서·발주서·의뢰서 작성)
              ↓
         Supabase (customers / estimates / surveys 테이블)
              ↓
    Google Apps Script 자동화
    ├─ 구글드라이브: 문서 자동저장 (카테고리별 정리)
    ├─ 구글시트: 고객명단 현황판 동기화
    ├─ 구글드라이브: 매일 전체 데이터 백업 (영구보관)
    └─ 설문 응답 → 고객 자동 등록 (시간 기반 폴링)
```

## 2. 앱 3개 및 코드 구조

각 앱은 `HTML(레이아웃+초기화) + CSS 1개 + JS 여러개`로 분리되어 있습니다.

| 앱 | 배포 URL | HTML | CSS | JS 분리 파일 |
|---|---|---|---|---|
| 대시보드 | `/dashboard` | `dah-dashboard.html` | `dash-styles.css` | `dash-utils.js`, `dash-api.js`, `dash-ui-helpers.js`, `dash-memo.js`, `dash-chart.js`, `dash-calendar.js`, `dash-kanban.js`, `dash-customer-detail.js`, `dash-customer-add.js`, `dash-customer-alim.js`, `dash-customer-order.js`, `dash-customer-pay.js`, `dash-auth.js`, `dash-supabase-auth.js`, `dash-settings.js`, `dash-export.js`, `dash-search.js`, `dash-render.js`, `dash-render-est.js`, `dash-render-search.js`, `dash-realtime.js`, `dash-sync-queue.js`, `dash-core.js` (23개) |
| 견적서 | `/estimate` | `dah-estimate.html` | `est-styles.css` | `est-utils.js`, `est-form-controls.js`, `est-product-calc.js`, `est-survey.js`, `est-save.js`, `est-sync-queue.js`, `est-doc-customer.js`, `est-doc-vendor.js`, `est-doc-request.js`, `est-customer-load.js`, `est-misc.js` (11개) |
| 설문지 | `/survey` | `survey.html` | (인라인) | `survey-app.js` (React, CDN 로드) |

**공용 파일** (두 앱이 동일 파일을 그대로 로드): `shared-optimistic-lock.js`(낙관적 잠금 락값 갱신 — `fetchLatestUpdatedAt`), `shared-staging-guard.js`(스테이징 쓰기차단 안전장치, 아래 12번 섹션 참고), `shared-common-utils.js`(2026-09-16 신설 — `escHtml`, `openKakaoAddr`, `syncCustomerToSheet`, `showToast`, `getRegionFees`/`DEFAULT_REGION_FEES`, `formatPhoneDigits`. 예전엔 이 함수들이 각 앱에 복사된 채 `tests/cross-app-twin-check.js`로만 동기화를 지켰는데, 실제 배포 URL을 직접 확인해서 "두 앱은 별도 도메인이라 공유 불가"라는 예전 전제가 틀렸음을 확인한 뒤 진짜 공용 파일로 통합함 — 이 파일을 고치면 양쪽에 즉시 반영됨). 새로운 로직이 두 앱 모두에 필요하면, 각 앱 파일에 복사하는 대신 이런 공용 파일로 뽑아내는 것을 우선 검토할 것. 파라미터 형태가 앱마다 다른 경우(예: `fmtPhone`— 값 반환 vs 엘리먼트 직접수정)는 핵심 로직만 공용 파일로 뽑고 각 앱에 얇은 래퍼를 남기는 방식으로 처리함(`formatPhoneDigits` 참고).

역할:
- **`dah-dashboard.html`**: 고객 목록(칸반/검색), 매출 대시보드, 설정(직원관리·백업), 마스터/스태프 권한 구분
- **`dah-estimate.html`**: 커튼·블라인드 견적서 작성, 발주서/실측·시공 의뢰서 자동생성
- **`survey.html`**: 고객용 사전 설문지 (구글시트+Supabase 이중저장)

**"다시보기" 흐름(2026-09-01 근본 재설계)**: 대시보드에서 발주서/실측·시공 의뢰서를 "다시보기"할 때, 대시보드가 문서를 직접 재구성하지 않습니다(과거엔 `buildRequestFromLineItems` 등으로 두 앱에 같은 로직이 중복 구현되어 있었음 — "쌍둥이 함수" 버그의 근원). 대신 `dah-estimate.html?loadEstDbId=X&mode=view&autoDoc=install|measure|vendor`처럼 새 창을 열어 **견적서 앱 자신이 실제 최신 데이터로 문서를 만들게** 합니다. 문서 생성 로직은 견적서 앱 안에만 존재하므로(2026-09-16: 파일이 커져서 `est-doc-customer.js`/`est-doc-vendor.js`/`est-doc-request.js` 3개로 분리됨 — 세 종류가 서로 내부 함수를 부르지 않는 걸 확인 후 분리, 함수 이름은 그대로라 호출부 영향 없음), 시공요청서 등을 고치면 대시보드도 자동으로 최신 상태가 됩니다.

루트(`/`)는 `dah-dashboard`로 리다이렉트됩니다 (`vercel.json`).

## 3. 로그인 / 권한

- **화면 흐름**: 마스터는 비밀번호로, 스태프는 이름 선택 후 비밀번호 1회 입력으로 로그인합니다(둘 다 화면상 UI는 기존 방식 유지).
- **실제 인증**: 화면 뒤에서는 **Supabase Auth(이메일+비밀번호)**로 진짜 로그인 세션을 발급·검증합니다(`dash-supabase-auth.js`, 대시보드·견적서 앱 공용). 모든 Supabase API 호출의 `Authorization` 헤더는 anon key가 아니라 이 로그인 토큰을 사용합니다. 세션 만료/토큰 갱신도 이 파일에서 처리합니다.
- **`staff_profiles` 테이블**: `id`(auth.users와 연결), `display_name`, `role`(`master`/`staff`)로 구성. 마스터/스태프 판별과 RLS 정책의 기준이 됩니다.
- **RLS(행 단위 보안) — 실제 적용됨**: `customers`/`estimates` 테이블의 SELECT/UPDATE는 "로그인한 사람이 마스터이거나, `staff_name` 컬럼 값이 본인의 `staff_profiles.display_name`과 일치할 때만" 허용됩니다. 즉 **스태프는 본인이 담당하는 고객만 조회·수정 가능**하고, 다른 스태프의 고객 정보는 개발자도구로도 접근할 수 없습니다. DELETE도 같은 규칙이라 마스터이거나 본인 담당(`staff_name` 일치)인 고객·견적은 실장도 삭제할 수 있습니다(운영 DB 규칙 직접 확인, 2026-12-17). 단 `customers`의 조회·수정은 담당자가 `미배정`인 고객도 허용하고, `estimates`는 허용하지 않습니다.
- **⚠️ 남은 주의사항**: 신규 스태프 계정을 만들 때는 (1) Supabase Auth에 이메일+비밀번호 계정 생성, (2) `staff_profiles`에 `display_name`을 등록하는데 이 값이 `customers.staff_name`에 저장된 값과 **정확히 일치**해야 합니다(다르면 본인 고객도 못 봄). (3) 설정탭에서 로그인 이메일을 등록해야 합니다.

## 4. Supabase 스키마

프로젝트: `sradnglutbzbyyunjyah`

| 테이블 | 주요 컬럼 | 비고 |
|---|---|---|
| `customers` | `client_name, phone, addr, stage, staff_name, price, is_archived, order_status(jsonb), ...` | 고객 정보. `order_status`는 카테고리별(`fabric`/`production`/`blind`/`material`/`install`) 발주 완료여부·거래처·날짜를 기록하는 발주현황판 데이터 — 견적서 앱의 "발주서" 생성시 자동 갱신됨(9번 섹션 참고) |
| `estimates` | `customer_name, price, performance_revenue, status, data(jsonb), install_date, measure_date_tbd, install_date_tbd, ...` | 견적 기록. `measure_date_tbd`/`install_date_tbd`는 "날짜미정" 체크박스 상태(boolean) — 실측·시공일이 비어있어도 저장시 경고에 안 걸리게 함 |
| `surveys` | `client_name, phone, addr, space, answers(jsonb), staff_name, status` | 설문 응답 (레거시 스키마, 단수형 컬럼명 주의). `status`는 제출 시 `'신규'`로 저장되고, `apps-script-survey-to-customer.js`가 처리 후 `'등록완료'`로 변경 |
| `as_records` | (마이그레이션만 존재, 앱에서 미사용) | AS 접수 — 기능 미구현 |

**데이터 보호**:
- 전 테이블 `is_archived` 컬럼으로 소프트 삭제 — 실제 DELETE는 RLS에서 마스터 전용으로 제한됨 (`migration_soft_delete.sql`, `migration_auth_rls.sql`)
- 모든 API 호출은 로그인 토큰(Supabase Auth) 기준으로 인증되며, RLS 정책이 스태프별 접근범위를 강제함 (3번 섹션 참고)
- **⚠️ 백업/임시 테이블(`*_backup_*`) 규칙**: 작업 중 스냅샷용으로 `customers_backup_YYYYMMDD` 같은 테이블을 만들 경우, **반드시 `ALTER TABLE ... ENABLE ROW LEVEL SECURITY`를 함께 실행**할 것. 정책을 안 만들어도 RLS만 켜두면 "누구도 접근 불가" 상태가 되어 안전합니다. (2026-08-26: 과거에 만든 백업 테이블 8개가 이 조치 없이 방치되어 외부 anon key로 조회 가능한 상태였던 것을 발견·수정함. 주기적으로 Supabase 보안 어드바이저로 재검사할 것.)

**⚠️ 로그인/권한/데이터 저장구조 관련 작업 시**: 코드를 고치기 전에 `CHANGE_IMPACT_CHECKLIST.md`를 먼저 읽으세요. 여러 화면에 걸쳐 영향을 주는 변경에서 반복적으로 발생했던 실수(전수조사 누락, 이름 충돌 등)를 방지하기 위한 체크리스트입니다.

**마이그레이션 SQL 실행 순서** (신규 환경 구축 시):
1. `supabase_setup.sql` → 기본 테이블 생성
2. `migration_v2.sql`, `migration_payment.sql` → 컬럼 추가
3. `migration_soft_delete.sql` → 삭제방지 적용 (필수)
4. `migration_surveys.sql`은 **실행하지 마세요** — surveys 테이블은 이미 다른 스키마로 존재함

## 5. Google Apps Script 자동화 (3개, 각각 별도 프로젝트로 배포)

| 스크립트 | 트리거 방식 | 역할 |
|---|---|---|
| `apps-script-automation-hub.js` | 웹 앱 (POST: 앱에서 실시간 호출) + `doGet` (GET: 브라우저에서 URL로 직접 실행) | 발주서/의뢰서/견적서를 카테고리별(제작/원단/블라인드/레일외 부자재/전동/실측시공/견적서)로 구글드라이브에 저장. 고객명단 구글시트("DAH_고객명단") 현황판 동기화. `?action=cleanup&key=dah-cleanup-2026`으로 `cleanupJunkCustomerRows`/`cleanupJunkDriveDocuments`(테스트 잔재 정리)를 편집기 접속 없이 바로 실행 가능(2026-09-04 신설) |
| `apps-script-daily-backup.js` | 시간 기반 트리거 (매일) | customers/estimates/surveys 전체를 JSON으로 구글드라이브("DAH_자동백업")에 영구 백업. 매일 백업 시 `dahCheckClientErrors()`도 함께 실행되어, `client_error_logs`에 새 오류가 쌓이면 자동 이메일 알림(2026-09-05 신설, `?action=checkErrors`로 수동 테스트 가능) |
| `apps-script-survey-to-customer.js` | 시간 기반 트리거 (분 단위, 예: 10분마다) | Supabase `surveys` 테이블에서 `status='신규'`인 설문을 찾아 `customers` 테이블에 자동 등록 후 `status='등록완료'`로 변경. ⚠️ 설치 후 `testProcessSurveys()`를 먼저 수동 실행해서 정상 동작을 확인하세요 (스크립트 상단 주석 참고) |

⚠️ **GitHub의 코드 변경은 Apps Script 편집기에 자동 반영되지 않습니다.** 파일 전체를 복사해서 해당 프로젝트 편집기에 붙여넣고 저장·재배포해야 실제로 작동합니다(구글 정책상 자동화 불가능한 유일한 수동 단계).

웹 앱으로 배포한 `apps-script-automation-hub.js`의 URL은 `dah-dashboard.html`과 `dah-estimate.html`의 `DRIVE_WEBHOOK_URL` 상수에 연결되어 있습니다.

**발주서 파일명 규칙**: `{견적번호 또는 날짜}_{고객명}_{거래처}.html` — 같은 견적번호로 재저장하면 기존 파일을 덮어씁니다 (며칠 뒤 수정해도 새 파일이 안 쌓임). 완전히 새 견적(새 견적번호)이면 새 파일이 생성됩니다.

## 6. 배포

- **호스팅**: Vercel (`dah-estimate.vercel.app`)
- **자동배포**: `main` 브랜치에 push되면 `.github/workflows/deploy.yml`이 Vercel 배포훅을 호출
- **스테이징(2026-09-06 신설)**: `dev` 브랜치에 push되면 `.github/workflows/deploy-staging.yml`이 GitHub Pages(`gh-pages` 브랜치)에 자동 배포됨 — `https://drawingathome.github.io/dah-estimate-/dah-dashboard.html` / `dah-estimate.html`. main 병합 전에 실사용자가 눈으로 먼저 확인할 수 있는 환경. 주의사항은 10번 섹션 참고.
- **수동배포** (비상용): 로컬에 클론된 레포에서
  ```bash
  git pull
  vercel --token <VERCEL_TOKEN> --prod --force
  ```
- **캐시버전 자동화(2026-09-17 신설)**: `dah-dashboard.html`/`dah-estimate.html`의 `<script src="/파일.js?v=...">` 버전 문자열은 이제 손으로 넣지 않습니다. `node scripts/bump-cache-versions.js`(또는 `npm run bump-versions`)가 각 JS 파일의 실제 내용을 MD5 해시로 계산해서 자동으로 채워 넣습니다 — 내용이 안 바뀌면 버전도 안 바뀌고, 한 글자라도 바뀌면 해시가 달라져 캐시가 자동으로 무효화됩니다. **파일을 고친 뒤 커밋 전에 항상 이 명령을 실행할 것.** CI(`node scripts/bump-cache-versions.js --check`)가 커밋 시점에 버전이 실제 내용과 맞는지 자동으로 검사해서, "코드는 고쳤는데 캐시버전을 깜빡한" 실수(2026-09-17에 실제로 2건 발생해서 뒤늦게 발견함)를 원천 차단합니다.

## 7. 테스트 / CI

`tests/` 폴더에 자동화된 회귀 테스트가 40여 개 있습니다 (Puppeteer 기반, `run-all.js`가 전체 실행). GitHub Actions로 **push할 때마다 자동 실행되며 정상 작동 중**입니다 (`.github/workflows/test.yml`).

로컬 실행:
```bash
node tests/run-all.js dah-dashboard.html
node tests/run-all.js dah-estimate.html
```

검사 항목(일부): 폰트 크기 정책 위반, 터치타겟 최소 크기(32px), 모바일 가로스크롤, 마스터/스태프 권한별 UI 노출, 로그인 흐름, 견적 계산, 매출 집계 정합성, 데이터 안전성(삭제/복구), 여러 기기 동기화, 경쟁 상태(race condition) 등. 자세한 내용은 `tests/README.md` 참고.

**가벼운 타입체크(2026-09-16 신설)**: 빌드 시스템 없이 `tsc --noEmit`만으로 두 앱을 각각 검사합니다(`tsconfig.dashboard.json`/`tsconfig.estimate.json` — 두 앱이 실제로 같이 안 돌아가므로 반드시 따로 검사해야 함, 안 그러면 `SUPABASE_URL` 같은 공용 변수가 "중복 선언"으로 잘못 잡힘). 이 코드베이스엔 타입 주석이 전혀 없어서 지금 당장 전체를 깨끗하게 만드는 건 비현실적이라(대부분 `document.querySelector`가 반환하는 제네릭 `Element` 타입에 `.style`/`.value`를 접근하는 흔한 패턴), 현재 상태를 `tests/typecheck-baseline/`에 스냅샷 떠두고 `tests/typecheck-check.js`가 **새로 생기는 오류만** 잡아내는 "ratchet" 방식으로 운영합니다(`run-all.js`에 포함되어 매번 같이 실행됨). 새 전역이 필요하면 `global.d.ts`에 선언을 추가할 것.
```bash
npm install                 # 최초 1회 (puppeteer + typescript)
npm run typecheck           # 두 앱 전체 타입체크 결과 확인(한국어)
node tests/typecheck-check.js  # 베이스라인 대비 새 오류만 확인
```

## 8. 알려진 제한사항 (개선 예정)

- **Supabase "Leaked Password Protection" 미활성화** — HaveIBeenPwned 대조 기능. Supabase 대시보드에서 토글만 켜면 되는데 아직 대기 중.
- **`!important` CSS 선언** — 대시보드/견적서 양쪽에 다수 존재. 대규모 정리를 진행했지만 완전히 0개로 만드는 것 자체가 목표는 아니며, "충돌 없이 정리된 상태"를 기준으로 판단 중. 대규모 일괄 정리는 반드시 실사용자가 화면을 직접 보며 검증할 수 있는 세션에서 진행할 것(무인 자동정리 금지 — 미묘한 시각적 회귀를 놓칠 수 있음).
- **AS(수리) 접수 기능** — `as_records` 테이블만 존재, 실제 UI 미구현. 구축 여부 결정 대기 중.
- **프랜차이즈 지점 분리 구조** — 현재 단일 사업자 기준 설계, 다중 지점 지원 안 됨.
- **원단 단가·필요량(야드) 자동계산 미구현** — 9번 참고. "원단량" 표시 자리는 있으나 계산 로직 없음(공식 확정 대기 중).
- **아이패드/아이폰(Safari, WebKit) 실기기 검증의 한계** — 개발 환경(Puppeteer/Chromium)은 크롬 엔진만 구동되어, 인쇄/PDF저장처럼 iOS 사파리에서만 재현되는 문제는 실기기 확인이 반드시 필요합니다.

## 9. 원단·거래처 정보 (하드코딩) / 발주 흐름

`dah-estimate.html`에 원단명(`fabric-list`)과 거래처명(`vendor-list`) datalist가 내장되어 있습니다. 새 거래처/원단 추가 시 해당 datalist에 직접 추가해야 합니다.

**⚠️ 원단명/원단거래처/컬러/레일거래처 입력창은 기본적으로 숨겨져 있습니다** (`.inner-fields{display:none!important}`, CSS 정책). 각 커튼/블라인드 행의 오른쪽 액션버튼(드래그/복사/삭제 옆) 🏢 아이콘을 눌러야 펼쳐집니다(`toggleInnerFields()`). **2026-06~2026-09 사이 이 토글 UI 자체가 존재하지 않아 몇 달간 아무도 이 값을 입력할 방법이 없었던 사고가 있었습니다** (실제 DB 확인 결과 해당 기간 견적서의 vendor/railVendor가 전부 빈 문자열). 화면에서 `display:none`으로 숨긴 입력 필드는 반드시 여는 방법(버튼/토글)이 함께 있는지 배포 전 확인할 것.

**발주서 → 발주현황판 자동연결** (2026-09-04): 견적서 앱에서 "발주서(거래처별)"를 생성하면(`printForVendor()`), 각 품목의 출처(커튼원단→`fabric`, 가공소 체크시→`production`, 레일→`material`, 블라인드→`blind`)를 자동 판별해서 `customers.order_status`를 갱신합니다(`updateOrderStatusFromVendorGroups()`, est-utils.js). 대시보드에서 별도로 체크할 필요가 없습니다.

원단 단가·필요량(야드/미터) 자동계산 기능은 아직 미구현 (화면에 "원단량: —" 자리만 있음, 계산 공식 확정되는 대로 추가 예정 — 8번 섹션 참고).

## 10. 스테이징 환경 (2026-09-06 신설)

`dev` 브랜치에 push하면 `.github/workflows/deploy-staging.yml`이 자동으로 GitHub Pages(`gh-pages` 브랜치)에 배포합니다. `main`에 병합하기 전에 실사용자가 눈으로 직접 확인할 수 있는 환경입니다.

- **URL**: `https://drawingathome.github.io/dah-estimate-/dah-dashboard.html`, `.../dah-estimate.html` (`.html` 확장자 필수 — vercel.json의 `/dashboard`, `/estimate` 같은 짧은 리라이트는 GitHub Pages에서 안 먹힘)
- **절대경로 자동치환**: GitHub Pages는 저장소명이 붙은 하위경로(`/dah-estimate-/`)에서 서빙되는데, 원본 HTML은 절대경로(`src="/xxx.js"`)로 스크립트를 부르므로, 배포 워크플로우가 dev 원본은 건드리지 않고 **경로만 상대경로로 치환한 사본**을 `gh-pages` 브랜치에 자동 생성합니다. `manifest.json` 안의 절대경로(PWA 아이콘용)는 아직 이 치환 대상에 포함되지 않았습니다 — 일반 브라우징에는 영향 없음(낮은 우선순위).
- **⚠️ 쓰기 차단(중요)**: 스테이징은 프로덕션과 **완전히 같은 Supabase 데이터베이스**를 그대로 사용합니다. 별도 스테이징 DB를 두지 않는 대신, `shared-staging-guard.js`가 알려진 안전한 도메인(`*.vercel.app`, `localhost`, `127.0.0.1`)이 아니면 Supabase·구글드라이브(Apps Script 웹훅)에 대한 쓰기(POST/PATCH/PUT/DELETE)를 전부 원천 차단합니다. 화면 읽기(GET)는 실제 데이터 그대로 정상 표시되고, 화면 상단에 "🧪 스테이징(읽기 전용)" 배지가 항상 보입니다. **새로운 쓰기 경로(새 API 호출, 새 웹훅 등)를 추가할 때는 이 안전장치의 차단 대상 도메인 목록(`BLOCKED_WRITE_DOMAINS`)에도 포함되는지 확인할 것** — 실제로 처음 만들 때 Supabase만 막고 구글드라이브 저장 경로(`fetch()` 기반)를 놓쳐서 뒤늦게 추가한 이력이 있음.
- **로그인 전 화면 확인 시 주의**: 스테이징은 매번 완전히 새로운 브라우저 세션(로그인 정보 없음)으로 열리므로, 대표님이 실제 서비스에서는 로그인이 유지된 채로 안 겪는 "로그인 전" 상태의 버그를 여기서 처음 발견할 수 있습니다(실제로 2026-09-06에 이렇게 로그인 전 불필요한 API 실패 경고를 하나 발견·수정함). 이건 스테이징의 결함이 아니라 스테이징이 제 역할을 한 것.
- **워크플로우 파일 자체는 Claude가 수정 불가**: GitHub 토큰에 `workflow` 스코프가 없어서, `.github/workflows/deploy-staging.yml` 내용을 바꾸려면 대표님이 GitHub 웹에서 직접 편집해야 합니다.
- **저장소 Actions 권한**: 이 워크플로우가 `gh-pages` 브랜치에 push하려면 저장소 Settings → Actions → General → Workflow permissions가 "Read and write permissions"로 설정되어 있어야 합니다(이미 설정 완료됨).
