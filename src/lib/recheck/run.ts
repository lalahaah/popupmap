import { prisma } from '@/lib/prisma';
import { fetchPageText, judgeCandidate, VerificationResult } from '@/lib/collector/verify';
import type { RawCandidate } from '@/lib/collector/llm';
import { todayKst, toIsoDate } from '@/lib/kst';
import { decideRecheck, PrevState } from './decide';
import { extractDateHints, extractNotices, NoticeSignal } from './signals';
import { CONCURRENCY, MAX_DETAIL_CHARS, MAX_PER_RUN, MIN_RECHECK_INTERVAL_DAYS, RUN_DEADLINE_MS } from './config';

// 게시된(진행 중·예정) 팝업의 출처 페이지를 다시 확인해 변경·종료 신호를 감지한다 (STEP M-3)

export interface RecheckItem {
  popupId: string;
  name: string;
  level: string;
  reasons: string[];
  needsReview: boolean;
  detail: string;
}

export interface RecheckSummary {
  dryRun: boolean;
  targets: number;          // 재검증 대상(진행·예정 + 출처 URL 있음)
  skippedNoUrl: number;
  skippedRecent: number;    // 최근에 검사해서 이번엔 건너뜀
  checked: number;
  byLevel: Record<string, number>;
  newAlerts: number;        // 이번 실행에서 새로 알림 큐에 오른 건
  openAlerts: number;       // 이번 실행 후 관리자 확인 대기 중인 총 건수(검사한 건 기준)
  errors: number;
  stoppedEarly: boolean;    // 시간 제한으로 일부를 다음 실행으로 넘김
  items: RecheckItem[];     // 사유가 있는 건만
}

interface StoredSignals {
  baselineNotices?: Record<string, number>;
  notices?: NoticeSignal[];
  dateHints?: string[];
  finalUrl?: string;
}

const DAY_MS = 24 * 60 * 60 * 1000;

async function mapPool<T>(items: T[], size: number, worker: (item: T) => Promise<void>, shouldStop: () => boolean) {
  let cursor = 0;
  const runners = Array.from({ length: Math.min(size, items.length) }, async () => {
    while (cursor < items.length && !shouldStop()) {
      const item = items[cursor++];
      await worker(item);
    }
  });
  await Promise.all(runners);
  return cursor; // 실제로 시작한 개수
}

