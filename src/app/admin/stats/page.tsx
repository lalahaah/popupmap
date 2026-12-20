import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

const PERIODS = [
  { key: '7', label: '최근 7일', days: 7 },
  { key: '30', label: '최근 30일', days: 30 },
];

type Row = { id: string; name: string; view: number; outbound: number; share: number };

async function loadStats(days: number) {
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const grouped = await prisma.popupEvent.groupBy({
    by: ['popupId', 'type'],
    where: { createdAt: { gte: since } },
    _count: { _all: true },
  });

  const byPopup = new Map<string, Row>();
  for (const g of grouped) {
    const row = byPopup.get(g.popupId) ?? { id: g.popupId, name: '', view: 0, outbound: 0, share: 0 };
    if (g.type === 'view') row.view = g._count._all;
    else if (g.type === 'outbound') row.outbound = g._count._all;
    else if (g.type === 'share') row.share = g._count._all;
    byPopup.set(g.popupId, row);
  }

  const ids = Array.from(byPopup.keys());
  const popups = ids.length
    ? await prisma.popup.findMany({ where: { id: { in: ids } }, select: { id: true, name: true } })
    : [];
  for (const p of popups) {
    const row = byPopup.get(p.id);
    if (row) row.name = p.name;
  }

  const rows = Array.from(byPopup.values()).sort(
    (a, b) => b.view + b.outbound * 3 + b.share * 2 - (a.view + a.outbound * 3 + a.share * 2),
  );
  const totals = rows.reduce(
    (acc, r) => ({
      view: acc.view + r.view,
      outbound: acc.outbound + r.outbound,
      share: acc.share + r.share,
    }),
    { view: 0, outbound: 0, share: 0 },
  );
  return { rows: rows.slice(0, 30), totals };
}

type SourceRow = { key: string; source: string; campaign: string; view: number; outbound: number; share: number };

// 유입 출처(utm_source / utm_campaign)별 집계 (STEP M-9). 출처가 없는 이벤트는 "직접/미상".
async function loadSourceStats(days: number): Promise<SourceRow[]> {
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const grouped = await prisma.popupEvent.groupBy({
    by: ['source', 'campaign', 'type'],
    where: { createdAt: { gte: since } },
    _count: { _all: true },
  });

  const map = new Map<string, SourceRow>();
  for (const g of grouped) {
    const key = `${g.source ?? ''}|${g.campaign ?? ''}`;
    const row =
      map.get(key) ??
      { key, source: g.source ?? '(직접/미상)', campaign: g.campaign ?? '-', view: 0, outbound: 0, share: 0 };
    if (g.type === 'view') row.view = g._count._all;
    else if (g.type === 'outbound') row.outbound = g._count._all;
    else if (g.type === 'share') row.share = g._count._all;
    map.set(key, row);
  }
  return Array.from(map.values())
    .sort((a, b) => b.view + b.outbound * 3 + b.share * 2 - (a.view + a.outbound * 3 + a.share * 2))
    .slice(0, 20);
}

