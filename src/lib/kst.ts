// 한국 시간(KST) 기준 날짜 도우미 (STEP M-6)
//
// 팝업의 startDate/endDate는 "YYYY-MM-DD"를 `new Date()`로 저장하므로 UTC 자정이다.
// Vercel 서버는 UTC로 동작하므로, "오늘"은 KST 달력 날짜를 UTC 자정 Date로 만들어
// 저장된 날짜와 같은 기준으로 비교한다. (기존 status.ts의 KST 통일은 STEP M-7 범위)

const DAY_MS = 24 * 60 * 60 * 1000;

/** KST 기준 오늘 날짜 (UTC 자정 Date로 표현) */
export function todayKst(now: Date = new Date()): Date {
  const ymd = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' }).format(now); // YYYY-MM-DD
  return new Date(`${ymd}T00:00:00Z`);
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * DAY_MS);
}

/** b - a 를 일 단위로 (UTC 자정끼리 비교) */
export function diffDays(a: Date, b: Date): number {
  return Math.round((b.getTime() - a.getTime()) / DAY_MS);
}

/** "MM.DD" (저장된 UTC 자정 날짜 기준) */
export function formatMonthDay(date: Date): string {
  return `${String(date.getUTCMonth() + 1).padStart(2, '0')}.${String(date.getUTCDate()).padStart(2, '0')}`;
}

/** "YYYY-MM-DD" (JSON-LD 등 기계 판독용) */
export function toIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}
