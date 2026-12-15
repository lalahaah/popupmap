# 팝업스토어맵 — plan.md

> 기준 문서: `architecture_research.md`, `wireframe_main.html`
> 규칙: 이 문서에 명시된 순서대로만 실행. "구현해" 명령 전까지 코드 작성 금지.
> 완료된 항목은 `[x]`로 갱신하며 진행.

---

## 0. 프로젝트 정보

- 프로젝트명(가칭): `popupmap`
- 저장소: 신규 Next.js 14 프로젝트 (App Router, TypeScript)
- 배포: Vercel (Seoul region), GitHub push → 자동배포
- 환경변수 관리: `.env.local` (커밋 제외), Vercel 대시보드에서 기존 변수 있으면 편집, 신규만 추가

---

## 1. 폴더 구조 (수정/생성될 파일 경로)

```
popupmap/
├── prisma/
│   └── schema.prisma                          # DB 스키마 정의
├── src/
│   ├── app/
│   │   ├── layout.tsx                         # 루트 레이아웃, 폰트 로드
│   │   ├── page.tsx                           # 메인 지도+리스트 화면 (와이어프레임 기준)
│   │   ├── globals.css                        # Tailwind + 커스텀 토큰(ink/paper/red/yellow/blue)
│   │   ├── admin/
│   │   │   ├── page.tsx                       # 관리자 로그인
│   │   │   └── submissions/page.tsx           # 제보 승인 큐
│   │   └── api/
│   │       ├── popups/route.ts                # GET 목록(반경검색), POST 관리자 직접입력
│   │       ├── popups/[id]/route.ts           # GET 상세
│   │       ├── submissions/route.ts           # POST 사용자 제보
│   │       └── admin/submissions/[id]/route.ts # PATCH 승인/반려
│   ├── components/
│   │   ├── map/
│   │   │   ├── KakaoMap.tsx                   # 카카오맵 SDK 래퍼
│   │   │   └── PopupPin.tsx                   # D-day 배지 핀 컴포넌트
│   │   ├── list/
│   │   │   ├── PopupCard.tsx                  # 와이어프레임의 카드 (stub 배지 포함)
│   │   │   └── FilterChips.tsx
│   │   ├── layout/
│   │   │   ├── Sidebar.tsx                    # 데스크톱 사이드바
│   │   │   └── MobileSheet.tsx                # 모바일 바텀시트
│   │   └── forms/
│   │       └── SubmissionForm.tsx             # 제보 폼
│   ├── lib/
│   │   ├── prisma.ts                          # Prisma client singleton
│   │   ├── kakao.ts                           # 카카오맵 API 유틸
│   │   └── status.ts                          # start/end_date → upcoming/ongoing/ended 계산
│   └── types/
│       └── popup.ts
├── .env.local                                  # (커밋 제외) DATABASE_URL, KAKAO_MAP_KEY 등
└── package.json
```

---

## 2. DB 스키마 (Prisma, architecture_research.md 3장 기준 확정본)

```prisma
model Popup {
  id           String    @id @default(uuid())
  name         String
  brandId      String?
  brand        Brand?    @relation(fields: [brandId], references: [id])
  description  String?
  category     Category
  address      String
  lat          Float
  lng          Float
  startDate    DateTime
  endDate      DateTime?
  status       Status    @default(upcoming)
  sourceType   SourceType
  sourceUrl    String?
  images       String[]
  isSponsored  Boolean   @default(false)
  viewCount    Int       @default(0)
  createdAt    DateTime  @default(now())
  updatedAt    DateTime  @updatedAt
}

model Brand {
  id               String   @id @default(uuid())
  name             String
  instagramHandle  String?
  contactEmail     String?
  isPartner        Boolean  @default(false)
  popups           Popup[]
}

model Submission {
  id                String   @id @default(uuid())
  popupData         Json
  submitterContact  String?
  status            SubStatus @default(pending)
  createdAt         DateTime @default(now())
}

enum Category { FASHION BEAUTY FOOD GOODS EXHIBIT ETC }
enum Status { upcoming ongoing ended }
enum SourceType { manual user_submit brand_official }
enum SubStatus { pending approved rejected }
```

---

## 3. API 명세

### `GET /api/popups`
쿼리: `lat, lng, radius(km), category?, status?`
응답:
```json
{
  "popups": [
    { "id": "...", "name": "탬버린즈 성수 플래그십", "category": "BEAUTY",
      "lat": 37.544, "lng": 127.055, "endDate": "2026-07-20",
      "status": "ongoing", "images": ["..."] }
  ]
}
```

### `GET /api/popups/[id]`
상세 단일 객체 반환 (설명, 전체 이미지, 브랜드 정보 포함)

### `POST /api/submissions`
요청 바디: `{ name, address, lat, lng, category, startDate, endDate, images[], submitterContact? }`
- rate limit: IP 기준 1일 5건
- 응답: `{ status: "pending", id }`

