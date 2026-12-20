'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

export default function AdminNav({ reviewCount = 0, inquiryCount = 0, recheckCount = 0, translateCount = 0 }: { reviewCount?: number; inquiryCount?: number; recheckCount?: number; translateCount?: number }) {
  const pathname = usePathname();

  const links = [
    { href: '/admin/submissions', label: '등록 대기 (Submissions)' },
    { href: '/admin/popups', label: '전체 팝업 관리 (Popups)' },
    { href: '/admin/import', label: '공식 일정 가져오기 (Import)' },
    { href: '/admin/rechecks', label: '재검증 (Rechecks)' },
    { href: '/admin/translations', label: '영문 번역 (Translations)' },
    { href: '/admin/inquiries', label: '브랜드 문의 (Inquiries)' },
    { href: '/admin/stats', label: '통계 (Stats)' },
    { href: '/admin/reports', label: '브랜드 리포트 (Reports)' },
  ];

  return (
    <div className="bg-ink text-white p-4 flex flex-wrap gap-x-4 gap-y-2 font-bold shadow-md">
      {links.map(link => (
        <Link 
          key={link.href} 
          href={link.href}
          className={`px-4 py-2 rounded ${pathname.startsWith(link.href) ? 'bg-brandBlue text-white' : 'hover:bg-neutral-800'}`}
        >
          {link.label}
          {link.href === '/admin/popups' && reviewCount > 0 && (
            <span className="ml-2 px-1.5 py-0.5 bg-brandRed text-white text-xs rounded">
              검수 {reviewCount}
            </span>
          )}
          {link.href === '/admin/rechecks' && recheckCount > 0 && (
            <span className="ml-2 px-1.5 py-0.5 bg-brandRed text-white text-xs rounded">
              확인 {recheckCount}
            </span>
          )}
          {link.href === '/admin/translations' && translateCount > 0 && (
            <span className="ml-2 px-1.5 py-0.5 bg-brandRed text-white text-xs rounded">
              번역 {translateCount}
            </span>
          )}
          {link.href === '/admin/inquiries' && inquiryCount > 0 && (
            <span className="ml-2 px-1.5 py-0.5 bg-brandRed text-white text-xs rounded">
              신규 {inquiryCount}
            </span>
          )}
        </Link>
      ))}
    </div>
  );
}
