export const GEMINI_MODEL = "gemini-3.5-flash-lite";
export const WINDOW_DAYS = 30;          // 오늘부터 며칠 안에 시작하는 팝업까지
export const MAX_CANDIDATES = 15;       // 1회 실행당 최대 후보 수
export const MAX_PENDING_AUTO = 30;     // 대기 중인 자동수집 건이 이 이상이면 이번 실행 건너뜀
export const REGION_FOCUS = "서울(성수·한남·여의도·홍대·강남)과 수도권";
export const FETCH_TIMEOUT_MS = 8000;
export const MAX_HTML_BYTES = 1_500_000;

// ── STEP M-1: 구글 검색 그라운딩 수집기 스위치 ──
// Gemini API 추가 약관은 "Grounding with Google Search" 결과의 저장·재배포를 제한한다(질문한 본인에게만 표시 등).
// 그라운딩 결과를 DB에 저장해 전체 방문자에게 보여주는 이 수집기는 약관 원문 확인 전까지 기본 OFF.
// COLLECTOR_ENABLED=1 일 때만 수집 크론이 실제로 동작한다. (공식 일정 붙여넣기 도구는 이 스위치와 무관 — 검색 없이 붙여넣은 글만 처리)
export function isCollectorEnabled(): boolean {
  return process.env.COLLECTOR_ENABLED === '1';
}

// ── STEP M-2: 자동 게시 ──
export const MAX_AUTO_PUBLISH = 8;          // 1회 실행당 자동 게시 상한
export const MAX_AUTO_DURATION_DAYS = 120;  // 이보다 긴 운영기간은 파싱 오류 의심 → 사람이 확인
// 기본 OFF. 환경변수 AUTO_PUBLISH=1 일 때만 실제로 Popup을 자동 게시한다.
export function isAutoPublishEnabled(): boolean {
  return process.env.AUTO_PUBLISH === '1';
}