### `PATCH /api/admin/submissions/[id]`  (auth 필요)
요청: `{ action: "approve" | "reject" }`
- approve 시 `Submission.popupData` → `Popup` 테이블로 승격 트랜잭션

### `POST /api/popups`  (auth 필요, 관리자 시드 입력용)
요청 바디: `Popup` 필드 전체 (Day1 시드 100개 입력용 — 스크립트로 반복 호출 가능하게 설계)

---

## 4. 단계별 실행 순서 (원칙: DB/Auth 먼저, 그다음 프론트)

- [x] **STEP A** — 프로젝트 초기화: Next.js 뼈대(package.json, tsconfig, tailwind.config, next.config), globals.css(디자인 토큰), layout.tsx(폰트), page.tsx(플레이스홀더), prisma.ts(client 싱글톤), .env.local.example 생성 완료. **Supabase 프로젝트 생성/DATABASE_URL 연결은 라하님 결정 필요 — 아래 확인 참고**
- [x] **STEP B** — `prisma/schema.prisma` 작성 완료 (2장 스키마 그대로 반영, 인덱스 추가: lat/lng, status, category). `prisma migrate dev`는 라하님이 Supabase `DATABASE_URL` 전달 시 바로 실행
- [x] **STEP C** — 관리자 인증(NextAuth v5, Credentials Provider, middleware로 `/admin/*` 보호) + `/api/popups` POST(시드 입력용, zod 검증) 
- [x] **STEP D** — 시드 데이터 50~100개 수동 입력 (architecture_research.md 4장 전략대로, 개발과 병행 진행)
- [x] **STEP E** — `GET /api/popups` 반경검색 구현 완료 (Haversine, category/status 필터). curl로 실제 검증 완료 (5km 반경 8건, BEAUTY 필터 3건 정확히 반환)
- [x] **STEP F** — Sidebar/PopupCard/FilterChips 구현 + 디자인 토큰(색상/폰트) 완전 적용 완료. 실제 API 데이터 8건 렌더링, 주소 필드 정상 표시, Archivo Black 폰트 및 브랜드 컬러(옐로/레드/블루) 육안+devtools 검증 완료.
- [x] **STEP G** — 카카오맵 연동 완료. D-day 배지 마커 정상 표시, 리스트-지도 데이터 동기화 확인.
      **디버깅 노트**: 지도가 안 보이던 근본 원인은 Kakao API/SDK 문제가 아니라, 
      page.tsx 최상위 컨테이너가 퍼센트 기반(h-full)이라 body/html에 명시적 높이가 
      없어 전체 높이 체인이 0으로 계산된 것. h-screen(뷰포트 고정)으로 교체 후 해결.
      앞으로 전체 화면 레이아웃 컴포넌트는 h-full 대신 h-screen을 최상위에 
      명시하는 걸 기본으로 할 것.
- [x] **STEP H-0** — 팝업 상세 뷰: 카드/마커 클릭 시 상세 정보(설명, 주소, 기간, 출처 링크) 
      표시. plan.md 최초 설계에서 누락된 항목, STEP G 완료 후 추가됨.
- [x] **STEP H** — 모바일 바텀시트 (wireframe_main.html의 .mobile-sheet 이식)
- [x] **STEP H-1** — 지도 터치 드래그 차단 문제 수정
- [x] **STEP H-2** — 바텀시트 드래그 제스처 추가
- [x] **STEP I** — `SubmissionForm.tsx` + `POST /api/submissions`
- [x] **STEP J** — 관리자 승인 큐 (전체 필드 편집 가능) 완료
- [x] **STEP J-1** — 기타 카테고리 추가 + 정렬 기능(마감임박/신규/인기순) 구현 완료
- [x] **STEP J-2** — 사이드바-지도-상세팝업 상호 연동 완료
- [x] **STEP J-3** — 카드/핀 클릭 하이라이트 연동 통일 + 시각 개선 완료
- [x] **STEP J-4** — 상세팝업 배경 블러 제거, 지도 반응 동시 노출 완료
- [x] **STEP K** — `status.ts` 배치 로직 → Vercel Cron 1일 1회 등록 (upcoming/ongoing/ended 자동 갱신)
- [x] **STEP K-1** — 종료 팝업 시각적 구분 (지도 회색 핀, 리스트 하단 정렬+회색 처리) 완료
- [ ] **STEP L** — Vercel 배포, 도메인 연결, 최종 QA

### STEP M — 자동화 · 트래픽 · 수익화 (2026-12 분석 기반)

> 진단 요약: 수집 자동화(L-30)는 구현돼 있으나 ① 승인 큐가 병목(`MAX_PENDING_AUTO=30` 도달 시 수집 중단),
> ② LLM이 검색까지 담당해 품질 불안정, ③ 수익 장치가 UI에 없고(`isSponsored` 미사용), ④ 측정 수단 없음(`viewCount` 증가 로직 부재).
> 순서 원칙: **측정 → 콘텐츠 자동화 → 수익 접점 → 트래픽(SEO) → 안정화**.

