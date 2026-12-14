import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';

export const dynamic = 'force-dynamic';

// 개인정보 미저장 원칙: IP/UA/식별자를 DB에 남기지 않는다. (popupId, type, createdAt만)
const eventSchema = z.object({
  type: z.enum(['view', 'outbound', 'share']),
});

const BOT_UA = /bot|crawl|spider|slurp|headless|lighthouse|preview|facebookexternalhit/i;

export async function POST(req: Request, { params }: { params: { id: string } }) {
  try {
    // 봇/크롤러는 집계에서 제외 (UA는 판정에만 쓰고 저장하지 않음)
    const ua = req.headers.get('user-agent') || '';
    if (!ua || BOT_UA.test(ua)) {
      return new NextResponse(null, { status: 204 });
    }

    const body = await req.json().catch(() => null);
    const parsed = eventSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid event type' }, { status: 400 });
    }
    const { type } = parsed.data;

    // 존재하지 않는 팝업이면 404 (view는 update가 P2025로 실패, 나머지는 사전 확인)
    if (type === 'view') {
      try {
        await prisma.popup.update({
          where: { id: params.id },
          data: { viewCount: { increment: 1 } },
          select: { id: true },
        });
      } catch (e: any) {
        if (e?.code === 'P2025') {
          return NextResponse.json({ error: 'Not found' }, { status: 404 });
        }
        throw e;
      }
    } else {
      const exists = await prisma.popup.findUnique({
        where: { id: params.id },
        select: { id: true },
      });
      if (!exists) {
        return NextResponse.json({ error: 'Not found' }, { status: 404 });
      }
    }

    // 이벤트 로그: migration 미적용 등으로 실패해도 viewCount 집계/사용자 경험은 영향 없도록 격리
    try {
      await prisma.popupEvent.create({
        data: { popupId: params.id, type },
      });
    } catch (e) {
      console.error('PopupEvent insert failed (migration 적용 여부 확인):', e);
    }

    return new NextResponse(null, { status: 204 });
  } catch (error) {
    console.error('POST /api/popups/[id]/events error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
