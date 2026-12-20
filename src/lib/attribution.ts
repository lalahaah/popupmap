/**
 * 유입 출처(UTM / 레퍼러) 정규화 — 클라이언트·서버 공용 순수 함수.
 *
 * 개인정보 미저장 원칙: 저장하는 것은 "광고·게시글 구분용 라벨"뿐이다.
 * 레퍼러 URL 전체나 호스트명은 저장하지 않고 아래 고정 라벨로만 바꿔 저장한다.
 */

export const ATTR_MAX_LEN = 40;

/**
 * UTM 값 정규화: 소문자, [a-z0-9_-]만 허용(그 외 문자열은 `_`로 치환), 최대 40자.
 * 서버에서도 반드시 다시 호출한다(클라이언트 값은 신뢰하지 않음). 비면 null.
 */
export function sanitizeAttr(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const s = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, ATTR_MAX_LEN);
  return s || null;
}

const REFERRER_LABELS: Array<[RegExp, string]> = [
  [/(^|\.)(x\.com|twitter\.com|t\.co)$/, 'x'],
  [/(^|\.)tiktok\.com$/, 'tiktok'],
  [/(^|\.)instagram\.com$/, 'instagram'],
  [/(^|\.)(facebook\.com|fb\.com)$/, 'facebook'],
  [/(^|\.)threads\.(net|com)$/, 'threads'],
  [/(^|\.)(youtube\.com|youtu\.be)$/, 'youtube'],
  [/(^|\.)naver\.com$/, 'naver'],
  [/(^|\.)(daum\.net|kakao\.com)$/, 'kakao'],
  [/(^|\.)google\.[a-z.]+$/, 'google'],
];

/**
 * UTM이 없는 유입(다른 사람이 X에 링크를 올린 경우 등)을 레퍼러 호스트로 분류.
 * 알려진 곳이 아니면 'referral', 사이트 내부 이동이면 null.
 */
export function sourceFromReferrer(referrer: string, ownHost: string): string | null {
  if (!referrer) return null;
  let host: string;
  try {
    host = new URL(referrer).hostname.toLowerCase();
  } catch {
    return null;
  }
  if (!host || host === ownHost.toLowerCase()) return null;
  for (const [re, label] of REFERRER_LABELS) {
    if (re.test(host)) return label;
  }
  return 'referral';
}
