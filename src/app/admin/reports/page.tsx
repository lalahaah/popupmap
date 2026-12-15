import { prisma } from '@/lib/prisma';
import ReportsClient from './ReportsClient';
import { loadPopupSummaries } from '@/lib/report';
import { sponsorState } from '@/lib/sponsor';
import { toIsoDate } from '@/lib/kst';

export const dynamic = 'force-dynamic';

export default async function AdminReportsPage() {
  let links: any[] = [];
  let tableMissing = false;

  const popups = await prisma.popup.findMany({
    orderBy: [{ isSponsored: 'desc' }, { createdAt: 'desc' }],
    take: 300,
    select: { id: true, name: true, status: true, isSponsored: true, sponsoredUntil: true, brand: { select: { name: true } } },
  });

  try {
    const rows = await prisma.reportLink.findMany({
      orderBy: { createdAt: 'desc' },
      take: 200,
      include: { popup: { select: { name: true } } },
    });
    // 링크별 노출·조회·클릭 합계 (STEP M-9). 실패해도 링크 목록은 보여준다.
    const summaries = await loadPopupSummaries(rows.map(l => l.popupId)).catch(() => new Map());
    links = rows.map(l => ({
      summary: summaries.get(l.popupId) ?? null,
      id: l.id,
      token: l.token,
      popupId: l.popupId,
      popupName: l.popup.name,
      createdAt: l.createdAt.toISOString(),
      revokedAt: l.revokedAt ? l.revokedAt.toISOString() : null,
      openCount: l.openCount,
      lastOpenedAt: l.lastOpenedAt ? l.lastOpenedAt.toISOString() : null,
    }));
  } catch (error) {
    // ReportLink 마이그레이션 전에는 안내 문구만 보여준다
    console.error('[admin/reports] ReportLink 조회 실패 (마이그레이션 필요?):', error);
    tableMissing = true;
  }

  return (
    <div className="min-h-screen bg-paper p-8">
      <div className="max-w-4xl mx-auto">
        <h1 className="font-display text-3xl mb-2">브랜드 성과 리포트</h1>
        <p className="text-sm text-neutral-600 mb-6 font-medium">
          팝업별 <b>노출·조회·원문클릭·공유</b>와 광고 기간 성과를 브랜드에 보여주는 읽기 전용 링크를 만듭니다. 링크를 아는 사람만 볼 수 있고(로그인 불필요),
          검색엔진에는 노출되지 않으며, 언제든 폐기할 수 있습니다. 개인정보는 포함되지 않고 건수만 표시됩니다.
        </p>
        {tableMissing ? (
          <div className="p-8 bg-white border-2 border-ink font-bold">
            리포트 링크 테이블이 아직 준비되지 않았습니다. Supabase에 ReportLink 마이그레이션 SQL을 먼저 실행해주세요.
          </div>
        ) : (
          <ReportsClient initialLinks={links} popups={popups.map(p => ({
            id: p.id,
            name: p.name,
            status: p.status,
            sponsor: { state: sponsorState(p), until: p.sponsoredUntil ? toIsoDate(p.sponsoredUntil) : null },
            brandName: p.brand?.name ?? null,
          }))} />
        )}
      </div>
    </div>
  );
}