- [x] **STEP M-0** — 측정 인프라: 조회/원문클릭/공유 이벤트 수집(`PopupEvent`), `viewCount` 실제 증가, Vercel Analytics + GA4(옵션), 관리자 통계 페이지(`/admin/stats`)
      - 신규: `prisma/migrations/*_add_popup_events`, `src/app/api/popups/[id]/events/route.ts`, `src/lib/track.ts`, `src/components/analytics/*`, `src/app/admin/stats/page.tsx`
      - 수정: `prisma/schema.prisma`, `src/app/layout.tsx`, `src/components/detail/PopupDetail.tsx`, `src/app/popup/[id]/page.tsx`, `src/components/AdminNav.tsx`, `.env.local.example`, `src/app/privacy/page.tsx`(분석 도구 고지 1문단)
      - 개인정보: 이벤트에 IP/UA/사용자 식별자 저장하지 않음 (popupId, type, createdAt만)
      - 배포 순서: Supabase에 migration 적용(`prisma migrate deploy`) → push. 미적용 상태여도 `viewCount`는 증가하고 이벤트 insert만 조용히 실패하도록 설계
- [x] **STEP M-1** — 수집 소스 재설계 (※ 네이버 검색 API 기반안 폐기) — 1차 완료(공식 일정 붙여넣기 + 그라운딩 수집기 스위치)
      - 폐기 사유: NAVER API HUB 검색 API 특약(2026-10-07 시행)이 ① "네이버 검색결과를 제공하기 위한 목적으로만" 이용, ② 데이터(가공·파생물 포함) 복사·저장·캐싱 금지(임시 보관 24시간/최대 21일), ③ "데이터를 AI에 입력하거나 학습·개선·평가 및 노출 등에 활용" 금지, ④ "검색 API 서비스를 활용하여 수익을 얻는 행위" 금지. 후보 수집→LLM 추출→DB 저장→스폰서 수익화 구조와 정면 충돌. (출처: NAVER API HUB 서비스 이용 약관 PDF, 검색 API 특약 1.1~1.4)
      - 대안(약관 확인 후 소규모 시험): 한국관광공사 TourAPI(공공데이터포털), 몰·백화점 공식 팝업 일정(수동 열람 기반), 브랜드 직접 등록(M-5). 기존 Gemini 수집기는 유지하되 구글 그라운딩 약관 별도 확인 필요.
      - **약관 점검 결과(2026-12)**: Gemini API 추가 약관의 "Grounding with Google Search" 조항은 검색 요약 기준으로 Grounded Results·Search Suggestions의 저장·캐싱·복사·재배포·분석·학습을 금지하고(예외: 표시 최적화용 텍스트 30일/채팅 기록 6개월 등 — **문서 버전마다 기간이 달라 확정 못 함**), 질문한 본인에게만 표시하도록 한다. 약관 원문(ai.google.dev)은 이 개발 환경에서 열리지 않아 **원문 직접 확인은 못 했다**. 후보를 DB에 저장해 전체 방문자에게 보여주는 기존 수집기(L-30/M-2)는 충돌 소지가 있어 **사용자 결정으로 기본 OFF**.
      - **TourAPI**: 관광·축제 행사 위주라 팝업스토어가 거의 없을 가능성이 높고, 운영 키 신청·약관(상업적 이용·저장) 원문 확인이 필요해 이번엔 미구현(후보로 유지). data.go.kr 접속도 이 개발 환경에서는 막혀 호출 테스트 불가.
      - **구현**: ① `COLLECTOR_ENABLED=1`일 때만 `/api/cron/collect-popups`가 동작(기본 OFF, 꺼져 있으면 200 `{skipped:'disabled'}`). ② **공식 일정 붙여넣기 도구** `/admin/import`(`POST /api/admin/import`, `src/lib/collector/extract-text.ts`): 관리자가 공식 페이지를 직접 읽고 본문을 붙여넣으면(최대 3만 자) Gemini가 **검색 도구 없이** 붙여넣은 글만 구조화 → 붙여넣은 글과 대조(`judgeCandidate` 재사용, AI가 지어낸 항목은 "글에서 이름 미확인") → 기존 등록·배치 내 중복 표시(출처 주소가 같아도 중복으로 보지 않음) → 관리자가 고른 것만 승인 대기 큐(`Submission` pending, `autoMeta.origin='admin-paste'`, "공식 일정 가져오기" 뱃지)에 추가. 바로 게시되지 않고 기존 승인 화면(전체 필드 편집)에서 게시. 스키마 변경 없음.
      - **후속**: 브랜드 직접 등록 폼(공식 출처 표시), TourAPI 시험 연동, 그라운딩 수집기 약관 원문 확인 후 ON/제거 결정, 몰·백화점별 정형 파서.
