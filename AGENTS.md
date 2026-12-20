# AGENTS.md — popupmap 프로젝트 컨텍스트

> 이 파일은 Antigravity CLI(Gemini)가 세션마다 참고할 지속 컨텍스트입니다.
> Source of Truth는 `plan.md`이며, 이 파일은 그 요약본 + 현재 진행상황입니다.
> **중요**: 각 프롬프트로 지시된 STEP과 파일 경로 외에는 절대 건드리지 마세요.

---

## 프로젝트 개요

- 이름: 팝업맵 (popupmap)
- 한 줄 정의: 전국 팝업스토어 오픈/마감 일정을 지도+리스트로 큐레이션하는 웹 서비스
- 참고 레퍼런스: 야장맵.kr (동일 UX 패턴 — 사이드바 리스트 + 지도, 모바일은 바텀시트)
- 디자인 시그니처: 팝업의 시한부성을 표현하는 "티켓 스텁 D-day 배지"(D-2, NEW, 마감임박)
- 초기 수익모델: 없음(트래픽 우선), 단 `Popup.isSponsored`, `Brand.isPartner` 필드로 향후 광고 확장 여지 열어둠

## 기술 스택

- Next.js 14 (App Router, TypeScript)
- Tailwind CSS (토큰: ink #16171B, paper #FAFAF7, brandRed #FF3D57, brandYellow #FFC700, brandBlue #4C6FFF)
- Supabase (PostgreSQL) + Prisma 5.22.0
- NextAuth (관리자 전용, 일반 유저는 비로그인)
- 카카오맵 JS SDK
- Vercel 배포 (Seoul region)

## 현재 진행 상황

- [x] STEP A — Next.js 뼈대, tailwind/tsconfig/next.config, globals.css(디자인 토큰), layout.tsx(폰트: Archivo Black/IBM Plex Mono/Noto Sans KR), page.tsx(플레이스홀더), lib/prisma.ts, .env.local.example
- [x] STEP B — `prisma/schema.prisma` 작성 완료 (Popup/Brand/Submission 모델, 인덱스: lat/lng, status, category). **`DATABASE_URL`(pooler, 6543) + `DIRECT_URL`(direct, 5432) 분리 설정 — Vercel 서버리스 커넥션 고갈 방지, ViewPoint에서 겪은 이슈 선제 대응.** `prisma migrate dev`는 Supabase 프로젝트 생성 후 진행
- [x] STEP C — 관리자 인증(NextAuth v5, Credentials Provider, middleware 보호) + 시드 입력용 API(`POST /api/popups`, zod 검증)
- [x] STEP D — 시드 데이터 50~100개 수동 입력
- [x] STEP E — GET /api/popups 반경검색 구현 완료 (Haversine, category/status 필터). curl로 실제 검증 완료 (5km 반경 8건, BEAUTY 필터 3건 정확히 반환)
- [x] STEP F — Sidebar/PopupCard/FilterChips 구현 + 디자인 토큰(색상/폰트) 완전 적용 완료. 실제 API 데이터 8건 렌더링, 주소 필드 정상 표시, Archivo Black 폰트 및 브랜드 컬러(옐로/레드/블루) 육안+devtools 검증 완료.
- [x] STEP G — 카카오맵 연동 완료. D-day 배지 마커 정상 표시, 리스트-지도 데이터 동기화 확인.
      **디버깅 노트**: 지도가 안 보이던 근본 원인은 Kakao API/SDK 문제가 아니라, 
      page.tsx 최상위 컨테이너가 퍼센트 기반(h-full)이라 body/html에 명시적 높이가 
      없어 전체 높이 체인이 0으로 계산된 것. h-screen(뷰포트 고정)으로 교체 후 해결.
      앞으로 전체 화면 레이아웃 컴포넌트는 h-full 대신 h-screen을 최상위에 
      명시하는 걸 기본으로 할 것.
- [x] STEP H-0 — 팝업 상세 뷰 완료. 카드/마커 클릭 시 상세 패널(설명/주소/기간/원문링크) 표시, 닫기(X/배경클릭) 정상 작동 확인.
- [x] STEP H — 모바일 바텀시트 구현 완료 (드래그 제스처 포함)
- [x] STEP H-1 — 지도 터치 드래그 차단 문제 수정
- [x] STEP H-2 — 바텀시트 드래그 제스처 추가
- [x] STEP I — 제보 폼 + API
- [x] **STEP J** — 관리자 승인 큐 (전체 필드 편집 가능) 완료
- [x] **STEP J-1** — 기타 카테고리 추가 + 정렬 기능(마감임박/신규/인기순) 구현 완료
- [x] **STEP J-2** — 사이드바-지도-상세팝업 상호 연동 완료
- [x] **STEP J-3** — 카드/핀 클릭 하이라이트 연동 통일 + 시각 개선 완료
- [x] **STEP J-4** — 상세팝업 배경 블러 제거, 지도 반응 동시 노출 완료
- [x] STEP K — status 자동 갱신 API + Vercel Cron 설정 완료 (checked:21, updated:8 확인)
- [x] STEP K-1 — 종료 팝업 시각적 구분 (지도 회색 핀, 리스트 하단 정렬+회색 처리) 완료
- [x] **STEP L-30** — 주간 팝업 후보 자동수집 (Gemini 검색, 승인 큐 전용) 구현 완료
- [ ] STEP L — 배포 & QA
- [x] **STEP M-0** — 측정 인프라 (PopupEvent 이벤트 수집, viewCount 증가, Vercel Analytics + GA4 옵션, `/admin/stats`). **배포 전 `prisma migrate deploy` 필요**, GA4는 `NEXT_PUBLIC_GA_ID` 설정 시에만 로드.
- [x] **STEP M-2** — 자동 게시 + 사후검수. 엄격 규칙(verified·종료일·주소 매칭 지오코딩 등) 통과 건만 `AutoPublication` 테이블과 함께 즉시 게시, 나머지는 승인 큐. `AUTO_PUBLISH=1` 환경변수가 있어야만 동작(기본 OFF, `?dryRun=1`로 미리보기). **배포 전 `20261215000000_add_auto_publication` SQL 실행 필요**(관리자 화면용; 공개 사이트는 영향 없음). 자동 게시 팝업 삭제 시 `rejected` tombstone 제보로 재등록 방지. **M-2.1**: 출처 본문에서 주소(도로명+번호 또는 장소명)가 확인돼야 자동 게시, LLM 카테고리 표기 보정(`F&B`→FOOD).
- [x] **STEP M-4** — 스폰서 슬롯. `GET /api/popups`에 `isSponsored`/`brand{name,isPartner}` 추가, `src/lib/sort-popups.ts`(`MAX_SPONSORED_SLOTS=3`)로 스폰서(종료 아님) 최대 3개 상단 고정·종료는 항상 맨 아래, 카드 "AD 광고" 칩/"공식 파트너" 뱃지, 노란 큰 AD 핀(zIndex 하이라이트 50 > 스폰서 10 > 일반 1), 상세·`/popup/[id]`에 "광고" 고지. 관리자 폼에 "공식 파트너 브랜드" 체크박스(`src/lib/brand.ts` 공통 헬퍼), 목록에 스폰서/파트너 뱃지. **DB 스키마 변경 없음**(배포 시 마이그레이션 불필요). 스폰서 기간(`sponsoredUntil`)은 후속 과제. ~~주의: `.stub`/`.card-border`가 유틸리티를 덮음 → `!` important 사용~~ → **STEP N-1에서 근본 해결**(아래). 이제 `!` 없이 일반 유틸리티를 쓴다.
- [~] **STEP M-4.1** — **철회(사용자 결정, STEP N-2에서 되돌림)**. 관리자 이미지 자동 가공(sharp)·카테고리 기본 이미지는 과한 범위였음. 이미지는 사용자가 저작권 없는 이미지를 고르거나 AI로 생성해 직접 업로드하는 방식으로 운영 → 이전 업로드 방식(`/api/admin/upload` 원본 저장, 관리자 폼 파일 선택+URL 입력, 이미지 없으면 기존 그라데이션 박스)으로 복귀. 자동 가공·출처 이미지 후보 보기 등 이미지 자동화는 요청 없이 제안/구현하지 말 것.
- [x] **STEP N-1** — D-day 스텁 캐스케이드 수정. 원인: `globals.css`의 `.stub`/`.stub::after`/`.card-border`가 `@layer` 밖(= Tailwind 유틸리티 뒤)에 선언돼 `absolute`/`bg-*`/`text-*`/`border-*`를 덮어씀 → 상세 패널·`/popup/[id]` 스텁이 전체 폭 검정 막대, NEW 빨강·종료 회색·하이라이트 빨강이 전부 무시됨. 해결: 세 선택자를 `@layer components`로 이동(외형 기본값 = 검정 배경 + 종이색 노치 유지). **규칙: 커스텀 CSS 클래스는 반드시 `@layer components` 안에 둘 것.** 부수 수정: (1) `PopupPin` 기본 핀은 `bg-paper`가 아니라 `.stub` 기본(검정, 와이어프레임 기준), 스폰서 핀 `!bg-brandYellow`·여러 `!text-white`의 `!` 제거(노랑 유지). (2) `/popup/[id]` 기본 스텁도 검정(상세 패널과 통일), 히어로의 `overflow-hidden` 제거(스텁이 아래로 걸쳐 나오는 설계인데 잘림 — 바깥 `main`이 이미 클리핑). **DB 스키마 변경 없음.**
- [x] **STEP N-2** — STEP M-4.1 되돌림(`git revert 63dfdde`): sharp 이미지 가공·`ImageUploadField`·`CategoryPlaceholder` 제거, 업로드는 이전 방식 복원. M-4(스폰서)·N-1(스텁 수정) 유지. DB 변경 없음.
- [x] **STEP M-5** — `/for-brands` 브랜드 광고·제휴 문의. 공개 페이지(스폰서 노출/공식 파트너/운영 대행 소개 + 문의 폼), `POST /api/brand-inquiries`(zod 검증·동의 체크·숨김칸 봇 차단·**DB 기반 제한**: 같은 이메일 24시간 3건, 전체 1시간 30건 — IP 저장 안 함), `BrandInquiry` 신규 테이블(status `new|contacted|closed`는 String). 관리자 `/admin/inquiries`(상태 변경·내부 메모·삭제), 상단 메뉴에 신규 건수 뱃지(마이그레이션 전에는 0으로 안전 처리). 사이드바·모바일 하단에 "광고·제휴 문의" 링크, sitemap 추가, `/privacy`에 수집 항목·목적·보유기간 추가(2026-12-15 개정 표기; **보유기간: 접수 1년 후 파기, 계약 체결 건은 5년 별도 보관, 자동 파기 미구현 → 관리자에서 수동 삭제**). **배포 전 `20261215100000_add_brand_inquiry` SQL을 Supabase에서 실행 필요**(미실행 시 문의 접수만 실패하고 공개 사이트는 정상). 알림 이메일은 범위 밖(관리자 신규 뱃지로 확인).
- [x] **STEP M-6** — SEO. 서버 렌더링 랜딩 `/this-week`(이번 주 오픈+진행 중), `/closing-soon`(7일 내 마감), `/area/[slug]`(성수·홍대·여의도·용산·한남이태원·강남·압구정청담·잠실; `src/lib/areas.ts`에 한 줄 추가하면 지역 확장, 중심 좌표+반경으로 소속 판정). 상세 `/popup/[id]`에 Event JSON-LD(`src/lib/json-ld.ts`, 제보 값이라 `<`를 이스케이프) + canonical. sitemap: 종료 팝업 priority 0.3/monthly, **내용 있는 랜딩만 포함**(없는 페이지는 noindex + sitemap 제외, 페이지와 sitemap이 `seo-popups.ts`의 같은 선택 함수 사용). 날짜는 KST 기준(`src/lib/kst.ts`; 팝업 날짜는 UTC 자정 저장). 메인 하단에 "이번 주 팝업·마감 임박" 링크. 랜딩에서 스폰서는 순서를 올리지 않고 "AD 광고"만 표기. **DB 스키마 변경 없음(마이그레이션 불필요)**. 랜딩·sitemap은 `force-dynamic`(캐시 헤더 최적화는 M-7). **배포 후 Search Console에 sitemap 제출 필요(사람 작업)**.
- [x] **STEP M-3** — 출처 재검증. 진행·예정 팝업의 `sourceUrl`을 주 2회 다시 확인(`/api/cron/recheck-popups`, 화·금 00:45 KST, 팝업당 5일 내 재검사 생략, 1회 40건·동시 4건·95초 제한, `?dryRun=1`·`?limit=N`). `verify.ts`를 `fetchPageText`+`judgeCandidate`로 분리해 재사용(수집기 동작 동일 검증 완료). **"원래 확인되던 것이 달라졌을 때만" 알림**(`src/lib/recheck/decide.ts`): 일정 사라짐(`date_changed`)·이름 사라짐(`source_changed`)·404/410(`source_gone`)·연속 2회 열리지 않음(`source_unreachable`)·조기 종료/일정 변경/기간 연장/오픈 연기 문구가 기준선보다 늘어남(`notice:*`). 처음부터 못 읽는 출처(SNS 등)는 알리지 않고 관리자 화면에 "자동 확인 불가 N개"로만 표시. `PopupRecheck` 신규 테이블(팝업당 1행, RLS), 관리자 `/admin/rechecks`(사유·출처 문구·날짜 힌트·"확인 완료"·`/admin/popups?edit=ID` 수정 링크), 상단 메뉴 "확인 N" 뱃지. LLM 미사용(규칙 기반). **배포 전 `20261216000000_add_popup_recheck` SQL 실행 필요**(미실행 시 크론이 명확한 에러로 중단·관리자 화면은 안내 문구, 공개 사이트는 정상). **자동 수정·종료 처리는 하지 않음 — 알림 큐까지만.**
- [x] **STEP M-8** — 브랜드 성과 리포트. 관리자 `/admin/reports`에서 팝업별 읽기 전용 공유 링크(`/report/[token]`, 추측 불가 토큰·로그인 불필요·폐기 가능) 생성. 리포트는 상세 조회·원문 클릭·공유·클릭률·일별(KST) 추이·AD 노출 여부·집계 기준 문구(건수만, 개인정보 없음). `noindex`·`no-referrer`·robots 차단, 잘못된/폐기된 토큰은 404, 열람 횟수는 봇·관리자 제외. 신규 `ReportLink` 테이블(RLS). **배포 전 `20261217000000_add_report_link` SQL 실행 필요**(미실행 시 관리자 화면은 안내 문구, 공개 사이트 정상). 한계: 목록·지도 노출수 미집계(조회=상세 열람), `sponsoredUntil` 없음, 평균 비교·CSV·만료일 없음.
- [x] **STEP M-1** — 수집 소스 재설계 1차 완료(네이버 API 기반안은 약관상 폐기). ① **구글 검색 그라운딩 수집기는 기본 OFF**: Gemini API 추가 약관이 그라운딩 결과의 저장·재배포를 제한하는 것으로 보여(검색 요약 기준, 원문 미확인) 사용자 결정으로 `COLLECTOR_ENABLED=1`일 때만 수집 크론 동작(꺼져 있으면 200 `skipped:'disabled'`). **운영에서 수집을 다시 쓰려면 이 환경변수를 설정해야 함.** ② **공식 일정 붙여넣기 도구** `/admin/import`: 관리자가 공식 페이지 본문을 붙여넣으면 AI가 **검색 없이** 정리 → 붙여넣은 글과 대조·중복 표시 → 선택 건만 승인 대기 큐에 추가(바로 게시 안 됨, "공식 일정 가져오기" 뱃지). `GEMINI_API_KEY` 필요. 스키마 변경 없음. TourAPI는 팝업 적합도 낮고 약관·키 확인 필요로 미구현. 후속: 브랜드 직접 등록 폼, TourAPI 시험, 그라운딩 약관 원문 확인.
- [x] **STEP M-7** — 안정화(캐시·rate limit·bbox) 완료. **캐시**: `GET /api/popups` 성공 응답 CDN 캐시(`s-maxage=60`, 오류 제외)·메인 요청 좌표 소수 3자리 반올림, `/this-week`·`/closing-soon`·`/area/[slug]`·`/popup/[id]` ISR 5분(동적 경로는 `generateStaticParams` 필수), `sitemap.xml` ISR 1시간. `/popup/[id]`는 DB 오류를 404로 삼키지 않음(404 캐시 방지), 빌드 중 DB 불가 시 랜딩은 빈 목록으로 대체. **즉시 반영**: 관리자 수정·삭제·승인·직접 등록, 상태 갱신 크론, 자동 게시 후 `revalidatePublicPopupPages()`(`src/lib/revalidate-public.ts`)로 ISR 캐시를 비움(지도 목록 API는 최대 1~3분 지연). `status.ts` KST 통일, `update-status` 크론 `CRON_SECRET` 미설정 시 401. **rate limit**: 메모리 Map 제거 → DB 기반(제보 1시간 30건·대기 300건, 리뷰 팝업별 20/시간·전체 100/시간). IP 미저장이라 **전체 기준** 상한(사람별 제한은 Vercel Firewall). **bbox**: `/api/popups` 반경 검색은 DB 사각형 1차 + Haversine 2차(반경 0 이하·200km 초과는 400). **DB 스키마 변경 없음(마이그레이션 불필요)**. 수집 크론 `maxDuration`은 120초 유지(실행시간 데이터 확인 후 조정).
- [x] **STEP M-9** — 유입 출처(UTM) 추적. `PopupEvent`에 `source`/`campaign`(nullable) 추가. 클라이언트(`src/lib/track.ts`의 `captureAttribution`)가 첫 로드 시 `utm_source`/`utm_campaign`을 확정해 sessionStorage(`pm_attr`)에 보관 → 지도 안 이동으로 쿼리가 사라져도 첫 유입 유지, 같은 탭에서 새 UTM 링크로 들어오면 갱신. UTM이 없으면 레퍼러 호스트를 고정 라벨(x/tiktok/instagram/facebook/threads/youtube/naver/kakao/google/referral)로만 분류(호스트·URL 저장 안 함), 직접 유입은 null. 값 정규화는 `src/lib/attribution.ts`(`[a-z0-9_-]`, 40자)이며 서버(`/api/popups/[id]/events`)가 다시 정규화(클라이언트 값 불신). 관리자 `/admin/stats`에 출처·캠페인별 표(7일/30일, 상위 20개), `/privacy` 7항에 유입 경로 집계 명시(2026-12-20 개정). **배포 전 `20261218000000_add_popup_event_attribution` SQL 실행 필요**(미실행 시: 출처 없는 이벤트로 폴백 저장되어 기존 집계는 정상, 출처별 표만 안내 문구). 한계: 이벤트(상세 조회·원문클릭·공유) 단위 출처만 집계 — 방문(페이지뷰) 수는 GA4(`NEXT_PUBLIC_GA_ID`)에서 확인. 출처 값은 누구나 위조 가능한 라벨이라 광고 정산 근거로 쓰지 말 것. UTM 규칙: `utm_source`=x|tiktok…, `utm_campaign`=weekly_MMDD 등 소문자 영문.
- [x] **STEP M-10** — 해외향 영문판 1단계(영문 SEO 랜딩 + 번역 파이프라인). **지도 앱 본체(`/`)는 아직 한국어 전용**이며, 영문판은 서버 렌더링 페이지 `/en`(=`/en/this-week` 동일 내용·canonical은 this-week), `/en/this-week`, `/en/closing-soon`, `/en/area/[slug]`, `/en/popup/[id]`, `/en/privacy`(한국어 방침의 편의 번역본 — **`/privacy`를 고치면 함께 고칠 것**). 신규 `PopupTranslation` 테이블(popupId+locale 유니크, `reviewedAt`=검수·공개 시점, `sourceHash`=번역 시점 한국어 원문 지문, RLS; `Popup` 컬럼은 건드리지 않음 → 마이그레이션 전 배포해도 한국어 사이트 무영향). **영문판에는 관리자가 검수·공개한 번역(`reviewedAt != null`)만 노출**, AI 초안(비공개)은 절대 노출 안 됨. 관리자 `/admin/translations`: 진행·예정 팝업별 영문 이름·주소·설명 편집, "AI 초안 생성"(Gemini, `src/lib/translation.ts`, 입력은 신뢰하지 않는 데이터로 취급·스키마 검증), "검수 완료·영문 공개"/"공개 취소", 번역 필요 항목 일괄 초안(최대 5건, 순차), 원문 변경 시 "원문 변경됨·재검수" 표시, 상단 메뉴 "번역 N" 뱃지(미공개 건수). API `POST /api/admin/translations`(`draft`/`save`). 공용 컴포넌트 `SeoPageShell`·`PopupLinkCard`는 `locale` prop(기본 `ko`, 한국어 출력 불변)과 `src/lib/i18n.ts`(문구·카테고리·영문 날짜 포맷)를 쓰고, 지역(`areas.ts`)에 `nameEn`/`blurbEn` 추가. SEO: 영문↔한국어 hreflang(**한국어 페이지는 영문 내용이 있을 때만** 알림), 영문 JSON-LD(`inLanguage`), sitemap에 공개된 영문 랜딩·상세만 포함, 내용 없는 영문 랜딩은 noindex. `revalidatePublicPopupPages`가 영문 경로도 비움. 영문 상세에는 구글맵·네이버지도 길찾기 링크와 "공식 페이지(한국어)" 링크(원문 클릭 이벤트·UTM 유입 추적 그대로 동작). `/en`은 리다이렉트가 아니라 직접 렌더링(리다이렉트하면 `?utm_*`가 사라짐). **배포 전 `20261220000000_add_popup_translation` SQL 실행 필요**(미실행 시 영문 페이지는 "내용 없음"으로 안전 처리, 관리자 화면은 안내 문구). **미해결/후속**: ① ~~GA4 쿠키 동의~~ → **STEP M-11에서 해결** ② 지도 앱 UI 영문화(해외 유입 확인 후) ③ 일본어 등 추가 로케일(`PopupTranslation.locale`로 확장 가능) ④ 영문 `/for-brands`·약관 ⑤ 브랜드명 영문 표기 없음(Brand 테이블 그대로 표시) ⑥ 영문 UI 날짜는 KST 기준 ⑦ 길찾기 링크(구글/네이버)는 실제 클릭 검증 못 함.
- [x] **STEP M-11** — 쿠키 동의(GA4). **영국·EU/EEA·스위스·국가 불명 방문자는 동의 전에 GA4를 로드하지 않고(쿠키도 없음), 그 외 지역은 기존처럼 즉시 로드**. 명시적 "거부"는 모든 지역에서 존중. 국가 판별은 클라이언트가 `GET /api/geo`(Vercel `x-vercel-ip-country` 헤더 → `{required: boolean}`만 반환, `no-store`)를 호출하고 결과(예/아니오)만 localStorage `pm_consent_geo`에 24시간 캐시 — **루트 레이아웃에서 헤더를 읽지 않으므로 ISR 유지**. 헤더가 없거나 `XX`/`T1`이면 동의 필요(fail-closed; **Vercel 밖(로컬)에서는 항상 배너가 뜸**). 선택은 localStorage `pm_consent`(`granted`/`denied`). 신규: `src/lib/consent.ts`(국가 목록 EU27+IS·LI·NO·GB·CH, 키 상수), `src/app/api/geo/route.ts`, `src/components/analytics/AnalyticsConsent.tsx`(기존 `GoogleAnalytics.tsx` 대체·삭제: 봇 UA 제외, 배너는 동일 비중의 동의/거부 버튼, `/en` 경로는 영어만·그 외 한·영 병기), `CookieSettingsLink.tsx`("쿠키 설정"으로 배너 재열기 — 개인정보처리방침 한·영 하단, 영문 푸터에 배치; `NEXT_PUBLIC_GA_ID` 없으면 렌더 안 함). 거부/철회 시 `ga-disable-<ID>` 설정 + `_ga*`/`_gid*`/`_gat*` 쿠키 삭제. `/privacy` 7항·`/en/privacy` 갱신(2026-12-20 개정). `NEXT_PUBLIC_GA_ID`가 없으면 배너도 GA도 없음. DB 변경 없음·`.env.local.example` 변경 없음. **검증**: Playwright로 알 수 없는 지역·KR·DE·Googlebot·수락/거부/재열기/새로고침·`/en` 영어 문구 전부 통과(GA 스크립트는 가로채기 스텁). **한계/가정**: ① Vercel Web Analytics는 쿠키 없는 방식이라 대상에서 제외했는데 이는 기억에 의존한 가정(공식 문서로 미확인) ② 자체 sessionStorage 키(`pm_attr` 유입 라벨, `pm_view_*` 조회 중복 방지)는 동의와 무관하게 사용 — 통계용 최소 저장이나 엄격한 해석에서는 회색지대 ③ 영문 방침은 편의 번역이며 법률 검토를 거치지 않음 ④ 실제 Vercel 배포에서 `x-vercel-ip-country` 헤더가 오는지는 배포 후 `/api/geo` 확인 필요(해외 VPN/프록시 접속으로 검증 권장).
- [ ] STEP M 잔여 — 자동화·트래픽·수익화 로드맵 잔여 (plan.md "STEP M" 참고)

전체 API 명세, DB 스키마 상세, 폴더 구조는 `plan.md` 참고.

## 작업 규칙

1. 한 번에 하나의 STEP만 진행. 범위를 벗어나는 파일 수정 금지.
2. STEP 완료 시 git commit + push까지 포함 (별도 요청 아님, 매 STEP 프롬프트에 기본 포함된 작업). 커밋 메시지는 `STEP X: 설명` 형식 고정.
3. **푸시 전 보안 체크리스트 (매번 필수, 생략 금지)**:
   - `.gitignore`에 `.env`, `.env.local`, `.env*.local` 포함 여부 확인 — 없으면 추가부터 하고 진행
   - `git status`/`git diff --cached`로 스테이징된 파일에 `.env*`, API 키, 비밀번호, `DATABASE_URL` 같은 실제 시크릿 값이 하드코딩되어 있지 않은지 확인 (전부 `process.env.*`로 참조되는지)
   - 위 체크에서 시크릿이 발견되면 절대 커밋하지 말고 사용자에게 먼저 보고
   - push는 `main` 브랜치로 직접 (Vercel 자동배포 트리거되는 게 정상 동작이므로 별도 PR 프로세스 불필요)
4. 막히거나 아키텍처 결정이 필요하면 코드 작성을 멈추고 사용자에게 보고 (Claude와 재상의 필요).
5. 디자인은 `wireframe_main.html`을 그대로 컴포넌트로 쪼개는 것이 원칙 — 임의 변경 금지. 
   컴포넌트 작성 시 `tailwind.config.ts`에 정의된 커스텀 토큰(`ink`/`paper`/`brandRed`/
   `brandYellow`/`brandBlue`, `font-display`/`font-mono`/`font-sans`)을 반드시 사용할 것. 
   Tailwind 기본 클래스(`text-black`, `border-gray-*`, 시스템 기본 폰트 등)로 대체 금지 
   — 이걸로 실제 색상/폰트가 wireframe과 달라지는 사고가 STEP F에서 발생했음.
