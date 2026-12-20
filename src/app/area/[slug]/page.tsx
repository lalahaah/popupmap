import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { SeoPageShell, PopupSection, EmptyNotice } from '@/components/seo/SeoPageShell';
import { PopupLinkCard } from '@/components/seo/PopupLinkCard';
import { AREAS, getArea } from '@/lib/areas';
import { fetchLivePopups, fetchLivePopupsEnSafe, selectArea } from '@/lib/seo-popups';

// 5분마다 재생성(ISR) — 요청마다 DB를 읽지 않고 CDN이 캐시한다 (STEP M-7). "오늘" 기준(KST)은 최대 5분 늦게 반영된다.
export const revalidate = 300;

// generateStaticParams가 있어야 동적 경로도 ISR(CDN 캐시) 대상이 된다. 지역 목록은 고정이라 미리 만들어 둔다.
export function generateStaticParams() {
  return AREAS.map(a => ({ slug: a.slug }));
}

async function load(slug: string) {
  const area = getArea(slug);
  if (!area) return null;
  const { ongoing, upcoming } = selectArea(await fetchLivePopups(), area);
  return { area, ongoing, upcoming };
}

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const data = await load(params.slug);
  if (!data) return { title: '지역을 찾을 수 없습니다 | 팝업맵', robots: { index: false } };

  const { area, ongoing, upcoming } = data;
  const total = ongoing.length + upcoming.length;
  // 영문 랜딩에 내용이 있을 때만 hreflang을 알린다 (STEP M-10)
  const en = selectArea(await fetchLivePopupsEnSafe(), area);
  const hasEn = en.ongoing.length + en.upcoming.length > 0;
  const title = `${area.name} 팝업스토어 | 진행 중·오픈 예정 일정 - 팝업맵`;
  const description =
    total > 0
      ? `${area.name}(${area.blurb})에서 진행 중이거나 곧 열리는 팝업스토어 ${total}곳의 일정, 위치, 마감일을 한눈에 확인하세요.`
      : `${area.name} 일대 팝업스토어 일정을 팝업맵에서 확인하세요.`;
  return {
    title,
    description,
    alternates: {
      canonical: `/area/${area.slug}`,
      ...(hasEn ? { languages: { ko: `/area/${area.slug}`, en: `/en/area/${area.slug}` } } : {}),
    },
    openGraph: { title, description, url: `https://www.popupmap.app/area/${area.slug}`, type: 'website' },
    // 팝업이 없는 지역은 검색 결과에 노출하지 않는다 (빈 페이지 방지)
    robots: total > 0 ? undefined : { index: false, follow: true },
  };
}

export default async function AreaPage({ params }: { params: { slug: string } }) {
  const data = await load(params.slug);
  if (!data) notFound();

  const { area, ongoing, upcoming } = data;

  return (
    <SeoPageShell
      eyebrow={`AREA · ${area.name}`}
      title={`${area.name} 팝업스토어`}
      intro={`${area.blurb}에서 진행 중이거나 곧 열리는 팝업스토어입니다. 카드를 누르면 상세 일정과 위치를 볼 수 있어요.`}
    >
      {ongoing.length + upcoming.length === 0 && (
        <EmptyNotice>지금 {area.name} 일대에 등록된 팝업이 없습니다. 지도에서 다른 지역을 확인해보세요.</EmptyNotice>
      )}
      <PopupSection title="진행 중 (마감 임박순)" count={ongoing.length}>
        {ongoing.map(p => <PopupLinkCard key={p.id} popup={p} />)}
      </PopupSection>
      <PopupSection title="오픈 예정" count={upcoming.length}>
        {upcoming.map(p => <PopupLinkCard key={p.id} popup={p} />)}
      </PopupSection>
    </SeoPageShell>
  );
}
