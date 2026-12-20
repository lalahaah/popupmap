import type { Metadata } from 'next';
import { SeoPageShell, PopupSection, EmptyNotice } from '@/components/seo/SeoPageShell';
import { PopupLinkCard } from '@/components/seo/PopupLinkCard';
import { fetchLivePopupsEn, selectThisWeek } from '@/lib/seo-popups';

// 영문판 랜딩 (STEP M-10) — 관리자가 검수해 공개한 영문 번역이 있는 팝업만 보여준다.
// 5분마다 재생성(ISR) — 한국어 랜딩과 같은 방식이다 (STEP M-7).
export const revalidate = 300;

async function load() {
  return selectThisWeek(await fetchLivePopupsEn());
}

export async function generateMetadata(): Promise<Metadata> {
  const { opening, ongoing } = await load();
  const total = opening.length + ongoing.length;
  const title = 'Seoul Pop-up Stores This Week | New Openings & Ongoing - POPUPMAP';
  const description =
    total > 0
      ? `${opening.length} pop-up stores opening this week in Seoul and ${ongoing.length} still running. Dates, locations and closing days at a glance.`
      : 'Pop-up stores opening this week in Seoul: dates, locations and closing days.';
  return {
    title,
    description,
    alternates: { canonical: '/en/this-week', languages: { en: '/en/this-week', ko: '/this-week' } },
    openGraph: { title, description, url: 'https://www.popupmap.app/en/this-week', type: 'website', locale: 'en_US' },
    robots: total > 0 ? undefined : { index: false, follow: true },
  };
}

export default async function ThisWeekEnPage() {
  const { opening, ongoing } = await load();

  return (
    <SeoPageShell
      locale="en"
      koHref="/this-week"
      eyebrow="THIS WEEK"
      title="Seoul pop-up stores this week"
      intro="New pop-up stores opening this week and the ones still running, in one place. Listings are translated from Korean sources and reviewed by our team. Please check the official page before you visit, as schedules can change."
    >
      {opening.length + ongoing.length === 0 && (
        <EmptyNotice>No pop-ups to show right now. Check the map for everything that is open.</EmptyNotice>
      )}
      <PopupSection title="Opening this week" count={opening.length}>
        {opening.map(p => <PopupLinkCard key={p.id} popup={p} locale="en" />)}
      </PopupSection>
      <PopupSection title="Now open (closing soonest first)" count={ongoing.length}>
        {ongoing.map(p => <PopupLinkCard key={p.id} popup={p} locale="en" />)}
      </PopupSection>
    </SeoPageShell>
  );
}
