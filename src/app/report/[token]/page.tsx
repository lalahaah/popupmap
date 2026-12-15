import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { headers } from 'next/headers';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { BOT_UA_RE, DailyRow, REPORT_TOKEN_RE, loadPopupReport } from '@/lib/report';
import PrintButton from './PrintButton';

// 브랜드 공유용 성과 리포트 (STEP M-8): 링크를 아는 사람만 볼 수 있는 읽기 전용 페이지.
// 검색엔진 비노출, 링크 주소가 외부로 새지 않도록 referrer 차단, 캐시 없음.
export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: '팝업맵 성과 리포트',
  robots: { index: false, follow: false, nocache: true },
  referrer: 'no-referrer',
};

const STATUS_LABEL: Record<string, string> = { upcoming: '오픈 예정', ongoing: '진행 중', ended: '종료' };

const nf = (n: number) => n.toLocaleString('ko-KR');
const md = (iso: string) => `${iso.slice(5, 7)}.${iso.slice(8, 10)}`;
const dots = (iso: string) => iso.replace(/-/g, '.');

/** 일별 막대그래프 (0인 날은 얇은 선) */
function DailyBars({ rows, pick, label, tone }: { rows: DailyRow[]; pick: (d: DailyRow) => number; label: string; tone: string }) {
  const max = Math.max(1, ...rows.map(pick));
  return (
    <>
      <p className="px-4 pt-3 text-xs font-bold text-neutral-600">{label}</p>
      <div className="px-4 pb-2 pt-2 flex items-end gap-px h-32" role="img" aria-label={`${label} 막대그래프, 최대 ${max}회`}>
        {rows.map(d => (
          <div key={d.date} className="flex-1 min-w-0 h-full flex items-end" title={`${md(d.date)} · ${pick(d)}`}>
            <div className={`w-full border border-ink ${tone}`} style={{ height: pick(d) === 0 ? '1px' : `${Math.max(4, Math.round((pick(d) / max) * 100))}%` }} />
          </div>
        ))}
      </div>
    </>
  );
}

