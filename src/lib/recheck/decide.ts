// 재검증 결과 → 알림 사유 판정 (STEP M-3). DB·네트워크 없이 테스트할 수 있도록 순수 함수로 둔다.
//
// 핵심 원칙: "원래 확인되던 것이 달라졌을 때"만 알린다.
//  - 처음부터 읽을 수 없던 출처(예: 인스타그램)나 처음부터 일정이 안 보이던 출처는 기준선으로만 저장하고 알리지 않는다.
//  - 안내 문구(조기 종료·일정 변경 등)는 "있다/없다"가 아니라 "나온 횟수"로 비교한다.
//    기준선에 이미 같은 표현이 있어도(예: 상시 문구) 횟수가 늘면 새 안내가 추가된 것으로 본다.
//  - 관리자가 "확인 완료"한 사유는 같은 사유로 다시 알리지 않는다.

import type { VerificationLevel } from '@/lib/collector/verify';
import type { NoticeSignal } from './signals';

export type Reason =
  | 'date_changed'        // 이전엔 일정이 본문에 있었는데 지금은 없음 → 연장·변경 의심
  | 'source_changed'      // 이전엔 이름이 있었는데 지금은 없음 → 종료·삭제·페이지 교체 의심
  | 'source_gone'         // 출처 페이지 404/410
  | 'source_unreachable'  // 출처 페이지가 연속으로 열리지 않음
  | `notice:${string}`;   // 기준선에 없던 안내 문구(조기 종료·일정 변경 등) 발견

export const REASON_LABELS: Record<string, string> = {
  date_changed: '출처에서 기록된 일정이 사라짐 (연장·일정 변경 의심)',
  source_changed: '출처에서 팝업 이름이 사라짐 (종료·삭제·페이지 교체 의심)',
  source_gone: '출처 페이지가 삭제됨 (404/410)',
  source_unreachable: '출처 페이지가 연속으로 열리지 않음',
};

export function reasonLabel(reason: string): string {
  if (reason.startsWith('notice:')) return `출처에 "${reason.slice(7)}" 안내 문구가 새로 나타남`;
  return REASON_LABELS[reason] ?? reason;
}

/** 이전 검사 상태 (처음이면 null) */
export interface PrevState {
  everVerified: boolean;
  everMatched: boolean;
  failCount: number;
  reasons: string[];
  ackedReasons: string[];
  baselineNotices: Record<string, number>;
}

export interface CurrentCheck {
  level: VerificationLevel;
  httpStatus?: number;
  notices: NoticeSignal[];
}

export interface Decision {
  everVerified: boolean;
  everMatched: boolean;
  failCount: number;
  reasons: string[];
  ackedReasons: string[];
  needsReview: boolean;
  baselineNotices: Record<string, number>;
}

/** 이 연속 실패 횟수 이상이면 "열리지 않음"으로 알린다 (일시적 오류·봇 차단 오탐 방지) */
export const UNREACHABLE_FAIL_THRESHOLD = 2;

export function decideRecheck(prev: PrevState | null, cur: CurrentCheck): Decision {
  const isFirst = prev === null;
  const everVerifiedBefore = prev?.everVerified ?? false;
  const everMatchedBefore = prev?.everMatched ?? false;
  const readable = cur.level !== 'unreadable';
  const nameMatched = cur.level === 'verified' || cur.level === 'name_only';

  const failCount = readable ? 0 : (prev?.failCount ?? 0) + 1;
  const reasons: string[] = [];

  // 처음 검사한 안내 문구는 "원래 있던 것"으로 보고 기준선(문구별 횟수)에 저장한다 (알리지 않음)
  const baselineNotices: Record<string, number> = isFirst
    ? Object.fromEntries(cur.notices.map(n => [n.key, n.count]))
    : prev!.baselineNotices;

  if (cur.level === 'name_only' && everVerifiedBefore) reasons.push('date_changed');
  if (cur.level === 'mismatch' && everMatchedBefore) reasons.push('source_changed');

  if (cur.level === 'unreadable' && everMatchedBefore) {
    const gone = cur.httpStatus === 404 || cur.httpStatus === 410;
    if (gone) reasons.push('source_gone');
    else if (failCount >= UNREACHABLE_FAIL_THRESHOLD) reasons.push('source_unreachable');
  }

  if (nameMatched) {
    for (const n of cur.notices) {
      if (n.count > (baselineNotices[n.key] ?? 0)) reasons.push(`notice:${n.key}`);
    }
  } else if (!readable && prev) {
    // 일시적으로 못 읽는 동안에는 이미 감지된 안내 문구 사유를 유지한다 (다시 열리면 재평가)
    for (const r of prev.reasons) if (r.startsWith('notice:')) reasons.push(r);
  }

  // 읽을 수 있을 때만 "더는 해당 없는" 확인 처리를 정리한다 (일시 오류로 확인 이력이 사라지지 않게)
  const prevAcked = prev?.ackedReasons ?? [];
  const ackedReasons = readable ? prevAcked.filter(r => reasons.includes(r)) : prevAcked;

  return {
    everVerified: everVerifiedBefore || cur.level === 'verified',
    everMatched: everMatchedBefore || nameMatched,
    failCount,
    reasons,
    ackedReasons,
    needsReview: reasons.some(r => !ackedReasons.includes(r)),
    baselineNotices,
  };
}
