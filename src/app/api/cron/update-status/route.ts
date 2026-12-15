import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { calculatePopupStatus } from '@/lib/status';
import { revalidatePublicPopupPages } from '@/lib/revalidate-public';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  try {
    const authHeader = req.headers.get('authorization');
    
    // Vercel Cron은 "Authorization: Bearer <CRON_SECRET>"을 보낸다.
    // CRON_SECRET이 비어 있으면 누구나 통과하지 않도록 반드시 설정을 요구한다 (STEP M-7)
    const token = authHeader?.replace('Bearer ', '');

    if (!process.env.CRON_SECRET || token !== process.env.CRON_SECRET) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const popups = await prisma.popup.findMany({
      select: {
        id: true,
        startDate: true,
        endDate: true,
        status: true,
      }
    });

    let checked = popups.length;
    let updated = 0;
    const changedIds: string[] = [];

    for (const popup of popups) {
      const newStatus = calculatePopupStatus(popup.startDate, popup.endDate);
      
      if (popup.status !== newStatus) {
        await prisma.popup.update({
          where: { id: popup.id },
          data: { status: newStatus }
        });
        updated++;
        changedIds.push(popup.id);
      }
    }

    if (updated > 0) {
      revalidatePublicPopupPages(changedIds);
    }

    return NextResponse.json({ checked, updated });
  } catch (error) {
    console.error('Cron job error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
