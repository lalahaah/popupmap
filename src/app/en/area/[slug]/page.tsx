import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { SeoPageShell, PopupSection, EmptyNotice } from '@/components/seo/SeoPageShell';
import { PopupLinkCard } from '@/components/seo/PopupLinkCard';
import { AREAS, getArea } from '@/lib/areas';
import { fetchLivePopupsEn, selectArea } from '@/lib/seo-popups';

// 영문판 지역 랜딩 (STEP M-10). 5분마다 재생성(ISR), 지역 목록은 고정이라 미리 만들어 둔다.
export const revalidate = 300;

export function generateStaticParams() {
  return AREAS.map(a => ({ slug: a.slug }));
}

async function load(slug: string) {
  const area = getArea(slug);
  if (!area) return null;
  const { ongoing, upcoming } = selectArea(await fetchLivePopupsEn(), area);
  return { area, ongoing, upcoming };
}

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const data = await load(params.slug);
  if (!data) return { title: 'Area not found | POPUPMAP', robots: { index: false } };

  const { area, ongoing, upcoming } = data;
  const total = ongoing.length + upcoming.length;
  const title = `${area.nameEn} Pop-up Stores | Now Open & Upcoming - POPUPMAP`;
  const description =
    total > 0
      ? `${total} pop-up stores open or opening soon around ${area.nameEn}, Seoul (${area.blurbEn}). Dates, locations and closing days.`
      : `Pop-up stores around ${area.nameEn}, Seoul: dates, locations and closing days.`;
  return {
    title,
    description,
    alternates: {
      canonical: `/en/area/${area.slug}`,
      languages: { en: `/en/area/${area.slug}`, ko: `/area/${area.slug}` },
    },
    openGraph: { title, description, url: `https://www.popupmap.app/en/area/${area.slug}`, type: 'website', locale: 'en_US' },
    // 팝업이 없는 지역은 검색 결과에 노출하지 않는다 (빈 페이지 방지)
    robots: total > 0 ? undefined : { index: false, follow: true },
  };
}

export default async function AreaEnPage({ params }: { params: { slug: string } }) {
  const data = await load(params.slug);
  if (!data) notFound();

  const { area, ongoing, upcoming } = data;

  return (
    <SeoPageShell
      locale="en"
      koHref={`/area/${area.slug}`}
      eyebrow={`AREA · ${area.nameEn.toUpperCase()}`}
      title={`${area.nameEn} pop-up stores`}
      intro={`Pop-up stores open now or opening soon around ${area.blurbEn}. Tap a card for dates and location. Listings are translated from Korean sources and reviewed by our team; please check the official page before you visit.`}
    >
      {ongoing.length + upcoming.length === 0 && (
        <EmptyNotice>No pop-ups are listed around {area.nameEn} right now. Try another area.</EmptyNotice>
      )}
      <PopupSection title="Now open (closing soonest first)" count={ongoing.length}>
        {ongoing.map(p => <PopupLinkCard key={p.id} popup={p} locale="en" />)}
      </PopupSection>
      <PopupSection title="Opening soon" count={upcoming.length}>
        {upcoming.map(p => <PopupLinkCard key={p.id} popup={p} locale="en" />)}
      </PopupSection>
    </SeoPageShell>
  );
}