- [x] **STEP M-2** — 자동 게시 + 사후검수 (승인 큐 병목 해소)
      - 자동 게시 조건(전부 충족 시에만): 출처검증 `verified` + 종료일 존재 + 시작≤종료·기간 120일 이하 + 모호하지 않은 주소 + 카카오 **주소검색(address) 매칭 성공**(키워드 대체검색 불가) + 한국 좌표 범위 + 중복 아님. 미충족 건은 기존처럼 승인 큐(`Submission`)로, 사유를 `autoMeta.queueReason`에 기록.
      - `AUTO_PUBLISH=1` 환경변수가 있을 때만 실제 게시(기본 OFF). OFF에서도 `dryRun=1`이 "게시될 후보/큐로 갈 후보와 사유"를 보여줌 → 먼저 눈으로 검증한 뒤 ON.
      - 1회 상한 `MAX_AUTO_PUBLISH=8`. 자동 게시가 켜져 있으면 승인 큐가 가득 차도(`MAX_PENDING_AUTO`) 수집은 계속하고, 큐에 못 넣는 건은 폐기(`queue_full`).
      - 스키마: `AutoPublication`(popupId PK, meta Json, reviewedAt, createdAt) 신규 테이블 — `Popup` 테이블은 건드리지 않아 마이그레이션 전 배포해도 공개 사이트가 깨지지 않음. `sourceType`은 `manual` 유지.
      - 사후검수: `/admin/popups`에 "자동등록 검수 대기" 탭·뱃지·"검수 완료" 버튼, 관리자 상단 네비에 대기 건수 표시. 수정 저장 시 자동 검수 완료 처리.
      - 삭제 메모리: 자동등록 팝업을 관리자가 삭제하면 `rejected` Submission(tombstone)을 남겨 다음 수집에서 부활하지 않도록 함(중복 판정이 제보 이력 120일을 봄).
      - 수집 크론 `maxDuration` 60→120초(지오코딩 단계 추가분).
- [x] **STEP M-3** — 진행 중/예정 팝업 주 1회 재검증 (종료일 변경·조기종료·연장 감지 → 관리자 알림 큐)
      - 신규: `src/lib/recheck/{config,signals,decide,run}.ts`, `src/app/api/cron/recheck-popups/route.ts`, `src/app/admin/rechecks/{page,RechecksClient}.tsx`, `src/app/api/admin/rechecks/[popupId]/ack/route.ts`, `prisma/migrations/20261216000000_add_popup_recheck`
      - 수정: `src/lib/collector/verify.ts`(`fetchPageText`/`judgeCandidate` 분리 + `httpStatus` 추가, 동작 동일), `prisma/schema.prisma`(PopupRecheck), `vercel.json`(크론 `45 15 * * 1,4`), `AdminNav`/`admin/layout.tsx`(뱃지), `admin/popups/{page,PopupsClient}.tsx`(`?edit=ID` 진입)
      - 설계 원칙: **알림 피로 방지** — 기준선(첫 검사)은 저장만, 이전에 확인되던 것이 달라질 때만 알림. 관리자가 "확인 완료"한 사유는 재알림 없음(새 사유는 알림). 일시 오류는 연속 2회부터, 404/410은 즉시.
      - 감지 한계(알림이 오지 않는 경우): ① 처음부터 읽을 수 없는 출처(SNS·로그인 필요·봇 차단) ② 처음부터 일정이 본문에 없던 출처 ③ 이미지/영상으로만 안내되는 변경 ④ 규칙에 없는 표현의 변경 안내. 이런 팝업은 사람이 가끔 확인해야 함.
      - 크론 `CRON_SECRET` 미설정이면 401(비어 있어도 통과하지 않음)
      - **후속(미구현)**: 알림 이메일/푸시, 변경 날짜 자동 제안(LLM), 자동 수정·종료 처리(현재는 알림 큐까지만), 기존 `update-status` 크론의 `CRON_SECRET` 미설정 시 인증 우회 가능성 정리(M-7)
