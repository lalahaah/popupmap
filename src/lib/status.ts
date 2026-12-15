import { Status } from '@prisma/client';
import { todayKst } from '@/lib/kst';

const DAY_MS = 24 * 60 * 60 * 1000;

/** 시각이 섞여 있어도 UTC 날짜(자정)로 맞춘다. 팝업 날짜는 "YYYY-MM-DD"를 UTC 자정으로 저장한다. */
function utcDay(d: Date): number {
  return Math.floor(new Date(d).getTime() / DAY_MS) * DAY_MS;
}

/**
 * 팝업 상태 계산. "오늘"은 한국(KST) 달력 날짜 기준이다 (STEP M-7).
 * 예전에는 서버(UTC) 로컬 날짜를 써서 KST 00:00~09:00에는 하루 늦게 바뀌었고,
 * 00:15 KST에 도는 상태 갱신 크론도 전날 기준으로 계산했다.
 */
export function calculatePopupStatus(startDate: Date, endDate?: Date | null, now: Date = new Date()): Status {
  const today = todayKst(now).getTime();

  if (utcDay(startDate) > today) {
    return 'upcoming';
  }

  if (endDate && utcDay(endDate) < today) {
    return 'ended';
  }

  return 'ongoing';
}
