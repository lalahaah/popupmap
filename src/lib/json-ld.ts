import { toIsoDate } from '@/lib/kst';

// Event JSON-LD (STEP M-6) — 구글 검색의 이벤트 정보 노출용 구조화 데이터

interface EventSource {
  id: string;
  name: string;
  description: string | null;
  address: string;
  lat: number;
  lng: number;
  startDate: Date;
  endDate: Date | null;
  images: string[];
  brand?: { name: string } | null;
}

const SITE = 'https://www.popupmap.app';

/** 영문판(STEP M-10)은 이름·설명·주소를 번역본으로 바꿔 넘기고, urlPrefix='/en'·inLanguage='en'을 준다 */
export function buildEventJsonLd(popup: EventSource, opts: { urlPrefix?: string; inLanguage?: string } = {}) {
  const images = popup.images.filter(src => /^https?:\/\//.test(src));

  return {
    '@context': 'https://schema.org',
    '@type': 'Event',
    name: popup.name,
    ...(popup.description ? { description: popup.description } : {}),
    startDate: toIsoDate(popup.startDate),
    ...(popup.endDate ? { endDate: toIsoDate(popup.endDate) } : {}),
    eventStatus: 'https://schema.org/EventScheduled',
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    location: {
      '@type': 'Place',
      // 팝업에는 별도 장소명이 없어 주소를 장소명으로 쓴다 (구글은 name+address를 요구)
      name: popup.address,
      address: {
        '@type': 'PostalAddress',
        streetAddress: popup.address,
        addressCountry: 'KR',
      },
      geo: { '@type': 'GeoCoordinates', latitude: popup.lat, longitude: popup.lng },
    },
    ...(images.length > 0 ? { image: images } : {}),
    ...(popup.brand?.name ? { organizer: { '@type': 'Organization', name: popup.brand.name } } : {}),
    url: `${SITE}${opts.urlPrefix ?? ''}/popup/${popup.id}`,
    ...(opts.inLanguage ? { inLanguage: opts.inLanguage } : {}),
  };
}

/**
 * <script type="application/ld+json"> 안에 넣을 문자열.
 * 팝업 이름·설명은 누구나 제보할 수 있는 값이므로 `</script>` 등으로 태그가 깨지지 않게 `<`를 이스케이프한다.
 */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(new RegExp(String.fromCharCode(0x2028), 'g'), '\\u2028')
    .replace(new RegExp(String.fromCharCode(0x2029), 'g'), '\\u2029');
}
