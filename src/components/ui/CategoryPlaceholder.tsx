import React from 'react';

/**
 * 이미지가 없는 팝업의 기본 이미지 (STEP M-4.1)
 * 카테고리별 토큰 배경색 + 굵은 외곽선 아이콘(인라인 SVG, 외부 파일/네트워크 없음).
 * 부모 요소(고정 크기)를 꽉 채운다. 장식용이므로 스크린리더에서는 숨긴다.
 * 서버/클라이언트 컴포넌트 양쪽에서 사용 가능 (훅 없음).
 */

type Look = { bg: string; shape: string; icon: React.ReactNode };

// stroke/fill은 Tailwind 토큰 클래스(ink/paper/brandYellow)로 지정
const ICONS: Record<string, React.ReactNode> = {
  // 티셔츠
  FASHION: <path d="M20 10 8 18l6 10 6-4v30h24V24l6 4 6-10-12-8c-2 5-6 7-12 7s-10-2-12-7Z" />,
  // 립스틱
  BEAUTY: (
    <>
      <path d="M27 26V16l10-8v18Z" />
      <rect x="25" y="26" width="14" height="10" />
      <rect x="22" y="36" width="20" height="18" />
    </>
  ),
  // 컵
  FOOD: (
    <>
      <path d="M14 22h30v18c0 8-6 14-15 14S14 48 14 40Z" />
      <path d="M44 28h4c4 0 4 12 0 12h-4" />
      <path d="M22 8v8M30 8v8M38 8v8" />
    </>
  ),
  // 선물상자
  GOODS: (
    <>
      <rect x="10" y="26" width="44" height="28" />
      <rect x="8" y="18" width="48" height="10" />
      <rect x="28" y="18" width="8" height="36" />
      <path d="M32 18c-6-12-16-8-10 0ZM32 18c6-12 16-8 10 0Z" />
    </>
  ),
  // 액자
  EXHIBIT: (
    <>
      <rect x="8" y="12" width="48" height="40" />
      <rect x="15" y="19" width="34" height="26" />
      <path d="m15 45 11-12 8 8 6-6 9 10" />
      <circle cx="39" cy="27" r="3" />
    </>
  ),
  // 별 (기타)
  ETC: <path d="m32 8 7 16 17 2-13 11 4 17-15-9-15 9 4-17L8 26l17-2Z" />,
};

const LOOKS: Record<string, { bg: string; shape: string }> = {
  FASHION: { bg: 'bg-brandBlue', shape: 'fill-paper stroke-ink' },
  BEAUTY: { bg: 'bg-brandRed', shape: 'fill-paper stroke-ink' },
  FOOD: { bg: 'bg-brandYellow', shape: 'fill-paper stroke-ink' },
  GOODS: { bg: 'bg-brandBlue', shape: 'fill-brandYellow stroke-ink' },
  EXHIBIT: { bg: 'bg-brandRed', shape: 'fill-brandYellow stroke-ink' },
  ETC: { bg: 'bg-ink', shape: 'fill-brandYellow stroke-paper' },
};

export function CategoryPlaceholder({ category, className = '' }: { category: string; className?: string }) {
  const key = ICONS[category] ? category : 'ETC';
  const look = LOOKS[key];
  return (
    <div
      aria-hidden="true"
      data-placeholder={key}
      className={`w-full h-full flex items-center justify-center ${look.bg} ${className}`}
    >
      <svg
        viewBox="0 0 64 64"
        className={`w-1/2 h-1/2 max-w-[9rem] max-h-[9rem] ${look.shape}`}
        strokeWidth="3"
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        {ICONS[key]}
      </svg>
    </div>
  );
}
