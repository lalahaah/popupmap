import { NextResponse } from 'next/server';
import { z } from 'zod';
import { auth } from '@/lib/auth';
import { BOT_UA_RE } from '@/lib/report';
import { IMPRESSION_SURFACES, MAX_IMPRESSION_IDS, recordImpressions } from '@/lib/impressions';

export const dynamic = 'force-dynamic';

// 목록·지도 노출수 집계 (STEP M-9). 브라우저가 "화면에 보인 팝업 ID 묶음"을 보낸다.
// 개인정보 미저장 원칙: IP/UA/식별자를 DB에 남기지 않는다. 봇·관리자는 집계하지 않는다.
const MAX_BODY_BYTES = 8 * 1024;

const bodySchema = z.object({
  surface: z.enum(IMPRESSION_SURFACES),
  ids: z.array(z.string().min(1).max(64)).min(1).max(MAX_IMPRESSION_IDS),
});

export async function POST(req: Request) {
  try {
    // 봇/크롤러/링크 미리보기: UA는 판정에만 쓰고 저장하지 않는다 (이벤트 수집 API와 같은 기준)
    const ua = req.headers.get('user-agent') || '';
    if (!ua || BOT_UA_RE.test(ua)) {
      return new NextResponse(null, { status: 204 });
    }

    const raw = await req.text();
    if (raw.length > MAX_BODY_BYTES) {
      return NextResponse.json({ error: 'Payload too large' }, { status: 413 });
    }
    let json: unknown = null;
    try {
      json = JSON.parse(raw);
    } catch {
      // 아래 검증에서 400 처리
    }
    const parsed = bodySchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid impression payload' }, { status: 400 });
    }

    // 로그인한 관리자(본인 확인·테스트 접속)는 광고 성과에 섞이지 않도록 제외
    const session = await auth();
    if (session?.user) {
      return new NextResponse(null, { status: 204 });
    }

    await recordImpressions(parsed.data.surface, parsed.data.ids);
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    console.error('POST /api/impressions error (migration 적용 여부 확인):', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
