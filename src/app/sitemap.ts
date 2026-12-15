import { MetadataRoute } from 'next';
import { prisma } from '@/lib/prisma';
import { AREAS } from '@/lib/areas';
import { todayKst } from '@/lib/kst';
import { fetchLivePopups, selectArea, selectClosingSoon, selectThisWeek } from '@/lib/seo-popups';

// 랜딩이 매번 최신이어야 하므로 요청 시 생성 (캐시 최적화는 STEP M-7)
export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = 'https://www.popupmap.app';
  const today = todayKst();

  let popupEntries: MetadataRoute.Sitemap = [];
  try {
    const popups = await prisma.popup.findMany({
      select: {
        id: true,
        updatedAt: true,
        status: true,
        endDate: true,
      },
    });

    popupEntries = popups.map((popup) => {
      // 종료된 팝업은 페이지는 유지하되 우선순위를 낮춘다 (진행 중·예정 팝업이 크롤링 우선)
      const isEnded = popup.status === 'ended' || (popup.endDate ? popup.endDate < today : false);
      return {
        url: `${baseUrl}/popup/${popup.id}`,
        lastModified: popup.updatedAt,
        changeFrequency: isEnded ? ('monthly' as const) : ('daily' as const),
        priority: isEnded ? 0.3 : 0.8,
      };
    });
  } catch (error) {
    console.error('[sitemap] Failed to generate dynamic sitemap entries from Prisma:', error);
  }

  // 내용이 있는 랜딩만 sitemap에 넣는다 (내용 없는 페이지는 noindex이므로 일치시킴)
  const landingEntries: MetadataRoute.Sitemap = [];
  try {
    const live = await fetchLivePopups();
    const week = selectThisWeek(live, today);
    if (week.opening.length + week.ongoing.length > 0) {
      landingEntries.push({ url: `${baseUrl}/this-week`, lastModified: new Date(), changeFrequency: 'daily', priority: 0.9 });
    }
    if (selectClosingSoon(live, today).length > 0) {
      landingEntries.push({ url: `${baseUrl}/closing-soon`, lastModified: new Date(), changeFrequency: 'daily', priority: 0.9 });
    }
    for (const area of AREAS) {
      const { ongoing, upcoming } = selectArea(live, area, today);
      if (ongoing.length + upcoming.length > 0) {
        landingEntries.push({ url: `${baseUrl}/area/${area.slug}`, lastModified: new Date(), changeFrequency: 'daily', priority: 0.8 });
      }
    }
  } catch (error) {
    console.error('[sitemap] Failed to generate landing entries:', error);
  }

  return [
    {
      url: baseUrl,
      lastModified: new Date(),
      changeFrequency: 'hourly',
      priority: 1.0,
    },
    ...landingEntries,
    {
      url: `${baseUrl}/for-brands`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.5,
    },
    {
      url: `${baseUrl}/privacy`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.3,
    },
    {
      url: `${baseUrl}/terms`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.3,
    },
    ...popupEntries,
  ];
}
