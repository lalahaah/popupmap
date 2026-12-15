import { cache } from 'react';
import { prisma } from '@/lib/prisma';
import { distanceKm } from '@/lib/geo';
import { Area } from '@/lib/areas';
import { addDays, todayKst } from '@/lib/kst';
import { isSponsorActive } from '@/lib/sponsor';

// SEO 랜딩 페이지(/area, /this-week, /closing-soon)용 조회 (STEP M-6)

export interface SeoPopup {
  id: string;
  name: string;
  category: string;
  address: string;
  lat: number;
  lng: number;
  startDate: Date;
  endDate: Date | null;
  images: string[];
  isSponsored: boolean;
  brandName: string | null;
}

/**
 * 종료되지 않은(진행 중·오픈 예정) 팝업 전체. KST 오늘 기준으로 종료일이 지난 건 제외한다.
 * 크론이 status를 갱신하기 전이라도 날짜로 한 번 더 걸러 종료 팝업이 랜딩에 남지 않게 한다.
 * 데이터가 적은 동안은 메모리에서 지역·기간 필터를 한다 (GET /api/popups와 같은 방식).
 */
async function queryLivePopups(): Promise<SeoPopup[]> {
  const today = todayKst();
  const rows = await findLiveRows(today);
  return rows.map(r => ({
    id: r.id,
    name: r.name,
    category: r.category,
    address: r.address,
    lat: r.lat,
    lng: r.lng,
    startDate: r.startDate,
    endDate: r.endDate,
    images: r.images,
    isSponsored: isSponsorActive(r, today), // 스폰서 기간이 끝났으면 AD 표기도 해제 (STEP M-9)
    brandName: r.brand?.name ?? null,
  }));
}

/**
 * 랜딩 페이지는 ISR이라 빌드 때도 한 번 미리 렌더링된다. 빌드 환경에서 DB에 닿지 못하면(예: DB 환경변수가 없는 미리보기 빌드)
 * 빌드 전체가 실패하지 않도록 "빈 목록"으로 대체한다. 이 결과는 revalidate(5분) 뒤 첫 요청에서 실제 데이터로 다시 만들어진다.
 * 런타임(요청·재생성) 오류는 그대로 던져서, 재생성이 실패하면 이전에 캐시된 정상 페이지가 유지되게 한다.
 */
async function findLiveRows(today: Date) {
  try {
    return await queryRows(today);
  } catch (error) {
    if (process.env.NEXT_PHASE === 'phase-production-build') {
      console.warn('[seo-popups] 빌드 중 DB 조회 실패 — 빈 목록으로 대체합니다:', (error as Error)?.message);
      return [];
    }
    throw error;
  }
}

function queryRows(today: Date) {
  return prisma.popup.findMany({
    where: {
      status: { not: 'ended' },
      OR: [{ endDate: null }, { endDate: { gte: today } }],
    },
    select: {
      id: true,
      name: true,
      category: true,
      address: true,
      lat: true,
      lng: true,
      startDate: true,
      endDate: true,
      images: true,
      isSponsored: true,
      sponsoredUntil: true,
      brand: { select: { name: true } },
    },
  });
}

/** 같은 요청 안에서 generateMetadata와 페이지가 조회 결과를 공유한다 */
export const fetchLivePopups = cache(queryLivePopups);

export function filterByArea(popups: SeoPopup[], area: Area): SeoPopup[] {
  return popups.filter(p => distanceKm(area.lat, area.lng, p.lat, p.lng) <= area.radiusKm);
}

/** 종료일 오름차순 (종료일 없음은 뒤로) */
export function byEndDate(a: SeoPopup, b: SeoPopup): number {
  if (!a.endDate && !b.endDate) return 0;
  if (!a.endDate) return 1;
  if (!b.endDate) return -1;
  return a.endDate.getTime() - b.endDate.getTime();
}

export function byStartDate(a: SeoPopup, b: SeoPopup): number {
  return a.startDate.getTime() - b.startDate.getTime();
}

// ── 랜딩 페이지별 선택 조건 ─────────────────────────────────────────────
// 페이지와 sitemap이 같은 함수를 쓴다 → "내용 없는 페이지는 noindex + sitemap 제외"가 항상 일치한다.

/** 이번 주: 7일 안에 오픈하는 팝업 + 이미 진행 중인 팝업 */
export function selectThisWeek(live: SeoPopup[], today: Date = todayKst()) {
  const weekEnd = addDays(today, 6);
  return {
    opening: live.filter(p => p.startDate >= today && p.startDate <= weekEnd).sort(byStartDate),
    ongoing: live.filter(p => p.startDate < today).sort(byEndDate),
  };
}

/** 마감 임박: 이미 시작했고 7일 안에 끝나는 팝업 (종료일 없는 상시 팝업 제외) */
export function selectClosingSoon(live: SeoPopup[], today: Date = todayKst()) {
  const limit = addDays(today, 7);
  return live
    .filter(p => p.endDate && p.endDate >= today && p.endDate <= limit && p.startDate <= today)
    .sort(byEndDate);
}

/** 지역: 반경 안의 진행 중 / 오픈 예정 팝업 */
export function selectArea(live: SeoPopup[], area: Area, today: Date = todayKst()) {
  const inArea = filterByArea(live, area);
  return {
    ongoing: inArea.filter(p => p.startDate <= today).sort(byEndDate),
    upcoming: inArea.filter(p => p.startDate > today).sort(byStartDate),
  };
}
