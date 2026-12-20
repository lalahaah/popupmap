import { NextResponse } from 'next/server';
import { isConsentRequiredCountry } from '@/lib/consent';

// 쿠키 동의가 필요한 지역(영국·EU/EEA·스위스)의 방문자인지 알려준다 (STEP M-11).
// 국가 코드 자체는 돌려주지 않고 true/false만 돌려준다. 방문자마다 달라지므로 캐시하지 않는다.
// (루트 레이아웃에서 요청 헤더를 읽으면 모든 ISR 페이지가 동적으로 바뀌므로, 클라이언트가 이 API를 한 번 호출한다.)
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const required = isConsentRequiredCountry(req.headers.get('x-vercel-ip-country'));
  return NextResponse.json({ required }, { headers: { 'Cache-Control': 'private, no-store' } });
}
