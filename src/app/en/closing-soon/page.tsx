import type { Metadata } from 'next';
import { SeoPageShell, PopupSection, EmptyNotice } from '@/components/seo/SeoPageShell';
import { PopupLinkCard } from '@/components/seo/PopupLinkCard';
import { fetchLivePopupsEn, selectClosingSoon } from '@/lib/seo-popups';

// 영문판 랜딩 (STEP M-10). 5분마다 재생성(ISR).
export const revalidate = 300;

async function load() {
  return selectClosingSoon(await fetchLivePopupsEn());
}

export async function generateMetadata(): Promise<Metadata> {
  const popups = await load();
  const title = 'Seoul Pop-up Stores Closing Soon | Ending Within 7 Days - POPUPMAP';
  const description =
    popups.length > 0
      ? `${popups.length} pop-up stores in Seoul close within 7 days, listed by closing date. Check dates and locations before you miss them.`
      : 'Seoul pop-up stores that are about to close, listed by closing date.';
  return {
    title,
    description,
    alternates: { canonical: '/en/closing-soon', languages: { en: '/en/closing-soon', ko: '/closing-soon' } },
    openGraph: { title, description, url: 'https://www.popupmap.app/en/closing-soon', type: 'website', locale: 'en_US' },
    robots: popups.length > 0 ? undefined : { index: false, follow: true },
  };
}

export default async function ClosingSoonEnPage() {
  const popups = await load();

  return (
    <SeoPageShell
      locale="en"
      koHref="/closing-soon"
      eyebrow="CLOSING SOON"
      title="Pop-up stores closing soon"
      intro="Pop-ups ending within the next 7 days, soonest first. Listings are translated from Korean sources and reviewed by our team. Please check the official page before you visit."
    >
      {popups.length === 0 && (
        <EmptyNotice>Nothing is closing within 7 days. See what is open this week instead.</EmptyNotice>
      )}
      <PopupSection title="By closing date" count={popups.length}>
        {popups.map(p => <PopupLinkCard key={p.id} popup={p} locale="en" />)}
      </PopupSection>
    </SeoPageShell>
  );
}
