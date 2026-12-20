import type { Metadata } from 'next';
import { SeoPageShell, PopupSection, EmptyNotice } from '@/components/seo/SeoPageShell';
import { PopupLinkCard } from '@/components/seo/PopupLinkCard';
import { fetchLivePopups, fetchLivePopupsEnSafe, selectClosingSoon } from '@/lib/seo-popups';

// 5분마다 재생성(ISR) — 요청마다 DB를 읽지 않고 CDN이 캐시한다 (STEP M-7). "오늘" 기준(KST)은 최대 5분 늦게 반영된다.
export const revalidate = 300;

async function load() {
  return selectClosingSoon(await fetchLivePopups());
}

export async function generateMetadata(): Promise<Metadata> {
  const popups = await load();
  // 영문 랜딩에 내용이 있을 때만 hreflang을 알린다 (STEP M-10)
  const hasEn = selectClosingSoon(await fetchLivePopupsEnSafe()).length > 0;
  const title = '마감 임박 팝업스토어 | 7일 안에 끝나는 팝업 - 팝업맵';
  const description =
    popups.length > 0
      ? `7일 안에 마감되는 팝업스토어 ${popups.length}곳을 마감일 순서로 모았습니다. 놓치기 전에 일정과 위치를 확인하세요.`
      : '곧 마감되는 팝업스토어를 마감일 순서로 확인하세요.';
  return {
    title,
    description,
    alternates: { canonical: '/closing-soon', ...(hasEn ? { languages: { ko: '/closing-soon', en: '/en/closing-soon' } } : {}) },
    openGraph: { title, description, url: 'https://www.popupmap.app/closing-soon', type: 'website' },
    robots: popups.length > 0 ? undefined : { index: false, follow: true },
  };
}

export default async function ClosingSoonPage() {
  const popups = await load();

  return (
    <SeoPageShell
      eyebrow="CLOSING SOON"
      title="마감 임박 팝업스토어"
      intro="오늘부터 7일 안에 끝나는 팝업입니다. 마감일이 가까운 순서로 보여드려요."
    >
      {popups.length === 0 && (
        <EmptyNotice>7일 안에 마감되는 팝업이 없습니다. 이번 주 팝업을 확인해보세요.</EmptyNotice>
      )}
      <PopupSection title="마감일 순" count={popups.length}>
        {popups.map(p => <PopupLinkCard key={p.id} popup={p} />)}
      </PopupSection>
    </SeoPageShell>
  );
}
