export const GEMINI_MODEL = "gemini-3.5-flash-lite";
export const WINDOW_DAYS = 30;          // 오늘부터 며칠 안에 시작하는 팝업까지
export const MAX_CANDIDATES = 15;       // 1회 실행당 최대 후보 수
export const MAX_PENDING_AUTO = 30;     // 대기 중인 자동수집 건이 이 이상이면 이번 실행 건너뜀
export const REGION_FOCUS = "서울(성수·한남·여의도·홍대·강남)과 수도권";
export const FETCH_TIMEOUT_MS = 8000;
export const MAX_HTML_BYTES = 1_500_000;

// ── STEP M-2: 자동 게시 ──
export const MAX_AUTO_PUBLISH = 8;          // 1회 실행당 자동 게시 상한
export const MAX_AUTO_DURATION_DAYS = 120;  // 이보다 긴 운영기간은 파싱 오류 의심 → 사람이 확인
// 기본 OFF. 환경변수 AUTO_PUBLISH=1 일 때만 실제로 Popup을 자동 게시한다.
export function isAutoPublishEnabled(): boolean {
  return process.env.AUTO_PUBLISH === '1';
}