export default async function ReportPage({ params }: { params: { token: string } }) {
  if (!REPORT_TOKEN_RE.test(params.token)) notFound();

  let link: { id: string; popupId: string } | null = null;
  try {
    link = await prisma.reportLink.findUnique({
      where: { token: params.token },
      select: { id: true, popupId: true, revokedAt: true },
    }).then(l => (l && !l.revokedAt ? { id: l.id, popupId: l.popupId } : null));
  } catch (e) {
    console.error('report: ReportLink 조회 실패', e);
    notFound();
  }
  if (!link) notFound();

  const report = await loadPopupReport(link.popupId);
  if (!report) notFound();

  // "브랜드가 열어봤는지" 참고용 카운트: 봇·미리보기·관리자 본인은 제외, 실패해도 페이지는 정상 표시
  try {
    const ua = headers().get('user-agent') ?? '';
    if (ua && !BOT_UA_RE.test(ua)) {
      const session = await auth();
      if (!session?.user) {
        await prisma.reportLink.update({
          where: { id: link.id },
          data: { openCount: { increment: 1 }, lastOpenedAt: new Date() },
        });
      }
    }
  } catch (e) {
    console.error('report: 열람 기록 실패', e);
  }

  const { popup, totals, ctr, daily, firstEventDate, truncated, sponsor, impressions, viewRate, firstImpressionDate } = report;
  const showImpressionCols = impressions !== null;
  const period = `${popup.startDate.replace(/-/g, '.')} ~ ${popup.endDate ? popup.endDate.replace(/-/g, '.') : '상시/미정'}`;
  const generated = new Date(report.generatedAt).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', dateStyle: 'medium', timeStyle: 'short' });

  const stats = [
    { label: '목록·지도 노출', value: impressions ? nf(impressions.total) : '준비 중', note: impressions ? `목록 ${nf(impressions.list)} · 지도 ${nf(impressions.map)}` : '노출 집계를 준비하고 있습니다' },
    { label: '상세 조회', value: nf(totals.view), note: '팝업 상세를 열어본 횟수' },
    { label: '원문 클릭', value: nf(totals.outbound), note: '공식 출처/원문 링크 클릭' },
    { label: '공유', value: nf(totals.share), note: '공유 버튼 클릭' },
    { label: '노출 대비 조회율', value: viewRate === null ? '-' : `${viewRate}%`, note: '상세 조회 ÷ 노출' },
    { label: '원문 클릭률', value: ctr === null ? '-' : `${ctr}%`, note: '원문 클릭 ÷ 상세 조회' },
  ];

  return (
    <div className="min-h-screen bg-paper text-ink p-6 sm:p-10 flex justify-center">
      <div className="w-full max-w-3xl">
        <div className="mb-6 flex items-center justify-between gap-4">
          <p className="font-mono text-xs font-bold text-brandRed">POPUPMAP · PERFORMANCE REPORT</p>
          <PrintButton />
        </div>

        <header className="mb-8">
          <h1 className="font-display text-3xl sm:text-4xl leading-tight mb-3">{popup.name}</h1>
          <div className="flex flex-wrap items-center gap-2 text-sm font-sans text-neutral-700">
            {popup.brandName && <span className="font-bold">{popup.brandName}</span>}
            <span className="px-2 py-0.5 border-2 border-ink bg-white text-xs font-bold">{STATUS_LABEL[popup.status] ?? popup.status}</span>
            {(sponsor.state === 'active' || sponsor.state === 'unlimited') && (
              <span className="px-2 py-0.5 bg-brandYellow border-2 border-ink text-xs font-bold">
                AD 광고 노출 중 · {sponsor.until ? `${dots(sponsor.until)}까지` : '종료일 미정'}
              </span>
            )}
            {sponsor.state === 'expired' && sponsor.until && (
              <span className="px-2 py-0.5 bg-neutral-200 border-2 border-ink text-xs font-bold">AD 광고 종료 · {dots(sponsor.until)}</span>
            )}
          </div>
          <p className="mt-2 text-sm font-sans text-neutral-600">{period} · {popup.address}</p>
        </header>

        <section aria-label="성과 요약" className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-8">
          {stats.map(s => (
            <div key={s.label} className="bg-white border-2 border-ink shadow-[4px_4px_0_theme(colors.ink)] p-4">
              <p className="text-xs font-bold text-neutral-600">{s.label}</p>
              <p className="font-display text-3xl mt-1">{s.value}</p>
              <p className="text-[11px] text-neutral-500 mt-1 font-sans">{s.note}</p>
            </div>
          ))}
        </section>

        {sponsor.state !== 'off' && (
          <section aria-label="광고 기간 성과" className="bg-brandYellow/20 border-2 border-ink shadow-[4px_4px_0_theme(colors.ink)] p-4 mb-8">
            <h2 className="font-bold text-lg mb-1">광고 기간 성과</h2>
            <p className="text-sm font-sans text-neutral-700">
              {sponsor.state === 'unlimited' && '광고 노출 중 · 종료일 미정'}
              {sponsor.state === 'active' && `광고 노출 중 · ${dots(sponsor.until!)}(한국시간)까지`}
              {sponsor.state === 'expired' && `광고 종료 · ${dots(sponsor.until!)}까지 진행`}
            </p>
            {impressions ? (
              <p className="mt-2 font-sans">
                <span className="font-display text-3xl">{nf(impressions.ad)}</span>
                <span className="text-sm text-neutral-700"> 회 — 광고 노출 중에 집계된 목록·지도 노출수{impressions.total > 0 ? ` (전체 노출의 ${Math.round((impressions.ad / impressions.total) * 100)}%)` : ''}</span>
              </p>
            ) : (
              <p className="mt-2 text-sm text-neutral-600">노출 집계를 준비하고 있습니다.</p>
            )}
          </section>
        )}

        <section aria-label="일별 추이" className="bg-white border-2 border-ink shadow-[4px_4px_0_theme(colors.ink)] mb-8">
          <div className="p-4 border-b-2 border-ink">
            <h2 className="font-bold text-lg">일별 추이</h2>
            {firstEventDate && (
              <p className="text-xs text-neutral-500 mt-1">
                집계 시작 {firstEventDate.replace(/-/g, '.')}{truncated ? ` · 최근 ${daily.length}일만 표시 (합계는 전체 기간)` : ''}
              </p>
            )}
          </div>
          {daily.length === 0 ? (
            <p className="p-6 text-sm text-neutral-500 text-center font-bold">아직 집계된 데이터가 없습니다.</p>
          ) : (
            <>
              {showImpressionCols && <DailyBars rows={daily} pick={d => d.impression} label="일별 노출 (목록+지도)" tone="bg-brandBlue/40" />}
              <DailyBars rows={daily} pick={d => d.view} label="일별 상세 조회" tone="bg-brandYellow" />
              <div className="px-4 pb-3 flex justify-between text-[11px] font-mono text-neutral-500">
                <span>{md(daily[0].date)}</span>
                <span>{md(daily[daily.length - 1].date)}</span>
              </div>
              <table className="w-full text-sm border-t-2 border-ink">
                <thead>
                  <tr className="text-left bg-neutral-100 border-b-2 border-ink">
                    <th className="p-2 pl-4">날짜</th>
                    {showImpressionCols && <th className="p-2 text-right">노출</th>}
                    <th className="p-2 text-right">조회</th>
                    <th className="p-2 text-right">원문클릭</th>
                    <th className="p-2 pr-4 text-right">공유</th>
                  </tr>
                </thead>
                <tbody>
                  {[...daily].reverse().map(d => (
                    <tr key={d.date} className="border-b border-neutral-200">
                      <td className="p-2 pl-4 font-mono">{d.date.replace(/-/g, '.')}</td>
                      {showImpressionCols && (
                        <td className="p-2 text-right font-mono">
                          {nf(d.impression)}
                          {d.adImpression > 0 && <span className="ml-1 px-1 bg-brandYellow border border-ink text-[10px] font-bold" title="그중 광고 노출 중 집계">AD {nf(d.adImpression)}</span>}
                        </td>
                      )}
                      <td className="p-2 text-right font-mono">{nf(d.view)}</td>
                      <td className="p-2 text-right font-mono">{nf(d.outbound)}</td>
                      <td className="p-2 pr-4 text-right font-mono">{nf(d.share)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
        </section>

        <section aria-label="집계 기준" className="text-xs font-sans leading-relaxed text-neutral-600 mb-8 border-l-4 border-ink pl-4">
          <p className="font-bold text-ink mb-1">집계 기준</p>
          <ul className="list-disc pl-4 flex flex-col gap-0.5">
            <li>상세 조회: 지도·목록에서 팝업 상세를 열거나 팝업 개별 페이지를 방문한 횟수입니다. 같은 브라우저에서 한 번 열면 그 세션 동안 중복 집계하지 않습니다.</li>
            <li>검색엔진·링크 미리보기 등 봇 접속은 제외했습니다. 방문자를 식별하는 개인정보는 수집하지 않으며, 건수만 집계합니다.</li>
            <li>노출수: 목록에서는 팝업 카드가 50% 이상 1초 이상 화면에 보인 경우, 지도에서는 핀이 지도 화면 안에 1초 이상 표시된 경우를 센 값입니다. 같은 브라우저 세션에서는 같은 팝업·같은 위치를 한 번만 셉니다.</li>
            <li>&ldquo;AD&rdquo; 표시와 광고 기간 노출수는 광고가 켜져 있던 동안 집계된 노출만 따로 센 값입니다. 광고 시작 전·종료 후 노출은 포함하지 않습니다.</li>
            <li>로그인한 운영자 접속은 노출수에서 제외했습니다.{firstImpressionDate ? ` 노출수는 ${dots(firstImpressionDate)}부터 집계된 데이터입니다.` : ''}</li>
            <li>집계는 위 &ldquo;집계 시작&rdquo; 일자 이후 데이터입니다. 날짜는 한국 시간(KST) 기준입니다.</li>
          </ul>
        </section>

        <footer className="pt-6 border-t-2 border-ink text-center text-[11px] text-neutral-500 font-sans">
          <p>기준 시각 {generated} (KST) · 이 리포트는 링크를 가진 분께만 공유되는 비공개 페이지입니다.</p>
          <p className="mt-1">© 2026 주식회사 루시퍼 · hello@popupmap.app</p>
        </footer>
      </div>
    </div>
  );
}
