import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

// 링크 폐기 (STEP M-8): 폐기된 링크는 즉시 404. 되살리지 않고 새 링크를 만든다.
export async function PATCH(_req: Request, { params }: { params: { id: string } }) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const existing = await prisma.reportLink.findUnique({ where: { id: params.id }, select: { revokedAt: true } });
    if (!existing) {
      return NextResponse.json({ error: 'Not Found' }, { status: 404 });
    }
    const link = await prisma.reportLink.update({
      where: { id: params.id },
      data: { revokedAt: existing.revokedAt ?? new Date() },
      select: { id: true, revokedAt: true },
    });
    return NextResponse.json({ success: true, link });
  } catch (error) {
    console.error('PATCH /api/admin/reports/[id] error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

// 링크 기록 삭제
export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    await prisma.reportLink.delete({ where: { id: params.id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    if ((error as { code?: string })?.code === 'P2025') {
      return NextResponse.json({ error: 'Not Found' }, { status: 404 });
    }
    console.error('DELETE /api/admin/reports/[id] error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
