import { cache } from 'react';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import type { Metadata } from 'next';
import { prisma } from '@/lib/prisma';
import { TrackView } from '@/components/analytics/TrackView';
import { TrackedLink } from '@/components/analytics/TrackedLink';
import { CookieSettingsLink } from '@/components/analytics/CookieSettingsLink';
import { dDay } from '@/components/seo/PopupLinkCard';
import { buildEventJsonLd, serializeJsonLd } from '@/lib/json-ld';
import { categoryLabelOf, EN, formatDateRangeEn, isMissingTableError } from '@/lib/i18n';
import { todayKst } from '@/lib/kst';

// 영문 팝업 상세 (STEP M-10). 관리자가 검수해 공개한 영문 번역이 있는 팝업만 보여준다.
// 5분마다 재생성(ISR) — 한국어 상세와 같은 방식이다 (STEP M-7). 조회·원문 클릭 이벤트는 브라우저에서 보내므로 캐시와 무관하다.
export const revalidate = 300;

export function generateStaticParams() {
  return [];
}

// DB 오류는 일부러 삼키지 않는다(오류를 404로 바꾸면 그 404가 캐시된다). 번역 테이블이 아직 없을 때만 "없음"으로 본다.
const getPopupEn = cache(async (id: string) => {
  try {
    const popup = await prisma.popup.findUnique({
      where: { id },
      include: {
        brand: true,
        translations: { where: { locale: EN, reviewedAt: { not: null } }, take: 1 },
      },
    });
    if (!popup || popup.translations.length === 0) return null;
    return { popup, t: popup.translations[0] };
  } catch (error) {
    if (isMissingTableError(error)) return null;
    throw error;
  }
});

interface PageProps {
  params: { id: string };
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const data = await getPopupEn(params.id);
  if (!data) return { title: 'Pop-up not found | POPUPMAP', robots: { index: false } };

  const { popup, t } = data;
  const title = `${t.name} | Pop-up Store in Seoul - POPUPMAP`;
  const description =
    t.description || `${t.name} — dates, location and directions for this Seoul pop-up store on POPUPMAP.`;
  const imageUrl = popup.images.length > 0 ? popup.images[1] || popup.images[0] : '/og-image.png';

  return {
    title,
    description,
    alternates: {
      canonical: `/en/popup/${popup.id}`,
      languages: { en: `/en/popup/${popup.id}`, ko: `/popup/${popup.id}` },
    },
    openGraph: {
      title,
      description,
      images: [imageUrl],
      type: 'website',
      url: `https://www.popupmap.app/en/popup/${popup.id}`,
      locale: 'en_US',
    },
    twitter: { card: 'summary_large_image', title, description, images: [imageUrl] },
  };
}