export default async function AdminStatsPage() {
  const [topByViewCount, totalPopups] = await Promise.all([
    prisma.popup.findMany({
      orderBy: { viewCount: 'desc' },
      take: 10,
      select: { id: true, name: true, viewCount: true, status: true },
    }),
    prisma.popup.count(),
  ]);

  let periodStats: Array<{ label: string; data: Awaited<ReturnType<typeof loadStats>> }> | null = null;
  let eventsError = false;
  try {
    periodStats = await Promise.all(
      PERIODS.map(async (p) => ({ label: p.label, data: await loadStats(p.days) })),
    );
  } catch (e) {
    console.error('admin/stats: PopupEvent 조회 실패 (migration 적용 여부 확인)', e);
    eventsError = true;
  }

  // 출처별 집계는 별도로 격리: source/campaign 컬럼 마이그레이션 전이어도 위 표는 정상 표시
  let sourceStats: Array<{ label: string; rows: SourceRow[] }> | null = null;
  let sourceError = false;
  if (!eventsError) {
    try {
      sourceStats = await Promise.all(
        PERIODS.map(async (p) => ({ label: p.label, rows: await loadSourceStats(p.days) })),
      );
    } catch (e) {
      console.error('admin/stats: 출처별 집계 실패 (20261218000000 migration 적용 여부 확인)', e);
      sourceError = true;
    }
  }

  return (
    <div className="min-h-screen bg-paper p-8">
      <div className="max-w-4xl mx-auto flex flex-col gap-8">
        <div>
          <h1 className="font-display text-3xl tracking-tight">STATS</h1>
          <p className="text-sm text-neutral-600 mt-1">
            등록 팝업 {totalPopups}건 · 조회(view)·원문클릭(outbound)·공유(share) 집계. 봇 트래픽은 제외됩니다.
          </p>
        </div>

        {eventsError && (
          <div className="p-4 bg-rose-100 border-2 border-ink font-bold text-sm">
            PopupEvent 테이블을 읽지 못했습니다. <code>prisma migrate deploy</code>로 마이그레이션을 적용했는지 확인하세요.
            (누적 조회수 viewCount는 아래에서 정상 집계됩니다.)
          </div>
        )}

        {periodStats?.map(({ label, data }) => (
          <section key={label} className="bg-white border-2 border-ink shadow-[4px_4px_0_theme(colors.ink)]">
            <div className="p-4 border-b-2 border-ink flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-bold text-lg">{label}</h2>
              <div className="flex gap-4 text-sm font-mono font-bold">
                <span>조회 {data.totals.view}</span>
                <span>원문클릭 {data.totals.outbound}</span>
                <span>공유 {data.totals.share}</span>
              </div>
            </div>
            {data.rows.length === 0 ? (
              <p className="p-4 text-sm text-neutral-500">아직 집계된 이벤트가 없습니다.</p>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left bg-neutral-100 border-b-2 border-ink">
                    <th className="p-2 pl-4">팝업</th>
                    <th className="p-2 text-right">조회</th>
                    <th className="p-2 text-right">원문클릭</th>
                    <th className="p-2 text-right">공유</th>
                    <th className="p-2 pr-4 text-right">클릭률</th>
                  </tr>
                </thead>
                <tbody>
                  {data.rows.map((r) => (
                    <tr key={r.id} className="border-b border-neutral-200">
                      <td className="p-2 pl-4 font-bold">{r.name || r.id}</td>
                      <td className="p-2 text-right font-mono">{r.view}</td>
                      <td className="p-2 text-right font-mono">{r.outbound}</td>
                      <td className="p-2 text-right font-mono">{r.share}</td>
                      <td className="p-2 pr-4 text-right font-mono">
                        {r.view > 0 ? `${Math.round((r.outbound / r.view) * 100)}%` : '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        ))}

        {sourceError && (
          <div className="p-4 bg-rose-100 border-2 border-ink font-bold text-sm">
            유입 출처 집계를 읽지 못했습니다. <code>20261218000000_add_popup_event_attribution</code> SQL을
            적용했는지 확인하세요. (위 팝업별 집계는 정상입니다.)
          </div>
        )}

        {sourceStats && (
          <section className="bg-white border-2 border-ink shadow-[4px_4px_0_theme(colors.ink)]">
            <div className="p-4 border-b-2 border-ink">
              <h2 className="font-bold text-lg">유입 출처별 (source · campaign)</h2>
              <p className="text-xs text-neutral-600 mt-1">
                링크에 <code>?utm_source=x&amp;utm_campaign=weekly_0105</code> 처럼 붙이면 구분됩니다.
                UTM이 없으면 유입 사이트(x/tiktok/instagram/naver/google 등)로 자동 분류, 둘 다 없으면 직접/미상.
                집계 시작 이전 이벤트는 전부 직접/미상입니다. 방문(페이지뷰) 수는 GA4에서 보세요.
              </p>
            </div>
            {sourceStats.map(({ label, rows }) => (
              <div key={label} className="border-b border-neutral-200 last:border-b-0">
                <h3 className="px-4 pt-3 text-sm font-bold">{label}</h3>
                {rows.length === 0 ? (
                  <p className="p-4 text-sm text-neutral-500">아직 집계된 이벤트가 없습니다.</p>
                ) : (
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-left bg-neutral-100 border-b-2 border-ink">
                        <th className="p-2 pl-4">출처</th>
                        <th className="p-2">캠페인</th>
                        <th className="p-2 text-right">상세 조회</th>
                        <th className="p-2 text-right">원문클릭</th>
                        <th className="p-2 text-right">공유</th>
                        <th className="p-2 pr-4 text-right">클릭률</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((r) => (
                        <tr key={r.key} className="border-b border-neutral-200">
                          <td className="p-2 pl-4 font-bold">{r.source}</td>
                          <td className="p-2 font-mono">{r.campaign}</td>
                          <td className="p-2 text-right font-mono">{r.view}</td>
                          <td className="p-2 text-right font-mono">{r.outbound}</td>
                          <td className="p-2 text-right font-mono">{r.share}</td>
                          <td className="p-2 pr-4 text-right font-mono">
                            {r.view > 0 ? `${Math.round((r.outbound / r.view) * 100)}%` : '-'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            ))}
          </section>
        )}

        <section className="bg-white border-2 border-ink shadow-[4px_4px_0_theme(colors.ink)]">
          <div className="p-4 border-b-2 border-ink">
            <h2 className="font-bold text-lg">누적 조회수 TOP 10 (viewCount)</h2>
          </div>
          <ol className="p-4 flex flex-col gap-1 text-sm">
            {topByViewCount.map((p, i) => (
              <li key={p.id} className="flex justify-between gap-4">
                <span>
                  <span className="font-mono text-neutral-500 mr-2">{i + 1}.</span>
                  <span className="font-bold">{p.name}</span>
                  {p.status === 'ended' && <span className="ml-2 text-xs text-neutral-500">(종료)</span>}
                </span>
                <span className="font-mono font-bold">{p.viewCount}</span>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </div>
  );
}
