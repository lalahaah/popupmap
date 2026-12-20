import type { Metadata } from 'next';
import ThisWeekEnPage, { generateMetadata as thisWeekMetadata } from './this-week/page';

// /en 은 영문 "이번 주" 랜딩과 같은 내용을 보여준다. 검색엔진에는 /en/this-week 를 대표 주소(canonical)로 알린다.
// (리다이렉트를 쓰면 SNS 링크의 ?utm_* 값이 사라지므로 같은 내용을 직접 렌더링한다 — STEP M-9 유입 추적 보호)
export const revalidate = 300;

export async function generateMetadata(): Promise<Metadata> {
  return thisWeekMetadata();
}

export default ThisWeekEnPage;
