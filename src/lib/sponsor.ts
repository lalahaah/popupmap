// 스폰서(광고) 기간 판정 (STEP M-9)
//
// 규칙은 이 파일 한 곳에만 둔다. 서버의 모든 읽기 경로(지도 API·SEO 랜딩·상세·리포트·노출 집계)가
// isSponsorActive()로 "지금 실제로 광고 중인지"를 구한 값만 isSponsored로 내보낸다.
// → 정렬(sort-popups)·지도 핀·카드·"광고" 고지는 값이 정확해져 코드 변경 없이 만료 시 자동 해제된다. (크론·DB 갱신 불필요)
//
//  - isSponsored=false                  → 광고 아님
//  - isSponsored=true, sponsoredUntil 없음 → 무기한 광고 (M-4 때부터 있던 스폰서는 그대로 유지)
//  - isSponsored=true, sponsoredUntil 있음 → 그 날짜(한국시간) 당일까지 광고, 다음 날 0시에 해제
//
// sponsoredUntil은 팝업 날짜와 같이 "YYYY-MM-DD"를 UTC 자정으로 저장하고, "오늘"은 KST 달력 날짜(src/lib/kst.ts)로 비교한다.
// DB의 isSponsored는 만료돼도 true로 남긴다(누가 광고였는지 이력·리포트용). 만료 여부는 읽을 때 계산한다.

import { todayKst } from '@/lib/kst';

export interface SponsorFields {
  isSponsored: boolean;
  sponsoredUntil?: Date | string | null;
}

export type SponsorState = 'off' | 'unlimited' | 'active' | 'expired';

function toTime(value: Date | string): number {
  return (value instanceof Date ? value : new Date(value)).getTime();
}

/** 광고 상태 4종: 끔 / 무기한 / 기간 내 / 만료 (관리자 화면 표기용) */
export function sponsorState(p: SponsorFields, today: Date = todayKst()): SponsorState {
  if (!p.isSponsored) return 'off';
  if (!p.sponsoredUntil) return 'unlimited';
  const until = toTime(p.sponsoredUntil);
  if (Number.isNaN(until)) return 'unlimited'; // 깨진 값 때문에 광고가 갑자기 사라지지 않게(= 기존 동작 유지)
  return until >= today.getTime() ? 'active' : 'expired';
}

/** 지금 이 팝업이 광고 노출 중인가 */
export function isSponsorActive(p: SponsorFields, today: Date = todayKst()): boolean {
  const state = sponsorState(p, today);
  return state === 'unlimited' || state === 'active';
}

/** "YYYY-MM-DD" 형식의 실제 존재하는 날짜인지 (입력 검증용) */
export function isDateOnly(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

/** 관리자 입력(빈 값 = 무기한) → DB 값. 광고를 껐으면 종료일도 비운다(다시 켤 때 옛 날짜가 남지 않게). */
export function normalizeSponsoredUntil(isSponsored: boolean, input: string | null | undefined): Date | null {
  if (!isSponsored || !input) return null;
  return new Date(`${input}T00:00:00Z`);
}
