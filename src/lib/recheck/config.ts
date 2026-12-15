// STEP M-3 재검증 설정
export const MAX_PER_RUN = 40;                 // 1회 실행당 최대 검사 수 (남은 건은 다음 실행이 이어받음)
export const CONCURRENCY = 4;                  // 동시에 가져오는 출처 페이지 수
export const MIN_RECHECK_INTERVAL_DAYS = 5;    // 이 기간 안에 검사한 팝업은 건너뜀 → 주 2회 실행해도 팝업당 주 1회 수준
export const RUN_DEADLINE_MS = 95_000;         // 이 시간이 지나면 새 검사를 시작하지 않음 (함수 maxDuration 120초 안쪽)
export const MAX_DETAIL_CHARS = 500;