- [x] **STEP M-4** — 스폰서 슬롯: `isSponsored` 팝업 목록 상단 고정 + 지도 핀 강조 + "AD" 표기(표시광고 규정). `Brand.isPartner` 뱃지
      - 목표: 광고주가 비용을 내면 눈에 띄는 노출을 주는 가장 가벼운 MVP. **DB 스키마 변경 없음**(기간 제한은 팝업 종료로 자연 만료).
      - 공개 API: `GET /api/popups` 응답에 `isSponsored`, `brand{name,isPartner}` 추가. 타입 `src/types/popup.ts` 확장.
      - 정렬(`src/lib/sort-popups.ts`, `MAX_SPONSORED_SLOTS=3`): `[스폰서(종료 아님, 최대 3) 상단 고정] → [나머지] → [종료(항상 맨 아래)]`. 각 그룹 안은 현재 정렬 기준(마감/신규/인기). 카테고리·검색 필터가 끝난 결과 안에서만 노출. 슬롯 밖 4번째 이후 스폰서는 일반 정렬에 섞이되 AD 표기·강조는 유지.
      - 표시광고: 스폰서 카드 "AD 광고" 칩, 핀 "AD" 마크, 상세 패널·`/popup/[id]` 페이지에 "광고 · 광고주로부터 대가를 받고 노출되는 팝업입니다." 한 줄 + "AD 광고" 칩. 종료된 스폰서도 AD 표기는 유지하되 강조(노란 핀·zIndex)는 제거(회색 규칙 우선).
      - 핀: 스폰서(진행/예정)는 노란 배경(`brandYellow`) + 큰 크기 + 굵은 테두리 + AD 마크, CustomOverlay zIndex 하이라이트 50 > 스폰서 10 > 일반 1. (당시에는 `.stub`/`.card-border`가 유틸리티를 덮어 `!bg-brandYellow`를 썼으나 STEP N-1에서 근본 해결되어 `!` 없이 `bg-brandYellow`.)
      - 카드: 스폰서 카드 `bg-brandYellow/10`, 파트너 브랜드는 "공식 파트너" 뱃지(스폰서 여부와 무관).
      - 관리자: `AdminPopupForm`에 "공식 파트너 브랜드" 체크박스(브랜드 입력 시에만 활성). `Brand.isPartner`는 브랜드 단위 값. 공통 헬퍼 `src/lib/brand.ts`(`resolveBrandId`): 신규 등록(`POST /api/popups`)·제보 승인은 해제(false)를 반영하지 않고 승격(true)만, 기존 팝업 수정(`PATCH`)은 브랜드명이 그대로일 때만 해제까지 반영(다른 브랜드로 바꿀 때 그 브랜드의 기존 파트너 상태를 지우지 않음). 관리자 목록에 "스폰서 AD"/"파트너" 뱃지.
      - **후속 과제**: ~~스폰서 기간(`sponsoredUntil`)·만료 자동 해제~~ → **M-9에서 구현**. 스폰서가 3개를 넘으면 공정 로테이션(현재는 정렬 기준 상위 3개가 고정). 스폰서 노출/클릭 성과 리포트는 M-8과 연계.
- [~] **STEP M-4.1** — **철회(사용자 결정, STEP N-2)**: 관리자 이미지 자동 가공(sharp)·카테고리 기본 이미지·출처 이미지 후보 보기 제안 모두 폐기. 이미지는 사용자가 저작권 없는 이미지를 고르거나 AI로 생성해 직접 업로드(이전 방식: 원본 저장 + URL 입력). 이미지 자동화는 요청 없이 제안/구현하지 않는다.
- [x] **STEP M-5** — `/for-brands`: 팝업 등록·노출·운영 대행 문의 폼 (`BrandInquiry` 모델)
      - 신규: `src/app/for-brands/page.tsx`, `src/components/forms/BrandInquiryForm.tsx`, `src/app/api/brand-inquiries/route.ts`, `src/lib/brand-inquiry.ts`(라벨 공통), `src/app/admin/inquiries/{page,InquiriesClient}.tsx`, `src/app/api/admin/inquiries/[id]/route.ts`(PATCH 상태·메모, DELETE), `prisma/migrations/20261215100000_add_brand_inquiry`
      - 수정: `prisma/schema.prisma`, `AdminNav`(브랜드 문의 메뉴+신규 뱃지), `admin/layout.tsx`, `Sidebar`/`MobileSheet`(광고·제휴 문의 링크), `sitemap.ts`, `privacy/page.tsx`
      - 스팸 방어: 동의 필수(`consentAt` 저장) / 숨김 입력칸(`website`) / 같은 이메일 24시간 3건·전체 1시간 30건 제한(DB 카운트, 서버리스 안전, IP 미저장)
      - 개인정보: 이메일·연락처 포함 → 테이블 RLS 활성화(공개 API 차단), 관리자만 조회·삭제. **보유기간(확정): 접수일로부터 1년 후 파기, 계약 체결 건은 계약·정산 자료로 5년 별도 보관, 삭제 요청은 즉시 파기**(`/privacy` 3항 + 폼 동의 문구 반영). 자동 파기는 미구현 → 수동 삭제(관리자 문의함), 후속 STEP에서 만료 정리 기능 검토
      - 후속(미구현): 신규 문의 알림 이메일, 문의→브랜드/팝업 등록 연결, 문의 CSV 내보내기
