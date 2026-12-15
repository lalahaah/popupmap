// 브랜드 성과 리포트 (STEP M-8)
//
// 팝업 1건의 조회/원문클릭/공유 집계를 만든다. 개인정보는 일절 다루지 않고 "건수"만 센다.
// 집계 기준(리포트에도 그대로 표기):
//  - 조회  = 팝업 상세를 연 횟수(지도·리스트에서 상세 패널 열기 또는 /popup/[id] 방문). 같은 브라우저 세션의 중복은 1회로 센다.
//  - 원문클릭 = 상세에서 "출처/원문 보기" 링크를 누른 횟수
//  - 공유  = 공유 버튼을 누른 횟수
//  - 봇·미리보기 트래픽은 수집 단계에서 제외. 리스트·지도에 "노출"된 횟수(노출수)는 아직 집계하지 않는다.

import { randomBytes } from 'crypto';
import { prisma } from '@/lib/prisma';
import { addDays, diffDays, todayKst, toIsoDate } from '@/lib/kst';

export const REPORT_TOKEN_RE = /^[A-Za-z0-9_-]{32}$/;
/** 일별 표에 보여줄 최대 일수 (오래된 날은 합계에만 포함) */
export const MAX_DAILY_ROWS = 90;

/** 추측 불가능한 링크 토큰 (24바이트 = 192비트, base64url 32자) */
export function generateReportToken(): string {
  return randomBytes(24).toString('base64url');
}

export interface DailyRow {
  date: string; // YYYY-MM-DD (KST)
  view: number;
  outbound: number;
  share: number;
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
  totals: { view: number; outbound: number; share: number };
  /** 원문클릭률(%) = 원문클릭 / 조회. 조회가 0이면 null */
  ctr: number | null;
  /** 첫 이벤트가 기록된 날 (집계 시작일). 없으면 null */
  firstEventDate: string | null;
  daily: DailyRow[];
  /** daily가 MAX_DAILY_ROWS로 잘렸는지 */
  truncated: boolean;
  generatedAt: string;
}

type RawRow = { d: string; type: string; n: number };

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
    const row = byDay.get(r.d) ?? { date: r.d, view: 0, outbound: 0, share: 0 };
    row[r.type] += r.n;
    totals[r.type] += r.n;
    byDay.set(r.d, row);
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
      all.push(byDay.get(key) ?? { date: key, view: 0, outbound: 0, share: 0 });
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
      isSponsored: popup.isSponsored,
    },
    totals,
    ctr: totals.view > 0 ? Math.round((totals.outbound / totals.view) * 1000) / 10 : null,
    firstEventDate,
    daily,
    truncated,
    generatedAt: new Date().toISOString(),
  };
}

/** 봇·미리보기 접속은 "브랜드가 열어봤다"로 세지 않는다 (이벤트 수집 API와 같은 기준) */
export const BOT_UA_RE = /bot|crawl|spider|slurp|headless|lighthouse|preview|facebookexternalhit/i;
