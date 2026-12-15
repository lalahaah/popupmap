import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

// 자동 게시된 팝업을 "검수 완료" 처리한다 (STEP M-2 사후검수)
export async function POST(_req: Request, { params }: { params: { id: string } }) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const reviewedAt = new Date();
    const result = await prisma.autoPublication.updateMany({
      where: { popupId: params.id, reviewedAt: null },
      data: { reviewedAt },
    });

    return NextResponse.json({ success: true, updated: result.count, reviewedAt });
  } catch (error) {
    console.error('POST /api/admin/popups/[id]/review error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