- [x] **STEP M-6** — SEO: 서버 렌더링 랜딩(`/area/[slug]`, `/this-week`, `/closing-soon`), Event JSON-LD, sitemap 정리(종료 팝업 우선순위 하향)
      - 신규: `src/app/{this-week,closing-soon}/page.tsx`, `src/app/area/[slug]/page.tsx`, `src/components/seo/{PopupLinkCard,SeoPageShell}.tsx`, `src/lib/{areas,geo,kst,seo-popups,json-ld}.ts`
      - 수정: `src/app/popup/[id]/page.tsx`(canonical + Event JSON-LD), `src/app/sitemap.ts`, `Sidebar`/`MobileSheet`(링크)
      - 지역은 `Popup`에 필드가 없어 중심 좌표+반경으로 판정. 지역 확장은 `areas.ts` 배열에 추가. 팝업 0건 지역은 noindex + sitemap 제외.
      - 종료 팝업: 페이지는 유지, sitemap priority 0.3/monthly로 하향(진행·예정 0.8/daily). 랜딩에는 종료 팝업을 싣지 않음(KST 날짜로도 필터 → 크론 지연에도 안전).
      - 스폰서: 랜딩(편집 페이지)에서는 상단 고정하지 않고 "AD 광고" 표기만 유지.
      - JSON-LD: 팝업 이름·설명은 누구나 제보 가능한 값 → `serializeJsonLd`가 `<`/U+2028/2029 이스케이프. 장소명은 별도 필드가 없어 주소 사용.
      - **후속(미구현)**: 랜딩·sitemap 캐시 헤더(M-7), 지역 소개 문구 보강(현재 한 줄 blurb — 콘텐츠가 얇으면 순위에 불리), 상세 페이지 `/popup/[id]` 내부 링크(같은 지역·관련 팝업), Search Console 색인 현황 점검 후 지역/문구 조정
- [x] **STEP M-7** — 안정화 (완료)
      - [x] **캐시**: `GET /api/popups` 성공 응답에 `Cache-Control: public, s-maxage=60, stale-while-revalidate=120`(오류 응답 제외), 메인 페이지 요청 좌표를 소수 3자리로 반올림(CDN 적중률). `/this-week`·`/closing-soon`·`/area/[slug]`(지역 8개 사전 생성)·`/popup/[id]`는 ISR `revalidate=300`, `sitemap.xml`은 `revalidate=3600`. 동적 경로가 ISR이 되려면 `generateStaticParams`가 필요해 추가(`/popup/[id]`는 빈 배열 = 첫 요청 시 생성). `/popup/[id]`는 `generateMetadata`와 본문의 중복 조회를 `cache()`로 합치고 **DB 오류를 404로 바꾸지 않음**(404가 캐시되어 정상 페이지를 덮어쓰는 것 방지). 빌드 중 DB 접속 불가 시 랜딩 조회는 빈 목록으로 대체(빌드 실패 방지, 런타임 오류는 그대로 던져 이전 캐시 유지). 조회수 이벤트는 브라우저에서 보내므로 캐시와 무관.
      - [x] `status.ts` KST 기준 통일(`calculatePopupStatus(start, end, now?)`) — 00:15 KST 크론이 전날 기준으로 계산하던 문제 해결.
      - [x] `/api/cron/update-status`: `CRON_SECRET` 미설정 시 인증 통과하던 문제 수정(비어 있으면 401).
      - [x] **rate limit DB 기반 전환**: 메모리 `Map`(서버리스 인스턴스마다 따로 세서 무효)을 제거. 제보 `POST /api/submissions` = 최근 1시간 전체 30건·승인 대기 300건 상한, 리뷰 `POST /api/popups/[id]/reviews` = 팝업별 20건/시간·전체 100건/시간 상한. **IP를 저장하지 않으므로(M-5와 같은 방침) 사람별이 아니라 전체 기준 상한** — 사람(IP)별 제한이 필요하면 Vercel Firewall 속도 제한 규칙 병행. 입력 검증을 먼저 하고 그 다음 제한 확인. 스키마 변경 없음.
      - [x] **`GET /api/popups` bbox**: 반경 검색 시 좌표·반경을 먼저 검증(반경 0 이하·200km 초과는 400)하고 DB에서 위경도 사각형(`[lat, lng]` 인덱스)으로 1차 필터 → Haversine 2차 필터. 구면 공식(`asin(sin(d)/cos(lat))`)·`getDistance`와 같은 지구 반지름 사용. 600건 무작위 데이터·224개 쿼리에서 전수 비교와 100% 일치.
      - [x] **관리자 수정 즉시 반영**: `src/lib/revalidate-public.ts`(`revalidatePublicPopupPages`) — 관리자 팝업 수정·삭제·승인·직접 등록, 상태 갱신 크론(변경 시), 자동 게시 후 `/this-week`·`/closing-soon`·`/area/*`·`/sitemap.xml`·해당 `/popup/[id]` 캐시를 즉시 비움. `GET /api/popups`(지도 목록)는 CDN 헤더 캐시라 비울 수 없어 최대 1~3분 지연 유지.
      - [~] 수집 크론 `maxDuration`: **변경 없음**(현재 120초). 최악 시간 추정 LLM 최대 ~50초 + 출처 검증 3묶음 + 지오코딩이라 대체로 안쪽이지만 실제 실행 시간 데이터가 없어 근거 없이 늘리지 않음. 다음 수집 `?dryRun=1` 응답의 `elapsedMs`/`timeBudgetWarning`(45초 초과 시 true)로 확인 후 필요하면 조정.
