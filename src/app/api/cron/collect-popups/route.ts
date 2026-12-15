import { NextResponse } from 'next/server';
import { runCollector } from '@/lib/collector/run';
import { isCollectorEnabled } from '@/lib/collector/config';

export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';
export const maxDuration = 120;

export async function GET(req: Request) {
  try {
    const authHeader = req.headers.get('authorization');
    const token = authHeader?.replace('Bearer ', '');

    if (!process.env.CRON_SECRET || token !== process.env.CRON_SECRET) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // 기본 OFF (STEP M-1). 오류가 아니라 정상 응답이라 크론이 실패로 표시되지 않는다.
    if (!isCollectorEnabled()) {
      return NextResponse.json({
        skipped: 'disabled',
        detail: 'Google 검색 그라운딩 수집기는 꺼져 있습니다. 약관 확인 후 COLLECTOR_ENABLED=1 로 켜세요.',
      });
    }

    if (!process.env.GEMINI_API_KEY) {
      return NextResponse.json({ error: 'GEMINI_API_KEY missing' }, { status: 500 });
    }

    const { searchParams } = new URL(req.url);
    const dryRun = searchParams.get('dryRun') === '1';

    const result = await runCollector({ dryRun });
    return NextResponse.json(result);
  } catch (error: any) {
    console.error('Collect popups cron error:', error);
    let errorMessage = error?.message || 'Internal Server Error';
    if (process.env.GEMINI_API_KEY) {
      errorMessage = errorMessage.replaceAll(process.env.GEMINI_API_KEY, '[REDACTED]');
    }
    if (process.env.CRON_SECRET) {
      errorMessage = errorMessage.replaceAll(process.env.CRON_SECRET, '[REDACTED]');
    }
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}
