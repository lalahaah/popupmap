// 브랜드 성과 리포트 (STEP M-8)
//
// 팝업 1건의 조회/원문클릭/공유 집계를 만든다. 개인정보는 일절 다루지 않고 "건수"만 센다.
// 집계 기준(리포트에도 그대로 표기):
//  - 조회  = 팝업 상세를 연 횟수(지도·리스트에서 상세 패널 열기 또는 /popup/[id] 방문). 같은 브라우저 세션의 중복은 1회로 센다.
//  - 원문클릭 = 상세에서 "출처/원문 보기" 링크를 누른 횟수
//  - 공유  = 공유 버튼을 누른 횟수
//  - 노출수(STEP M-9) = 목록 카드가 50% 이상 1초 이상 보인 횟수 + 지도 핀이 화면 안에 1초 이상 표시된 횟수.
//    같은 브라우저 세션의 중복은 1회, 광고 중 노출수는 "광고 노출 중이던 때 집계된 노출"만 따로 센다.
//  - 봇·미리보기 트래픽과 로그인한 관리자는 수집 단계에서 제외 (조회/클릭/공유는 봇만 제외).

import { randomBytes } from 'crypto';
import { prisma } from '@/lib/prisma';
import { addDays, diffDays, todayKst, toIsoDate } from '@/lib/kst';
import { SponsorState, isSponsorActive, sponsorState } from '@/lib/sponsor';

export const REPORT_TOKEN_RE = /^[A-Za-z0-9_-]{32}$/;
/** 일별 표에 보여줄 최대 일수 (오래된 날은 합계에만 포함) */
export const MAX_DAILY_ROWS = 90;

/** 추측 불가능한 링크 토큰 (24바이트 = 192비트, base64url 32자) */
export function generateReportToken(): string {
  return randomBytes(24).toString('base64url');
}

export interface DailyRow {
  date: string; // YYYY-MM-DD (KST)
  /** 목록+지도 노출수 (집계 전이거나 테이블이 없으면 0) */
  impression: number;
  /** 그중 광고 노출 중이던 때 집계된 노출수 */
  adImpression: number;
  view: number;
  outbound: number;
  share: number;
}

export interface ImpressionTotals {
  list: number;
  map: number;
  total: number;
  /** 광고 노출 중이던 때 집계된 노출수 (list+map) */
  ad: number;
}

export interface PopupReport {
  popup: {
    id: string;
    name: string;
    brandName: string | null;
    address: string;
    startDate: string;
    endDate: string | null;
    status: string;
    isSponsored: boolean;
  };
  /** 스폰서(광고) 기간 정보: state는 off|unlimited|active|expired, until은 종료일(YYYY-MM-DD, 없으면 무기한) */
  sponsor: { state: SponsorState; until: string | null };
  totals: { view: number; outbound: number; share: number };
  /** 목록·지도 노출수. 노출 테이블이 아직 준비되지 않았으면 null */
  impressions: ImpressionTotals | null;
  /** 노출 집계가 시작된 날 (없으면 null) */
  firstImpressionDate: string | null;
  /** 노출 → 상세 조회 전환율(%) = 조회 / 노출. 노출이 0이거나 집계 전이면 null */
  viewRate: number | null;
  /** 원문클릭률(%) = 원문클릭 / 조회. 조회가 0이면 null */
  ctr: number | null;
  /** 첫 이벤트·노출이 기록된 날 (집계 시작일). 없으면 null */
  firstEventDate: string | null;
  daily: DailyRow[];
  /** daily가 MAX_DAILY_ROWS로 잘렸는지 */
  truncated: boolean;
  generatedAt: string;
}

type RawRow = { d: string; type: string; n: number };
type RawImpressionRow = { d: string; surface: string; sponsored: boolean; n: number };

function emptyRow(date: string): DailyRow {
  return { date, impression: 0, adImpression: 0, view: 0, outbound: 0, share: 0 };
}