- [x] **STEP M-8** — 브랜드 성과 리포트 (완료): 팝업별 조회/원문클릭/공유 집계를 브랜드에 읽기 전용 링크로 제공 (유료 노출 전환용)
      - 관리자 `/admin/reports`에서 팝업을 골라 링크 생성·복사·폐기·기록 삭제. 링크는 `/report/[token]` (토큰 24바이트 무작위 base64url 32자, 로그인 불필요, 아는 사람만 열람).
      - 리포트: 상세 조회·원문 클릭·공유·원문 클릭률, 일별(KST) 막대+표, AD 노출 여부, 집계 기준 문구, 인쇄/PDF 저장. 건수만 표시(개인정보·다른 팝업·관리자 정보 없음).
      - 보안/운영: `noindex`·`no-referrer`·no-store, robots `/report` 차단, 잘못된 형식/폐기/없는 토큰은 모두 404. 열람 횟수(`openCount`/`lastOpenedAt`)는 봇·관리자 제외, IP 미저장.
      - 신규 테이블 `ReportLink`(RLS ON). 마이그레이션 `20261217000000_add_report_link` — 미실행 시 관리자 화면은 안내 문구, 공개 사이트는 정상.
      - **한계/후속**: ~~목록·지도 노출수 미집계, 스폰서 기간 미추적~~ → **M-9에서 해결**. 사이트 평균 대비 비교·CSV·리포트 링크 만료일·브랜드별 묶음 리포트는 미구현.

- [x] **STEP M-9** — 광고 판매 준비 (완료): 스폰서 기간 자동 해제 + 목록·지도 노출수 + 리포트 반영
      - **DB** (`20261218000000_add_sponsored_until_and_impressions`, 멱등 SQL·RLS): `Popup.sponsoredUntil DateTime?`(null=무기한 → 기존 스폰서는 그대로), 신규 `PopupImpressionDaily(popupId, day[KST date], surface['list'|'map'], sponsored, count)` 복합 PK — 이벤트당 행이 아니라 하루 합계 1행(개인정보·IP 없음). **Popup에 컬럼이 생기므로 배포 순서: SQL 먼저 → 코드 머지**(반대면 팝업 조회 전체 실패).
      - **만료 판정은 `src/lib/sponsor.ts`(`isSponsorActive`/`sponsorState`) 한 곳**: 종료일(KST) 당일까지 광고, 다음 날 0시 해제. DB의 `isSponsored`는 true로 남겨 이력 보존(리포트·관리자에서 "광고 종료"). 서버의 모든 읽기 경로(`GET /api/popups`·`seo-popups.ts`·`/popup/[id]`·`report.ts`)가 실효값을 `isSponsored`로 내보내므로 `sort-popups.ts`·핀·카드는 코드 변경 없이 자동 해제(크론·DB 갱신 없음). 공개 API 응답에는 `sponsoredUntil`을 싣지 않음. 지도 목록 CDN 캐시(1~3분)·ISR(5분) 때문에 해제 반영은 최대 수 분 지연.
      - **관리자**: 폼에 "광고 종료일"(비우면 무기한, 지난 날짜면 경고), 저장 API 3곳(직접 등록·수정·제보 승인) zod 검증(`YYYY-MM-DD`, 광고를 끄면 종료일도 비움), 목록 뱃지 `스폰서 AD ~MM.DD`/`무기한`/`광고 종료 ~MM.DD`.
      - **노출수**: `POST /api/impressions`(`{surface, ids≤60}`) ← 클라이언트 `trackImpression`(`src/lib/track.ts`). 기준 = 목록 카드 50% 이상 **1초 이상** 보임(`PopupCard` IntersectionObserver) / 핀이 지도 화면 안에 있고 지도가 **1초 멈춘 뒤**(`KakaoMap` idle). 탭 세션(sessionStorage)당 팝업·노출면별 1회, 숨김 탭 제외, 2초 모아 묶음 전송(pagehide 시 즉시). 서버: 봇 UA·UA 없음·로그인 관리자 제외(204), 본문 8KB·60개 상한, 존재하지 않는 ID 무시, `광고 여부`는 서버가 DB로 판정(클라이언트 값 불신), `INSERT … ON CONFLICT DO UPDATE count+1`로 원자적 합산(동시 40건 → 정확히 40 검증).
      - **리포트**: `/report/[token]` — 광고 기간 표기(노출 중 ~날짜 / 종료), 노출·조회·노출 대비 조회율·원문클릭률 카드, "광고 기간 성과"(광고 중 집계된 노출만), 일별 노출/조회 막대 + 표(AD 노출 표시), 집계 기준 문구. `/admin/reports` — 후보/링크에 광고 상태 뱃지, 링크별 `노출·조회·원문클릭` 합계. 노출 테이블이 없으면 해당 항목만 "준비 중"(리포트·관리자 정상).
      - **한계/후속**: 한 방문에서 같은 팝업은 1회(도달 근사, 순수 횟수 아님). IP 미저장이라 노출 API 남용 방지는 Vercel Firewall에 의존(전체 기준 상한 없음). 기존 조회/클릭/공유 이벤트(`PopupEvent`)는 관리자 접속을 제외하지 않음(노출수만 제외). `/this-week`·`/area/*` 등 SEO 랜딩 카드는 노출 미집계. 광고 시작일(`sponsoredFrom`)·예약 광고·스폰서 3개 초과 시 로테이션·팝업별 AD 노출 상한은 미구현.

