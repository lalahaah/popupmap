import Link from 'next/link';
import React from 'react';
import { AREAS } from '@/lib/areas';

// 랜딩 페이지 공통 틀 (STEP M-6): 제목·소개·내부 링크(크롤러가 다른 랜딩을 발견하도록)·지도 CTA
export function SeoPageShell({
  eyebrow,
  title,
  intro,
  children,
}: {
  eyebrow: string;
  title: string;
  intro: React.ReactNode;
  children: React.ReactNode;
}) {
  const navLinks = [
    { href: '/this-week', label: '이번 주 팝업' },
    { href: '/closing-soon', label: '마감 임박' },
    ...AREAS.map(a => ({ href: `/area/${a.slug}`, label: a.name })),
  ];

  return (
    <div className="min-h-screen bg-paper text-ink p-6 sm:p-10 flex justify-center">
      <div className="w-full max-w-3xl">
        <div className="mb-8 flex items-center justify-between gap-4">
          <Link href="/" className="text-brandBlue font-bold hover:underline">
            &larr; 지도로 돌아가기
          </Link>
          <Link
            href="/"
            className="px-4 py-2 bg-brandRed text-white text-sm font-bold border-2 border-ink shadow-[2px_2px_0_theme(colors.ink)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all"
          >
            지도에서 보기
          </Link>
        </div>

        <header className="mb-6">
          <p className="font-mono text-xs font-bold text-brandRed mb-2">{eyebrow}</p>
          <h1 className="font-display text-3xl sm:text-4xl leading-tight mb-3">{title}</h1>
          <p className="text-sm font-sans leading-relaxed text-neutral-700">{intro}</p>
        </header>

        <nav aria-label="팝업 모아보기" className="mb-8 flex flex-wrap gap-2">
          {navLinks.map(l => (
            <Link
              key={l.href}
              href={l.href}
              className="px-3 py-1.5 text-xs font-bold border-2 border-ink bg-white hover:bg-brandYellow transition-colors"
            >
              {l.label}
            </Link>
          ))}
        </nav>

        <main>{children}</main>

        <footer className="mt-12 pt-6 border-t-2 border-ink text-center text-[11px] text-neutral-500 font-sans">
          <p>© 2026 주식회사 루시퍼 · hello@popupmap.app</p>
          <p className="mt-1">
            <Link href="/for-brands" className="hover:underline font-bold">광고·제휴 문의</Link>
            {' · '}
            <Link href="/privacy" className="hover:underline">개인정보처리방침</Link>
            {' · '}
            <Link href="/terms" className="hover:underline">이용약관</Link>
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
