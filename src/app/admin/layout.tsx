import React from 'react';
import AdminNav from '@/components/AdminNav';
import { auth } from '@/lib/auth';
import Link from 'next/link';
import { prisma } from '@/lib/prisma';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();

  let reviewCount = 0;
  let inquiryCount = 0;
  let recheckCount = 0;
  let translateCount = 0;
  if (session?.user) {
    try {
      reviewCount = await prisma.autoPublication.count({ where: { reviewedAt: null } });
    } catch {
      // AutoPublication 마이그레이션 전에는 0으로 표시
    }
    try {
      inquiryCount = await prisma.brandInquiry.count({ where: { status: 'new' } });
    } catch {
      // BrandInquiry 마이그레이션 전에는 0으로 표시
    }
    try {
      recheckCount = await prisma.popupRecheck.count({ where: { needsReview: true } });
    } catch {
      // PopupRecheck 마이그레이션 전에는 0으로 표시
    }
    try {
      // 진행·예정 팝업 중 아직 영문판에 공개되지 않은 건수 (STEP M-10)
      translateCount = await prisma.popup.count({
        where: {
          status: { not: 'ended' },
          translations: { none: { locale: 'en', reviewedAt: { not: null } } },
        },
      });
    } catch {
      // PopupTranslation 마이그레이션 전에는 0으로 표시
    }
  }

  return (
    <div className="min-h-screen flex flex-col">
      {session?.user && <AdminNav reviewCount={reviewCount} inquiryCount={inquiryCount} recheckCount={recheckCount} translateCount={translateCount} />}
      <div className="flex-1">
        {children}
      </div>
      <footer className="py-6 border-t-2 border-ink text-center text-xs text-neutral-500 font-sans bg-paper">
        <p>© 2026 주식회사 루시퍼 · hello@popupmap.app</p>
        <p className="mt-2">
          <Link href="/privacy" className="hover:underline">개인정보처리방침</Link>
          {" · "}
          <Link href="/terms" className="hover:underline">이용약관</Link>
        </p>
      </footer>
    </div>
  );
}