### STEP N — 안정화 · 버그 수정

- [x] **STEP N-1** — D-day 스텁 캐스케이드 수정 (디자인 시그니처 "티켓 스텁 배지" 복구)
      - 증상: 상세 패널·`/popup/[id]`의 D-day 스텁이 전체 폭 검정 막대. NEW 빨강·종료 회색·하이라이트(카드 테두리·핀 배경) 색이 무시됨.
      - 원인: `src/app/globals.css`의 `.stub`(position/background/color), `.stub::after`, `.card-border`(border/box-shadow)가 `@layer` 없이 선언 → 생성 CSS에서 Tailwind 유틸리티 **뒤**에 놓여 동일 특이도에서 항상 이김.
      - 해결: 세 선택자를 `@layer components`로 이동. 레이어 안에서는 유틸리티가 항상 이기므로 기본값(검정 배경·종이색 노치)만 정의. **규칙: 커스텀 클래스는 `@layer components`/`utilities` 안에 둔다.**
      - 사용처 점검(계산된 스타일 전/후 비교 + 스크린샷): PopupDetail, `/popup/[id]`, PopupCard, PopupPin, Sidebar(`D+0`), MobileSheet("오늘 N곳 NEW") — Sidebar/MobileSheet는 유틸리티 없이 기본값만 써서 전/후 동일.
      - 의도 대비 확인: NEW=빨강(F), 하이라이트=카드 빨간 테두리·핀 빨강(J-3), 종료=회색 스텁·핀(K-1), 스폰서 핀 노랑 유지(M-4). 기본 스텁은 와이어프레임대로 검정(`PopupPin`의 `bg-paper text-ink`는 지금까지 한 번도 적용된 적 없는 값이라 제거, `/popup/[id]` 기본도 검정).
      - 부수 수정: `/popup/[id]` 히어로 `overflow-hidden` 제거(스텁이 `-bottom-3.5`로 걸쳐 나오는데 잘림, 이전엔 막대에 가려 안 보였음). 스폰서 핀 `!bg-brandYellow`/`!text-ink` 및 불필요한 `!text-white` → 일반 유틸리티.
      - 수정 파일: `src/app/globals.css`, `src/components/map/PopupPin.tsx`, `src/components/list/PopupCard.tsx`, `src/components/detail/PopupDetail.tsx`, `src/app/popup/[id]/page.tsx`. DB 스키마 변경 없음 → 배포 시 마이그레이션 불필요.
      - 미검증: 실제 카카오맵 SDK/실기기 렌더링(가짜 SDK로 대체), 모바일 바텀시트에서의 시각 확인(계산된 스타일로만 확인).

- [x] **STEP N-2** — STEP M-4.1 되돌림(`git revert 63dfdde`). 삭제: `src/lib/image-process.ts`, `src/components/ImageUploadField.tsx`, `src/components/ui/CategoryPlaceholder.tsx`, 의존성 `sharp`. 복원: `/api/admin/upload`(원본 저장), `AdminPopupForm` 이미지 입력(파일 선택 + URL), 카드/상세/`/popup/[id]`의 이미지 없을 때 그라데이션 박스. 유지: STEP M-4(스폰서)·STEP N-1(스텁 수정)은 그대로. DB 스키마 변경 없음.
각 STEP 완료 시 git commit 포함해서 다음 STEP으로. STEP 단위를 벗어나는 범위 확장(회원가입, 결제, 좋아요 등)은 이 문서에 없으므로 실행하지 않음 — 필요하면 plan.md에 먼저 추가 후 진행.

---

## 5. Antigravity CLI 전달용 스코프 원칙

- 각 STEP은 별도 프롬프트로 분리해서 전달 (한 번에 여러 STEP 요청 금지 — 범위 확장 방지)
- 프롬프트는 한국어로 작성, 해당 STEP의 파일 경로를 명시적으로 지정
- "이 STEP 외 다른 파일은 건드리지 마" 문구를 각 프롬프트에 포함

---

**다음 단계**: 이 계획에 피드백 있으신가요? 없으면 "구현 시작해" 명령으로 STEP A부터 진행합니다.
