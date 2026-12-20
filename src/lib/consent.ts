// 쿠키 동의 (STEP M-11) — 클라이언트·서버 공용 상수/판정.
// GA4(쿠키 사용)는 영국·EU/EEA·스위스 방문자에게는 "동의 후에만" 로드한다. 그 밖의 지역은 기존처럼 바로 로드한다.
// (한국은 개인정보보호법상 쿠키 동의 배너 의무가 없다. 다른 국가의 개별 규제는 이 목록에 넣지 않았다.)

export const CONSENT_KEY = 'pm_consent'; // localStorage: 'granted' | 'denied'
export const GEO_CACHE_KEY = 'pm_consent_geo'; // localStorage: { required: boolean, ts: number } (24시간 캐시)
export const OPEN_CONSENT_EVENT = 'pm:open-consent'; // "쿠키 설정" 링크가 배너를 다시 여는 이벤트
export const GEO_CACHE_MS = 24 * 60 * 60 * 1000;

// EU 27개국 + EEA(아이슬란드·리히텐슈타인·노르웨이) + 영국 + 스위스
export const CONSENT_REQUIRED_COUNTRIES: ReadonlySet<string> = new Set([
  'AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'GR', 'HU', 'IE', 'IT', 'LV', 'LT', 'LU',
  'MT', 'NL', 'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE',
  'IS', 'LI', 'NO',
  'GB', 'CH',
]);

/**
 * 국가 코드(Vercel `x-vercel-ip-country`)로 동의가 필요한지 판정한다.
 * 국가를 알 수 없으면(헤더 없음·형식 이상·XX/T1) 동의가 필요하다고 본다 — 확실하지 않을 때는 쿠키를 심지 않는 쪽이 안전하다.
 */
export function isConsentRequiredCountry(country: string | null | undefined): boolean {
  const code = (country ?? '').trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(code) || code === 'XX' || code === 'T1') return true;
  return CONSENT_REQUIRED_COUNTRIES.has(code);
}
