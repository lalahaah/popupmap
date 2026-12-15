// 목록·지도 노출수 집계 (STEP M-9)
//
// "건수"만 센다. IP·UA·식별자는 저장하지 않는다 (UA는 봇 판정에만 쓰고 버린다).
// 이벤트 1건 = 행 1개로 쌓지 않고 (팝업, KST 날짜, 노출면, 광고여부)별 한 행에 합산한다.
//
// 집계 기준 (리포트에도 그대로 표기):
//  - 목록(list): 팝업 카드가 화면에 50% 이상 1초 이상 보인 경우
//  - 지도(map) : 팝업 핀이 지도 화면 안에 1초 이상 표시된 경우 (지도를 움직이는 동안은 세지 않음)
//  - 같은 방문(브라우저 탭 세션)에서 같은 팝업·같은 노출면은 1회만 센다
//  - 봇·미리보기, 로그인한 관리자, 숨김 탭은 제외한다
//  - 광고 여부(sponsored)는 집계 순간 DB 기준으로 서버가 정한다(만료 반영) → 클라이언트 값을 믿지 않는다

import { prisma } from '@/lib/prisma';
import { todayKst, toIsoDate } from '@/lib/kst';
import { isSponsorActive } from '@/lib/sponsor';

export const IMPRESSION_SURFACES = ['list', 'map'] as const;
export type ImpressionSurface = (typeof IMPRESSION_SURFACES)[number];

/** 한 번에 받는 최대 팝업 수 (클라이언트는 50개씩 나눠 보낸다) */
export const MAX_IMPRESSION_IDS = 60;

/**
 * 노출 건수를 +1씩 더한다. 존재하지 않는 팝업 ID는 조용히 무시한다.
 * 같은 키에 동시에 들어와도 DB의 ON CONFLICT로 원자적으로 합산된다.
 * @returns 실제로 집계된 팝업 수
 */
export async function recordImpressions(surface: ImpressionSurface, ids: string[], now: Date = new Date()): Promise<number> {
  const unique = Array.from(new Set(ids));
  if (unique.length === 0) return 0;

  const popups = await prisma.popup.findMany({
    where: { id: { in: unique } },
    select: { id: true, isSponsored: true, sponsoredUntil: true },
  });
  if (popups.length === 0) return 0;

  const today = todayKst(now);
  const day = toIsoDate(today); // KST 날짜 (YYYY-MM-DD)
  const popupIds = popups.map(p => p.id);
  const sponsored = popups.map(p => isSponsorActive(p, today));

  await prisma.$executeRaw`
    INSERT INTO "PopupImpressionDaily" ("popupId", "day", "surface", "sponsored", "count")
    SELECT t.id, ${day}::date, ${surface}, t.sp, 1
    FROM unnest(${popupIds}::text[], ${sponsored}::boolean[]) AS t(id, sp)
    ON CONFLICT ("popupId", "day", "surface", "sponsored")
    DO UPDATE SET "count" = "PopupImpressionDaily"."count" + 1
  `;
  return popups.length;
}