/** 팝업 1건의 리포트 데이터. 팝업이 없으면 null */
export async function loadPopupReport(popupId: string): Promise<PopupReport | null> {
  const popup = await prisma.popup.findUnique({
    where: { id: popupId },
    select: {
      id: true,
      name: true,
      address: true,
      startDate: true,
      endDate: true,
      status: true,
      isSponsored: true,
      sponsoredUntil: true,
      brand: { select: { name: true } },
    },
  });
  if (!popup) return null;

  // 일별 집계는 KST 기준으로 DB에서 묶는다 (createdAt은 UTC로 저장됨)
  const rows = await prisma.$queryRaw<RawRow[]>`
    SELECT to_char(("createdAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Seoul', 'YYYY-MM-DD') AS d,
           "type" AS type,
           COUNT(*)::int AS n
    FROM "PopupEvent"
    WHERE "popupId" = ${popupId}
    GROUP BY 1, 2
  `;

  const byDay = new Map<string, DailyRow>();
  const totals = { view: 0, outbound: 0, share: 0 };
  for (const r of rows) {
    if (r.type !== 'view' && r.type !== 'outbound' && r.type !== 'share') continue;
    const row = byDay.get(r.d) ?? emptyRow(r.d);
    row[r.type] += r.n;
    totals[r.type] += r.n;
    byDay.set(r.d, row);
  }

  // 노출수 (STEP M-9): 노출 테이블이 아직 없으면(마이그레이션 전) 노출 항목만 "준비 중"으로 두고 나머지 리포트는 정상 표시한다.
  let impressions: ImpressionTotals | null = null;
  let firstImpressionDate: string | null = null;
  try {
    const impRows = await prisma.$queryRaw<RawImpressionRow[]>`
      SELECT to_char("day", 'YYYY-MM-DD') AS d,
             "surface" AS surface,
             "sponsored" AS sponsored,
             SUM("count")::int AS n
      FROM "PopupImpressionDaily"
      WHERE "popupId" = ${popupId}
      GROUP BY 1, 2, 3
    `;
    impressions = { list: 0, map: 0, total: 0, ad: 0 };
    for (const r of impRows) {
      if (r.surface !== 'list' && r.surface !== 'map') continue;
      const row = byDay.get(r.d) ?? emptyRow(r.d);
      row.impression += r.n;
      if (r.sponsored) row.adImpression += r.n;
      byDay.set(r.d, row);
      impressions[r.surface] += r.n;
      impressions.total += r.n;
      if (r.sponsored) impressions.ad += r.n;
      if (!firstImpressionDate || r.d < firstImpressionDate) firstImpressionDate = r.d;
    }
  } catch (e) {
    console.error('[report] 노출수 조회 실패 (PopupImpressionDaily 마이그레이션 필요?):', e);
  }

  const days = Array.from(byDay.keys()).sort();
  const firstEventDate = days.length ? days[0] : null;

  // 일별 표: 첫 이벤트일 ~ (오늘 또는 마감일 중 이른 날, 단 마지막 이벤트일 이상). 빈 날은 0으로 채운다.
  let daily: DailyRow[] = [];
  let truncated = false;
  if (firstEventDate) {
    const today = todayKst();
    const first = new Date(`${firstEventDate}T00:00:00Z`);
    const lastEvent = new Date(`${days[days.length - 1]}T00:00:00Z`);
    let end = popup.endDate && popup.endDate < today ? popup.endDate : today;
    if (end < lastEvent) end = lastEvent;
    const span = diffDays(first, end) + 1;
    const all: DailyRow[] = [];
    for (let i = 0; i < span; i++) {
      const key = toIsoDate(addDays(first, i));
      all.push(byDay.get(key) ?? emptyRow(key));
    }
    truncated = all.length > MAX_DAILY_ROWS;
    daily = truncated ? all.slice(all.length - MAX_DAILY_ROWS) : all;
  }

  return {
    popup: {
      id: popup.id,
      name: popup.name,
      brandName: popup.brand?.name ?? null,
      address: popup.address,
      startDate: toIsoDate(popup.startDate),
      endDate: popup.endDate ? toIsoDate(popup.endDate) : null,
      status: popup.status,
      // 지금 실제로 광고 중인지 (스폰서 기간이 끝났으면 false)
      isSponsored: isSponsorActive(popup),
    },
    sponsor: {
      state: sponsorState(popup),
      until: popup.sponsoredUntil ? toIsoDate(popup.sponsoredUntil) : null,
    },
    totals,
    impressions,
    firstImpressionDate,
    viewRate: impressions && impressions.total > 0 ? Math.round((totals.view / impressions.total) * 1000) / 10 : null,
    ctr: totals.view > 0 ? Math.round((totals.outbound / totals.view) * 1000) / 10 : null,
    firstEventDate,
    daily,
    truncated,
    generatedAt: new Date().toISOString(),
  };
}

/** 봇·미리보기 접속은 "브랜드가 열어봤다"로 세지 않는다 (이벤트 수집 API와 같은 기준) */
export const BOT_UA_RE = /bot|crawl|spider|slurp|headless|lighthouse|preview|facebookexternalhit/i;

export interface PopupSummary {
  /** 노출수. 노출 테이블이 아직 없으면 null */
  impressions: number | null;
  view: number;
  outbound: number;
}

/** 여러 팝업의 합계만 빠르게 (관리자 리포트 링크 목록용). 일별 상세는 만들지 않는다. */
export async function loadPopupSummaries(popupIds: string[]): Promise<Map<string, PopupSummary>> {
  const result = new Map<string, PopupSummary>();
  const ids = Array.from(new Set(popupIds));
  if (ids.length === 0) return result;
  for (const id of ids) result.set(id, { impressions: null, view: 0, outbound: 0 });

  const events = await prisma.popupEvent.groupBy({
    by: ['popupId', 'type'],
    where: { popupId: { in: ids }, type: { in: ['view', 'outbound'] } },
    _count: { _all: true },
  });
  for (const e of events) {
    const row = result.get(e.popupId);
    if (!row) continue;
    if (e.type === 'view') row.view = e._count._all;
    else if (e.type === 'outbound') row.outbound = e._count._all;
  }

  try {
    const imps = await prisma.popupImpressionDaily.groupBy({
      by: ['popupId'],
      where: { popupId: { in: ids } },
      _sum: { count: true },
    });
    for (const id of ids) result.get(id)!.impressions = 0;
    for (const i of imps) {
      const row = result.get(i.popupId);
      if (row) row.impressions = i._sum.count ?? 0;
    }
  } catch (e) {
    console.error('[report] 노출수 합계 조회 실패 (PopupImpressionDaily 마이그레이션 필요?):', e);
  }
  return result;
}
