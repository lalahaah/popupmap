import Link from 'next/link';
import React from 'react';
import { diffDays, formatMonthDay, todayKst } from '@/lib/kst';
import { categoryLabelOf, formatMonthDayEn, localePrefix, SHELL_COPY, type Locale } from '@/lib/i18n';
import type { SeoPopup } from '@/lib/seo-popups';

// 서버 렌더링 카드 (STEP M-6) — 검색엔진이 읽는 일반 <a> 링크로 상세 페이지에 연결한다.
// 스폰서 팝업은 표시광고 규정상 "AD 광고"를 반드시 표기한다 (순서는 올리지 않는다: 편집 페이지와 광고 분리).

// locale 기본값은 'ko' — 한국어 페이지의 출력은 그대로다 (영문판은 STEP M-10)
export function dDay(
  popup: { startDate: Date; endDate: Date | null },
  today: Date,
  locale: Locale = 'ko',
): { text: string; className: string } {
  if (popup.startDate.getTime() > today.getTime()) {
    const d = diffDays(today, popup.startDate);
    return { text: `OPEN D-${d}`, className: 'bg-brandBlue text-white' };
  }
  if (!popup.endDate) return { text: SHELL_COPY[locale].openEnded, className: '' };
  const left = diffDays(today, popup.endDate);
  if (left <= 3) return { text: left === 0 ? 'D-DAY' : `D-${left}`, className: 'bg-brandRed text-white' };
  return { text: `D-${left}`, className: '' };
}

export function PopupLinkCard({ popup, locale = 'ko' }: { popup: SeoPopup; locale?: Locale }) {
  const today = todayKst();
  const copy = SHELL_COPY[locale];
  const badge = dDay(popup, today, locale);
  const fmt = locale === 'en' ? formatMonthDayEn : formatMonthDay;
  const period = popup.endDate
    ? `${fmt(popup.startDate)} – ${fmt(popup.endDate)}`
    : `${fmt(popup.startDate)} ~ ${copy.openEndedPeriod}`;
  // 출처 이미지가 외부 URL이어도 안전하도록 http(s)만 사용
  const thumb = popup.images.find(src => /^https?:\/\//.test(src));

  return (
    <Link
      href={`${localePrefix(locale)}/popup/${popup.id}`}
      className="card-border bg-card p-3 flex gap-3 hover:-translate-x-[2px] hover:-translate-y-[2px] transition-transform"
    >
      <div className="relative w-20 h-20 shrink-0 bg-neutral-200 border-2 border-ink overflow-hidden">
        {thumb ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={thumb} alt={popup.name} loading="lazy" className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-brandBlue to-brandRed" />
        )}
        <span className={`absolute -top-1 -left-1 stub px-1.5 py-0.5 text-[10px] font-mono font-bold ${badge.className}`}>
          {badge.text}
        </span>
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] font-bold px-1.5 py-0.5 border border-ink bg-paper">{categoryLabelOf(popup.category, locale)}</span>
          {popup.isSponsored && (
            <span className="text-[10px] font-bold px-1.5 py-0.5 border border-ink bg-ink text-brandYellow" title={copy.adTitle}>
              {copy.ad}
            </span>
          )}
        </div>
        <h3 className="font-bold text-sm mt-1 truncate">{popup.name}</h3>
        <p className="text-xs font-mono text-neutral-600 mt-1">{period}</p>
        <p className="text-xs text-neutral-600 mt-0.5 truncate">{popup.address}</p>
      </div>
    </Link>
  );
}

