import { NextResponse } from 'next/server';
import { z } from 'zod';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { generateReportToken } from '@/lib/report';

export const dynamic = 'force-dynamic';

const createSchema = z.object({ popupId: z.string().min(1).max(100) });

// 브랜드 공유용 성과 리포트 링크 생성 (STEP M-8). 관리자만.
export async function POST(req: Request) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { popupId } = createSchema.parse(await req.json());
    const popup = await prisma.popup.findUnique({ where: { id: popupId }, select: { id: true } });
    if (!popup) {
      return NextResponse.json({ error: '팝업을 찾을 수 없습니다.' }, { status: 404 });
    }

    const link = await prisma.reportLink.create({
      data: { token: generateReportToken(), popupId },
      select: { id: true, token: true, popupId: true, createdAt: true },
    });
    return NextResponse.json({ success: true, link }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: '입력값이 올바르지 않습니다.' }, { status: 400 });
    }
    console.error('POST /api/admin/reports error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
