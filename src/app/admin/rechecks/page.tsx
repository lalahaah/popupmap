import { prisma } from '@/lib/prisma';
import RechecksClient from './RechecksClient';

// Server Component
export const dynamic = 'force-dynamic';

export default async function AdminRechecksPage() {
  let alerts: any[] = [];
  let stats = { total: 0, unreadable: 0 };
  let tableMissing = false;

  try {
    const [rows, total, unreadable] = await Promise.all([
      prisma.popupRecheck.findMany({
        where: { needsReview: true },
        orderBy: { checkedAt: 'desc' },
        include: { popup: { select: { id: true, name: true, address: true, startDate: true, endDate: true, sourceUrl: true, status: true } } },
      }),
      prisma.popupRecheck.count(),
      // 처음부터 출처를 읽을 수 없는 팝업 — 자동 감지가 안 되므로 사람이 가끔 확인해야 하는 대상
      prisma.popupRecheck.count({ where: { everMatched: false, level: 'unreadable' } }),
    ]);
    stats = { total, unreadable };
    // Date는 문자열로 변환해서 클라이언트 컴포넌트로 전달
    alerts = rows.map(r => ({
      popupId: r.popupId,
      checkedAt: r.checkedAt.toISOString(),
      level: r.level,
      detail: r.detail,
      reasons: r.reasons,
      signals: r.signals ?? {},
      popup: {
        id: r.popup.id,
        name: r.popup.name,
        address: r.popup.address,
        startDate: r.popup.startDate.toISOString().slice(0, 10),
        endDate: r.popup.endDate ? r.popup.endDate.toISOString().slice(0, 10) : null,
        sourceUrl: r.popup.sourceUrl,
        status: r.popup.status,
      },
    }));
  } catch (error) {
    // PopupRecheck 마이그레이션 전에는 안내 문구만 보여준다
    console.error('[admin/rechecks] PopupRecheck 조회 실패 (마이그레이션 필요?):', error);
    tableMissing = true;
  }

  return (
    <div className="min-h-screen bg-paper p-8">
      <div className="max-w-4xl mx-auto">
        <h1 className="font-display text-3xl mb-2">출처 재검증 알림</h1>
        <p className="text-sm text-neutral-600 mb-6 font-medium">
          게시된 팝업의 출처 페이지를 주 2회 다시 확인해, <b>이전에 확인되던 내용이 달라진 경우</b>(일정 사라짐·이름 사라짐·페이지 삭제·조기 종료/연장 안내 문구)만 알려드립니다.
        </p>
        {tableMissing ? (
          <div className="p-8 bg-white border-2 border-ink font-bold">
            재검증 테이블이 아직 준비되지 않았습니다. Supabase에 PopupRecheck 마이그레이션 SQL을 먼저 실행해주세요.
          </div>
        ) : (
          <>
            <div className="mb-6 p-3 bg-white border-2 border-ink text-xs font-medium flex flex-wrap gap-x-6 gap-y-1">
              <span>검사 이력 <b>{stats.total}</b>개</span>
              <span>확인 필요 <b>{alerts.length}</b>개</span>
              <span title="처음부터 출처를 읽을 수 없어(예: SNS) 자동 감지가 안 되는 팝업입니다. 알림은 오지 않으니 가끔 직접 확인해주세요.">
                자동 확인 불가 출처 <b>{stats.unreadable}</b>개
              </span>
            </div>
            <RechecksClient initialAlerts={alerts} />
          </>
        )}
      </div>
    </div>
  );
}