export default async function PopupEnPage({ params }: PageProps) {
  const data = await getPopupEn(params.id);
  if (!data) notFound();

  const { popup, t } = data;
  const today = todayKst();
  const isEnded = popup.status === 'ended' || (popup.endDate ? popup.endDate.getTime() < today.getTime() : false);
  const badge = isEnded ? { text: 'END', className: 'bg-neutral-400 text-white' } : dDay(popup, today, 'en');
  const address = t.address || popup.address;
  const dateRange = formatDateRangeEn(popup.startDate, popup.endDate);

  const googleMapsUrl = `https://www.google.com/maps/search/?api=1&query=${popup.lat},${popup.lng}`;
  // 네이버지도는 한국어 주소로 검색해야 정확하다 (원문 주소 사용)
  const naverMapUrl = `https://map.naver.com/p/search/${encodeURIComponent(popup.address)}`;

  return (
    <div className="min-h-screen bg-paper text-ink flex flex-col items-center py-6 px-4 sm:py-10">
      <TrackView popupId={popup.id} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(
            buildEventJsonLd(
              { ...popup, name: t.name, description: t.description, address },
              { urlPrefix: '/en', inLanguage: 'en' },
            ),
          ),
        }}
      />

      <header className="w-full max-w-2xl mb-6 flex items-center justify-between gap-3">
        <Link
          href="/en/this-week"
          className="inline-flex items-center gap-2 font-display text-2xl tracking-tight text-ink hover:opacity-80 transition-opacity"
        >
          <span>POPUPMAP</span>
        </Link>
        <div className="flex items-center gap-2">
          <a
            href={`/popup/${popup.id}`}
            hrefLang="ko"
            className="text-xs font-bold px-3 py-2 border-2 border-ink bg-paper hover:bg-brandYellow transition-colors"
          >
            한국어
          </a>
          <Link
            href="/en/this-week"
            className="text-xs font-bold px-3 py-2 border-2 border-ink bg-card shadow-[2px_2px_0_theme(colors.ink)] active:translate-x-px active:translate-y-px active:shadow-none transition-all"
          >
            &larr; This week
          </Link>
        </div>
      </header>

      <main className="w-full max-w-2xl bg-card border-2 border-ink shadow-[6px_6px_0_theme(colors.ink)] flex flex-col overflow-hidden">
        {isEnded && (
          <div className="bg-neutral-200 border-b-2 border-ink px-4 py-3 text-center text-sm font-bold text-neutral-700">
            This pop-up store has ended.
          </div>
        )}

        {/* Hero Image — D-day 스텁이 아래로 걸쳐 나오므로 여기에 overflow-hidden 금지 (바깥 main 이 이미 클리핑) */}
        <div className="relative w-full h-[260px] sm:h-[340px] bg-neutral-200 border-b-2 border-ink shrink-0">
          {popup.images.length > 0 ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={popup.images[1] || popup.images[0]}
              alt={t.name}
              className={`w-full h-full object-cover ${isEnded ? 'grayscale opacity-75' : ''}`}
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-brandBlue to-brandRed" />
          )}
          <div
            className={`absolute -bottom-3.5 left-6 stub px-3.5 py-1.5 text-xs font-mono font-bold border-2 border-ink shadow-[2px_2px_0_theme(colors.ink)] ${badge.className}`}
          >
            {badge.text}
          </div>
        </div>

        <div className="p-6 pt-10 sm:p-8 sm:pt-12 flex-1 flex flex-col gap-6">
          {popup.isSponsored && (
            <div className="flex items-center gap-2 -mb-2 px-3 py-2 border-2 border-ink bg-ink text-white text-xs font-bold">
              <span className="px-1.5 py-0.5 bg-brandYellow text-ink font-mono">AD</span>
              <span>Sponsored · This pop-up is displayed in return for payment from an advertiser.</span>
            </div>
          )}
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <span className="text-xs font-bold px-2 py-0.5 border-2 border-ink bg-brandYellow">
                {categoryLabelOf(popup.category, 'en')}
              </span>
              {popup.isSponsored && (
                <span className="text-xs font-bold px-2 py-0.5 border-2 border-ink bg-ink text-brandYellow">
                  AD · Sponsored
                </span>
              )}
              {popup.brand?.isPartner && (
                <span className="text-xs font-bold px-2 py-0.5 border-2 border-ink bg-brandBlue text-white">
                  Official Partner
                </span>
              )}
              {popup.brand?.name && (
                <span className="text-xs font-bold px-2 py-0.5 border-2 border-ink bg-paper text-neutral-700">
                  {popup.brand.name}
                </span>
              )}
              {isEnded && (
                <span className="text-xs font-bold text-neutral-500 border-2 border-neutral-400 px-2 py-0.5 bg-neutral-100">
                  Ended
                </span>
              )}
            </div>

            <h1 className="font-display text-2xl sm:text-4xl tracking-tight leading-tight mb-4">{t.name}</h1>

            <div className="flex flex-col gap-2 pt-2 border-t-2 border-ink">
              <div className="flex items-start gap-2 text-sm font-bold text-neutral-700">
                <svg className="w-4 h-4 shrink-0 mt-0.5 text-brandRed" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                  <circle cx="12" cy="10" r="3" />
                </svg>
                <span>{address}</span>
              </div>
              <div className="flex items-center gap-2 text-sm font-mono font-bold text-brandBlue">
                <svg className="w-4 h-4 shrink-0 text-brandBlue" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                  <line x1="16" y1="2" x2="16" y2="6" />
                  <line x1="8" y1="2" x2="8" y2="6" />
                  <line x1="3" y1="10" x2="21" y2="10" />
                </svg>
                <span>{dateRange}</span>
              </div>
            </div>
          </div>

          {t.description && (
            <div className="border-t-2 border-ink pt-6">
              <h2 className="font-bold mb-3 text-sm text-neutral-500 uppercase tracking-wider">Details</h2>
              <p className="text-sm leading-relaxed whitespace-pre-wrap">{t.description}</p>
            </div>
          )}

          <p className="text-[11px] leading-relaxed text-neutral-500 border-t-2 border-ink pt-4">
            Translated from Korean sources and reviewed by our team. Schedules can change, so please check the official
            page before you visit.
          </p>
        </div>

        <div className="p-6 border-t-2 border-ink bg-paper flex flex-col gap-3">
          <div className="flex flex-col sm:flex-row gap-3">
            <a
              href={googleMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 py-3.5 px-4 bg-brandYellow text-ink text-center font-bold border-2 border-ink shadow-[4px_4px_0_theme(colors.ink)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-[2px_2px_0_theme(colors.ink)] transition-all"
            >
              Directions · Google Maps ↗
            </a>
            <a
              href={naverMapUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 py-3.5 px-4 bg-white text-ink text-center font-bold border-2 border-ink shadow-[4px_4px_0_theme(colors.ink)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-[2px_2px_0_theme(colors.ink)] transition-all"
            >
              Naver Map ↗
            </a>
          </div>
          <div className="flex flex-col sm:flex-row gap-3">
            <Link
              href={`/?highlight=${popup.id}`}
              className="flex-1 py-3 px-4 bg-white text-ink text-center text-sm font-bold border-2 border-ink hover:bg-brandYellow/30 transition-colors"
            >
              See it on the map (Korean UI)
            </Link>
            {popup.sourceUrl && (
              <TrackedLink
                popupId={popup.id}
                href={popup.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 py-3 px-4 bg-brandBlue text-white text-center text-sm font-bold border-2 border-ink shadow-[4px_4px_0_theme(colors.ink)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-[2px_2px_0_theme(colors.ink)] transition-all"
              >
                Official page (Korean) ↗
              </TrackedLink>
            )}
          </div>
        </div>
      </main>

      <footer className="w-full max-w-2xl mt-8 text-center text-xs text-neutral-500 font-mono">
        © 2026 POPUPMAP ·{' '}
        <Link href="/en/privacy" className="hover:underline">
          Privacy Policy
        </Link>{' '}
        · <CookieSettingsLink />
      </footer>
    </div>
  );
}
