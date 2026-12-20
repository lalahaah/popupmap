import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';
import { sanitizeAttr } from '@/lib/attribution';

export const dynamic = 'force-dynamic';

// 개인정보 미저장 원칙: IP/UA/식별자를 DB에 남기지 않는다.
// (popupId, type, createdAt + 광고·게시글 구분용 유입 라벨 source/campaign만)
// source/campaign은 잘못된 값이 와도 요청을 실패시키지 않고 무시(null)한다.
const eventSchema = z.object({
  type: z.enum(['view', 'outbound', 'share']),
  source: z.unknown().optional(),
  campaign: z.unknown().optional(),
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
    // 클라이언트 값은 신뢰하지 않고 서버에서 다시 정규화
    const source = sanitizeAttr(parsed.data.source);
    const campaign = sanitizeAttr(parsed.data.campaign);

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
    // select: { id }로 RETURNING을 id만 받아, source/campaign 컬럼이 아직 없는 DB에서도
    // 출처 없는 이벤트는 그대로 저장된다. (null은 undefined로 넘겨 INSERT 컬럼에서 제외)
    try {
      await prisma.popupEvent.create({
        data: { popupId: params.id, type, source: source ?? undefined, campaign: campaign ?? undefined },
        select: { id: true },
      });
    } catch (e) {
      if (source || campaign) {
        // 마이그레이션(20261218000000) 전 배포 대비: 출처 없이 이벤트만이라도 기록
        try {
          await prisma.popupEvent.create({ data: { popupId: params.id, type }, select: { id: true } });
          console.error('PopupEvent source/campaign 컬럼 없음 — 출처 없이 저장함 (migration 적용 확인):', e);
        } catch (e2) {
          console.error('PopupEvent insert failed (migration 적용 여부 확인):', e2);
        }
      } else {
        console.error('PopupEvent insert failed (migration 적용 여부 확인):', e);
      }
    }

    return new NextResponse(null, { status: 204 });
  } catch (error) {
    console.error('POST /api/popups/[id]/events error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
