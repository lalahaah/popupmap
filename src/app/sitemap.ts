import { MetadataRoute } from 'next';
import { prisma } from '@/lib/prisma';
import { AREAS } from '@/lib/areas';
import { todayKst } from '@/lib/kst';
import { fetchLivePopups, fetchLivePopupsEnSafe, selectArea, selectClosingSoon, selectThisWeek } from '@/lib/seo-popups';
import { EN } from '@/lib/i18n';

// 1시간마다 재생성(ISR) — 크롤러가 몰려도 DB를 매번 읽지 않는다 (STEP M-7)
export const revalidate = 3600;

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

  // 영문판(STEP M-10): 공개된 영문 번역이 있는 팝업과, 내용이 있는 영문 랜딩만 넣는다 (번역 테이블이 없으면 건너뜀)
  const enEntries: MetadataRoute.Sitemap = [];
  try {
    const liveEn = await fetchLivePopupsEnSafe();
    const weekEn = selectThisWeek(liveEn, today);
    if (weekEn.opening.length + weekEn.ongoing.length > 0) {
      enEntries.push({ url: `${baseUrl}/en/this-week`, lastModified: new Date(), changeFrequency: 'daily', priority: 0.9 });
    }
    if (selectClosingSoon(liveEn, today).length > 0) {
      enEntries.push({ url: `${baseUrl}/en/closing-soon`, lastModified: new Date(), changeFrequency: 'daily', priority: 0.9 });
    }
    for (const area of AREAS) {
      const { ongoing, upcoming } = selectArea(liveEn, area, today);
      if (ongoing.length + upcoming.length > 0) {
        enEntries.push({ url: `${baseUrl}/en/area/${area.slug}`, lastModified: new Date(), changeFrequency: 'daily', priority: 0.8 });
      }
    }
    const translated = await prisma.popupTranslation.findMany({
      where: { locale: EN, reviewedAt: { not: null } },
      select: { popupId: true, updatedAt: true, popup: { select: { status: true, endDate: true } } },
    });
    for (const t of translated) {
      const isEnded = t.popup.status === 'ended' || (t.popup.endDate ? t.popup.endDate < today : false);
      enEntries.push({
        url: `${baseUrl}/en/popup/${t.popupId}`,
        lastModified: t.updatedAt,
        changeFrequency: isEnded ? 'monthly' : 'daily',
        priority: isEnded ? 0.3 : 0.7,
      });
    }
  } catch (error) {
    // 번역 테이블이 아직 없으면(마이그레이션 전) 영문 항목만 빠진다
    console.error('[sitemap] Failed to generate English entries:', error);
  }

  return [
    {
      url: baseUrl,
      lastModified: new Date(),
      changeFrequency: 'hourly',
      priority: 1.0,
    },
    ...landingEntries,
    ...enEntries,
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
