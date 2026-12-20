// 지역별 랜딩 페이지(/area/[slug]) 정의 (STEP M-6)
// 팝업에는 "지역" 필드가 없으므로 중심 좌표 + 반경(km)으로 소속을 판정한다.
// 새 지역 추가: 아래 배열에 한 줄 추가하면 페이지·sitemap에 자동 반영된다.
// 팝업이 0건인 지역은 noindex + sitemap 제외(빈 페이지가 검색에 노출되지 않도록).

export interface Area {
  slug: string;
  name: string;
  lat: number;
  lng: number;
  radiusKm: number;
  /** 한 줄 소개 — 사실만 적는다 (검색 노출 문구) */
  blurb: string;
  /** 영문판(STEP M-10) 지역명·소개 */
  nameEn: string;
  blurbEn: string;
}

export const AREAS: Area[] = [
  { slug: 'seongsu', name: '성수', lat: 37.5446, lng: 127.0557, radiusKm: 1.5, blurb: '성동구 성수동 일대(연무장길·성수이로 주변)', nameEn: 'Seongsu', blurbEn: 'Seongsu-dong, Seongdong-gu (around Yeonmujang-gil and Seongsu-iro)' },
  { slug: 'hongdae', name: '홍대', lat: 37.5563, lng: 126.9236, radiusKm: 1.5, blurb: '마포구 홍대입구·양화로 일대', nameEn: 'Hongdae', blurbEn: 'Hongik Univ. Station and Yanghwa-ro area, Mapo-gu' },
  { slug: 'yeouido', name: '여의도', lat: 37.5259, lng: 126.9285, radiusKm: 1.5, blurb: '영등포구 여의도(더현대 서울·여의도한강공원 포함)', nameEn: 'Yeouido', blurbEn: 'Yeouido, Yeongdeungpo-gu (including The Hyundai Seoul and Yeouido Hangang Park)' },
  { slug: 'yongsan', name: '용산', lat: 37.5298, lng: 126.9648, radiusKm: 1.5, blurb: '용산구 한강대로 일대(아이파크몰 포함)', nameEn: 'Yongsan', blurbEn: 'Hangang-daero area, Yongsan-gu (including I\'PARK Mall)' },
  { slug: 'hannam', name: '한남·이태원', lat: 37.5345, lng: 127.0, radiusKm: 1.5, blurb: '용산구 한남동·이태원동 일대', nameEn: 'Hannam & Itaewon', blurbEn: 'Hannam-dong and Itaewon-dong, Yongsan-gu' },
  { slug: 'gangnam', name: '강남', lat: 37.4979, lng: 127.0276, radiusKm: 2, blurb: '강남역·역삼·선릉 일대', nameEn: 'Gangnam', blurbEn: 'Gangnam Station, Yeoksam and Seolleung area' },
  { slug: 'apgujeong', name: '압구정·청담', lat: 37.5273, lng: 127.0386, radiusKm: 1.5, blurb: '압구정로데오·청담 일대', nameEn: 'Apgujeong & Cheongdam', blurbEn: 'Apgujeong Rodeo and Cheongdam area, Gangnam-gu' },
  { slug: 'jamsil', name: '잠실', lat: 37.5133, lng: 127.1001, radiusKm: 2, blurb: '송파구 잠실 롯데월드몰·석촌호수 일대', nameEn: 'Jamsil', blurbEn: 'Lotte World Mall and Seokchon Lake area, Songpa-gu' },
];

export function getArea(slug: string): Area | undefined {
  return AREAS.find(a => a.slug === slug);
}
