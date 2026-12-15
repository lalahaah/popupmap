import { NextResponse } from 'next/server';
import { runRecheck } from '@/lib/recheck/run';

export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';
export const maxDuration = 120;

// 진행 중·예정 팝업의 출처 페이지 재검증 (STEP M-3). 주 2회 실행, 팝업당 5일 이내 재검사는 건너뜀.
// ?dryRun=1 : DB에 쓰지 않고 결과만 확인 / ?limit=N : 1회 최대 검사 수(최대 100)
export async function GET(req: Request) {
  try {
    const authHeader = req.headers.get('authorization');
    const token = authHeader?.replace('Bearer ', '');

    // CRON_SECRET이 비어 있으면 누구나 통과하지 않도록 반드시 설정을 요구한다
    if (!process.env.CRON_SECRET || token !== process.env.CRON_SECRET) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const dryRun = searchParams.get('dryRun') === '1';
    const limitParam = Number(searchParams.get('limit'));
    const limit = Number.isFinite(limitParam) && limitParam > 0 ? limitParam : undefined;

    const result = await runRecheck({ dryRun, limit });
    return NextResponse.json(result);
  } catch (error: any) {
    console.error('Recheck popups cron error:', error);
    let message: string = error?.message || 'Internal Server Error';
    if (process.env.CRON_SECRET) message = message.replaceAll(process.env.CRON_SECRET, '[REDACTED]');
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