export async function runRecheck(opts: { dryRun?: boolean; limit?: number } = {}): Promise<RecheckSummary> {
  const dryRun = !!opts.dryRun;
  const limit = Math.max(1, Math.min(opts.limit ?? MAX_PER_RUN, 100));
  const startedAt = Date.now();
  const today = todayKst();

  // 마이그레이션 전이면 헛되이 출처 페이지를 받아오지 않도록 먼저 확인한다
  try {
    await prisma.popupRecheck.count();
  } catch {
    throw new Error('PopupRecheck 테이블이 없습니다. 20261216000000_add_popup_recheck 마이그레이션 SQL을 먼저 실행해주세요.');
  }

  const popups = await prisma.popup.findMany({
    where: {
      status: { not: 'ended' },
      OR: [{ endDate: null }, { endDate: { gte: today } }],
    },
    select: {
      id: true,
      name: true,
      address: true,
      startDate: true,
      endDate: true,
      sourceUrl: true,
      brand: { select: { name: true } },
      recheck: true,
    },
  });

  const summary: RecheckSummary = {
    dryRun,
    targets: 0,
    skippedNoUrl: 0,
    skippedRecent: 0,
    checked: 0,
    byLevel: {},
    newAlerts: 0,
    openAlerts: 0,
    errors: 0,
    stoppedEarly: false,
    items: [],
  };

  const withUrl = popups.filter(p => {
    const ok = !!p.sourceUrl && /^https?:\/\//i.test(p.sourceUrl.trim());
    if (!ok) summary.skippedNoUrl++;
    return ok;
  });
  summary.targets = withUrl.length;

  const recentCutoff = Date.now() - MIN_RECHECK_INTERVAL_DAYS * DAY_MS;
  const due = withUrl.filter(p => {
    const recent = p.recheck && p.recheck.checkedAt.getTime() > recentCutoff;
    if (recent) summary.skippedRecent++;
    return !recent;
  });

  // 한 번도 검사 안 한 건 → 가장 오래전에 검사한 건 순서
  due.sort((a, b) => (a.recheck?.checkedAt.getTime() ?? 0) - (b.recheck?.checkedAt.getTime() ?? 0));
  const batch = due.slice(0, limit);

  const started = await mapPool(
    batch,
    CONCURRENCY,
    async popup => {
      try {
        const candidate: RawCandidate = {
          name: popup.name,
          brandName: popup.brand?.name ?? null,
          category: 'ETC', // 대조에 쓰이지 않음
          address: popup.address,
          startDate: toIsoDate(popup.startDate),
          endDate: popup.endDate ? toIsoDate(popup.endDate) : null,
          description: '',
          sourceUrl: popup.sourceUrl!.trim(),
        };

        const fetched = await fetchPageText(candidate.sourceUrl);
        let result: VerificationResult;
        let notices: NoticeSignal[] = [];
        let dateHints: string[] = [];
        if (!fetched.ok) {
          result = fetched.result;
        } else {
          result = judgeCandidate(candidate, fetched.page);
          notices = extractNotices(fetched.page.bodyText);
          dateHints = extractDateHints(fetched.page.bodyText);
        }

        const prevSignals = (popup.recheck?.signals ?? {}) as StoredSignals;
        const prev: PrevState | null = popup.recheck
          ? {
              everVerified: popup.recheck.everVerified,
              everMatched: popup.recheck.everMatched,
              failCount: popup.recheck.failCount,
              reasons: popup.recheck.reasons,
              ackedReasons: popup.recheck.ackedReasons,
              baselineNotices: prevSignals.baselineNotices ?? {},
            }
          : null;

        const decision = decideRecheck(prev, { level: result.level, httpStatus: result.httpStatus, notices });
        const readable = result.level !== 'unreadable';
        // 못 읽은 검사에서는 마지막으로 읽었을 때의 문구·날짜 힌트를 지우지 않는다
        const signals: StoredSignals = {
          baselineNotices: decision.baselineNotices,
          notices: readable ? notices : prevSignals.notices ?? [],
          dateHints: readable ? dateHints : prevSignals.dateHints ?? [],
          finalUrl: result.finalUrl,
        };
        const detail = result.detail.slice(0, MAX_DETAIL_CHARS);

        summary.checked++;
        summary.byLevel[result.level] = (summary.byLevel[result.level] ?? 0) + 1;
        if (decision.needsReview) {
          summary.openAlerts++;
          if (!popup.recheck?.needsReview) summary.newAlerts++;
        }
        if (decision.reasons.length > 0) {
          summary.items.push({
            popupId: popup.id,
            name: popup.name,
            level: result.level,
            reasons: decision.reasons,
            needsReview: decision.needsReview,
            detail,
          });
        }

        if (!dryRun) {
          const data = {
            checkedAt: new Date(),
            level: result.level,
            detail,
            everVerified: decision.everVerified,
            everMatched: decision.everMatched,
            failCount: decision.failCount,
            reasons: decision.reasons,
            ackedReasons: decision.ackedReasons,
            needsReview: decision.needsReview,
            signals: signals as object,
          };
          await prisma.popupRecheck.upsert({
            where: { popupId: popup.id },
            create: { popupId: popup.id, ...data },
            update: data,
          });
        }
      } catch (error) {
        summary.errors++;
        console.error(`[recheck] ${popup.id} 처리 실패:`, error);
      }
    },
    () => Date.now() - startedAt > RUN_DEADLINE_MS,
  );

  summary.stoppedEarly = started < batch.length;
  return summary;
}
