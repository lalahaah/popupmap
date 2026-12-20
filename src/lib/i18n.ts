// 해외향 영문판 공통 도우미 (STEP M-10)
// 한국어 페이지는 기존 코드 그대로 두고, 공용 컴포넌트(SeoPageShell·PopupLinkCard)만 locale을 받는다.

export type Locale = 'ko' | 'en';

/** PopupTranslation.locale 값 */
export const EN = 'en';

/** PopupTranslation 테이블이 아직 없는 DB(마이그레이션 전)인지 판별 — 이때 영문판은 "내용 없음"으로 처리한다 */
export function isMissingTableError(error: unknown): boolean {
  const code = (error as { code?: string } | null)?.code;
  return code === 'P2021' || code === 'P2022';
}

/** 한국어는 접두어 없음, 영어는 /en */
export function localePrefix(locale: Locale): string {
  return locale === 'en' ? '/en' : '';
}

const CATEGORY_LABELS: Record<Locale, Record<string, string>> = {
  ko: { FASHION: '패션', BEAUTY: '뷰티', FOOD: 'F&B', GOODS: '굿즈', EXHIBIT: '전시', ETC: '기타' },
  en: { FASHION: 'Fashion', BEAUTY: 'Beauty', FOOD: 'F&B', GOODS: 'Goods', EXHIBIT: 'Exhibition', ETC: 'Other' },
};

export function categoryLabelOf(value: string, locale: Locale): string {
  return CATEGORY_LABELS[locale][value] ?? CATEGORY_LABELS[locale].ETC;
}

const MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "Jan 5" (저장된 UTC 자정 날짜 기준) */
export function formatMonthDayEn(date: Date): string {
  return `${MONTHS_EN[date.getUTCMonth()]} ${date.getUTCDate()}`;
}

/** "Jan 5 – Jan 18, 2027" / 연도가 다르면 양쪽에 연도 / 종료일 없으면 "Jan 5, 2027 – open-ended" */
export function formatDateRangeEn(start: Date, end: Date | null): string {
  const sy = start.getUTCFullYear();
  if (!end) return `${formatMonthDayEn(start)}, ${sy} – open-ended`;
  const ey = end.getUTCFullYear();
  if (sy === ey) return `${formatMonthDayEn(start)} – ${formatMonthDayEn(end)}, ${ey}`;
  return `${formatMonthDayEn(start)}, ${sy} – ${formatMonthDayEn(end)}, ${ey}`;
}

/** 공용 컴포넌트(랜딩 틀·카드)에서 쓰는 문구 */
export const SHELL_COPY = {
  ko: {
    back: '← 지도로 돌아가기',
    openMap: '지도에서 보기',
    navLabel: '팝업 모아보기',
    thisWeek: '이번 주 팝업',
    closingSoon: '마감 임박',
    footerCopy: '© 2026 주식회사 루시퍼 · hello@popupmap.app',
    forBrands: '광고·제휴 문의',
    privacy: '개인정보처리방침',
    terms: '이용약관',
    ad: 'AD 광고',
    adTitle: '광고',
    openEnded: '상시',
    openEndedPeriod: '상시',
  },
  en: {
    back: '← Back to map',
    openMap: 'Open the map (Korean)',
    navLabel: 'Browse pop-ups',
    thisWeek: 'This week',
    closingSoon: 'Closing soon',
    footerCopy: '© 2026 POPUPMAP · hello@popupmap.app',
    forBrands: 'Advertise / partner with us (Korean)',
    privacy: 'Privacy Policy',
    terms: '',
    ad: 'AD · Sponsored',
    adTitle: 'Sponsored',
    openEnded: 'OPEN',
    openEndedPeriod: 'open-ended',
  },
} as const;
