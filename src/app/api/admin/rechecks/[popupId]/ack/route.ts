import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

// 재검증 알림 "확인 완료" (STEP M-3): 현재 사유를 확인 처리 → 같은 사유로는 다시 알리지 않는다.
// 새로운 사유가 생기면 다음 검사에서 다시 알림 큐에 오른다.
export async function POST(_req: Request, { params }: { params: { popupId: string } }) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const row = await prisma.popupRecheck.findUnique({ where: { popupId: params.popupId } });
    if (!row) {
      return NextResponse.json({ error: 'Not Found' }, { status: 404 });
    }

    await prisma.popupRecheck.update({
      where: { popupId: params.popupId },
      data: { ackedReasons: row.reasons, needsReview: false },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('POST /api/admin/rechecks/[popupId]/ack error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
