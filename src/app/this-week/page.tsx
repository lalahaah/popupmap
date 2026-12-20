import type { Metadata } from 'next';
import { SeoPageShell, PopupSection, EmptyNotice } from '@/components/seo/SeoPageShell';
import { PopupLinkCard } from '@/components/seo/PopupLinkCard';
import { fetchLivePopups, fetchLivePopupsEnSafe, selectThisWeek } from '@/lib/seo-popups';

// 5분마다 재생성(ISR) — 요청마다 DB를 읽지 않고 CDN이 캐시한다 (STEP M-7). "오늘" 기준(KST)은 최대 5분 늦게 반영된다.
export const revalidate = 300;

async function load() {
  return selectThisWeek(await fetchLivePopups());
}

export async function generateMetadata(): Promise<Metadata> {
  const { opening, ongoing } = await load();
  const total = opening.length + ongoing.length;
  // 영문 랜딩에 내용이 있을 때만 hreflang을 알린다 (STEP M-10)
  const en = selectThisWeek(await fetchLivePopupsEnSafe());
  const hasEn = en.opening.length + en.ongoing.length > 0;
  const title = '이번 주 팝업스토어 | 오픈·진행 중 일정 모아보기 - 팝업맵';
  const description =
    total > 0
      ? `이번 주 새로 오픈하는 팝업 ${opening.length}곳과 진행 중인 팝업 ${ongoing.length}곳의 일정·위치·마감일을 한눈에 확인하세요.`
      : '이번 주 오픈하는 팝업스토어와 진행 중인 팝업 일정을 팝업맵에서 확인하세요.';
  return {
    title,
    description,
    alternates: { canonical: '/this-week', ...(hasEn ? { languages: { ko: '/this-week', en: '/en/this-week' } } : {}) },
    openGraph: { title, description, url: 'https://www.popupmap.app/this-week', type: 'website' },
    robots: total > 0 ? undefined : { index: false, follow: true },
  };
}

export default async function ThisWeekPage() {
  const { opening, ongoing } = await load();

  return (
    <SeoPageShell
      eyebrow="THIS WEEK"
      title="이번 주 팝업스토어"
      intro="이번 주 새로 문을 여는 팝업과 지금 진행 중인 팝업을 한곳에 모았습니다. 마감이 가까운 순서로 보여드려요."
    >
      {opening.length + ongoing.length === 0 && (
        <EmptyNotice>지금 표시할 팝업이 없습니다. 지도에서 전체 팝업을 확인해보세요.</EmptyNotice>
      )}
      <PopupSection title="이번 주 오픈" count={opening.length}>
        {opening.map(p => <PopupLinkCard key={p.id} popup={p} />)}
      </PopupSection>
      <PopupSection title="진행 중인 팝업 (마감 임박순)" count={ongoing.length}>
        {ongoing.map(p => <PopupLinkCard key={p.id} popup={p} />)}
      </PopupSection>
    </SeoPageShell>
  );
}
