import { NextResponse } from 'next/server';
import { z } from 'zod';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

const patchSchema = z.object({
  status: z.enum(['new', 'contacted', 'closed']).optional(),
  adminMemo: z.string().trim().max(2000).nullable().optional(),
});

// 브랜드 문의 상태/메모 수정 (STEP M-5)
export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const data = patchSchema.parse(await req.json());
    const updated = await prisma.brandInquiry.update({
      where: { id: params.id },
      data: {
        ...(data.status !== undefined ? { status: data.status } : {}),
        ...(data.adminMemo !== undefined ? { adminMemo: data.adminMemo || null } : {}),
      },
      select: { id: true, status: true, adminMemo: true },
    });

    return NextResponse.json({ success: true, inquiry: updated });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: '입력값이 올바르지 않습니다.' }, { status: 400 });
    }
    if ((error as { code?: string })?.code === 'P2025') {
      return NextResponse.json({ error: 'Not Found' }, { status: 404 });
    }
    console.error('PATCH /api/admin/inquiries/[id] error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

// 개인정보 삭제 요청 대응용 (개인정보처리방침: 삭제 요청 시 지체 없이 파기)
export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await prisma.brandInquiry.delete({ where: { id: params.id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    if ((error as { code?: string })?.code === 'P2025') {
      return NextResponse.json({ error: 'Not Found' }, { status: 404 });
    }
    console.error('DELETE /api/admin/inquiries/[id] error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
