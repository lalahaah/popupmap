import Link from 'next/link';
import React from 'react';
import { AREAS } from '@/lib/areas';
import { localePrefix, SHELL_COPY, type Locale } from '@/lib/i18n';
import { CookieSettingsLink } from '@/components/analytics/CookieSettingsLink';

// 랜딩 페이지 공통 틀 (STEP M-6): 제목·소개·내부 링크(크롤러가 다른 랜딩을 발견하도록)·지도 CTA
export function SeoPageShell({
  eyebrow,
  title,
  intro,
  children,
  locale = 'ko',
  koHref,
}: {
  eyebrow: string;
  title: string;
  intro: React.ReactNode;
  children: React.ReactNode;
  /** 기본 'ko' — 한국어 페이지의 출력은 그대로다 (영문판은 STEP M-10) */
  locale?: Locale;
  /** 영문 페이지에서 "한국어" 전환 링크가 가리킬 주소 */
  koHref?: string;
}) {
  const copy = SHELL_COPY[locale];
  const prefix = localePrefix(locale);
  const navLinks = [
    { href: `${prefix}/this-week`, label: copy.thisWeek },
    { href: `${prefix}/closing-soon`, label: copy.closingSoon },
    ...AREAS.map(a => ({ href: `${prefix}/area/${a.slug}`, label: locale === 'en' ? a.nameEn : a.name })),
  ];

  return (
    <div className="min-h-screen bg-paper text-ink p-6 sm:p-10 flex justify-center">
      <div className="w-full max-w-3xl">
        <div className="mb-8 flex items-center justify-between gap-4">
          <Link href="/" className="text-brandBlue font-bold hover:underline">
            {copy.back}
          </Link>
          <Link
            href="/"
            className="px-4 py-2 bg-brandRed text-white text-sm font-bold border-2 border-ink shadow-[2px_2px_0_theme(colors.ink)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all"
          >
            {copy.openMap}
          </Link>
        </div>

        <header className="mb-6">
          <p className="font-mono text-xs font-bold text-brandRed mb-2">{eyebrow}</p>
          <h1 className="font-display text-3xl sm:text-4xl leading-tight mb-3">{title}</h1>
          <p className="text-sm font-sans leading-relaxed text-neutral-700">{intro}</p>
        </header>

        <nav aria-label={copy.navLabel} className="mb-8 flex flex-wrap gap-2">
          {navLinks.map(l => (
            <Link
              key={l.href}
              href={l.href}
              className="px-3 py-1.5 text-xs font-bold border-2 border-ink bg-white hover:bg-brandYellow transition-colors"
            >
              {l.label}
            </Link>
          ))}
          {locale === 'en' && koHref && (
            <a
              href={koHref}
              hrefLang="ko"
              className="ml-auto px-3 py-1.5 text-xs font-bold border-2 border-ink bg-paper hover:bg-brandYellow transition-colors"
            >
              한국어
            </a>
          )}
        </nav>

        <main>{children}</main>

        <footer className="mt-12 pt-6 border-t-2 border-ink text-center text-[11px] text-neutral-500 font-sans">
          <p>{copy.footerCopy}</p>
          <p className="mt-1">
            <Link href="/for-brands" className="hover:underline font-bold">{copy.forBrands}</Link>
            {' · '}
            <Link href={`${prefix}/privacy`} className="hover:underline">{copy.privacy}</Link>
            {locale === 'ko' && (
              <>
                {' · '}
                <Link href="/terms" className="hover:underline">{copy.terms}</Link>
              </>
            )}
            {locale === 'en' && (
              <>
                {' · '}
                <CookieSettingsLink />
              </>
            )}
          </p>
        </footer>
      </div>
    </div>
  );
}

export function PopupSection({ title, count, children }: { title: string; count: number; children: React.ReactNode }) {
  if (count === 0) return null;
  return (
    <section className="mb-10" aria-label={title}>
      <h2 className="font-display text-xl mb-4">
        {title} <span className="font-mono text-sm text-neutral-500">{count}</span>
      </h2>
      <div className="grid gap-4">{children}</div>
    </section>
  );
}

export function EmptyNotice({ children }: { children: React.ReactNode }) {
  return <div className="p-8 bg-white border-2 border-ink text-center font-bold text-sm">{children}</div>;
}
