import { Popup } from '@/types/popup';
import { MAX_SPONSORED_SLOTS } from '@/lib/constants';

function compareBy(sortBy: string) {
  return (a: Popup, b: Popup): number => {
    if (sortBy === 'deadline') {
      if (!a.endDate) return 1;
      if (!b.endDate) return -1;
      return new Date(a.endDate).getTime() - new Date(b.endDate).getTime();
    }
    if (sortBy === 'new') {
      if (!a.startDate) return 1;
      if (!b.startDate) return -1;
      return new Date(b.startDate).getTime() - new Date(a.startDate).getTime();
    }
    if (sortBy === 'popular') {
      return (b.viewCount || 0) - (a.viewCount || 0);
    }
    return 0;
  };
}

/**
 * 목록 정렬 (STEP M-4)
 *  1) 스폰서(종료 안 된 것) 최대 MAX_SPONSORED_SLOTS개 — 상단 고정
 *  2) 나머지(슬롯 밖 스폰서 포함) — 일반 정렬
 *  3) 종료된 팝업 — 항상 맨 아래 (스폰서여도 상단 고정 없음)
 * 각 그룹 안에서는 현재 정렬 기준(sortBy)을 그대로 적용한다.
 * 입력은 이미 카테고리/검색 필터가 끝난 목록이어야 한다 (API가 필터링).
 */
export function sortPopups(popups: Popup[], sortBy: string): Popup[] {
  const cmp = compareBy(sortBy);
  const live = popups.filter(p => p.status !== 'ended').sort(cmp);
  const ended = popups.filter(p => p.status === 'ended').sort(cmp);

  const pinned = live.filter(p => p.isSponsored).slice(0, MAX_SPONSORED_SLOTS);
  const pinnedIds = new Set(pinned.map(p => p.id));
  const rest = live.filter(p => !pinnedIds.has(p.id));

  return [...pinned, ...rest, ...ended];
}
