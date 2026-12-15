import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';

export const dynamic = 'force-dynamic';

const submissionSchema = z.object({
  name: z.string().min(1, '이름을 입력해주세요.'),
  address: z.string().min(1, '주소를 입력해주세요.'),
  category: z.enum(['FASHION', 'BEAUTY', 'FOOD', 'GOODS', 'EXHIBIT', 'ETC']),
  startDate: z.string().min(1, '시작일을 입력해주세요.'),
  endDate: z.string().nullable().optional(),
  submitterContact: z.string().nullable().optional(),
  sourceUrl: z.union([z.string().url('올바른 URL 형식이 아닙니다.'), z.literal('')]).nullable().optional(),
});

// 서버리스에서도 동작하는 DB 기반 제한 (STEP M-7). 예전 메모리 방식은 인스턴스마다 따로 세서 사실상 무효였다.
// IP는 저장하지 않는다(개인정보 최소 수집, M-5와 같은 방침) → 사람별이 아니라 "전체" 기준 상한이다.
// 사람(IP)별 제한이 필요하면 Vercel Firewall 속도 제한 규칙을 함께 쓴다.
const MAX_PER_HOUR = 30;      // 최근 1시간 전체 제보 상한
const MAX_PENDING = 300;      // 승인 대기 건이 이 이상 쌓이면 접수 보류(관리자 큐 폭주 방지)

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const data = submissionSchema.parse(body);

    const [lastHour, pending] = await Promise.all([
      prisma.submission.count({ where: { createdAt: { gte: new Date(Date.now() - 60 * 60 * 1000) } } }),
      prisma.submission.count({ where: { status: 'pending' } }),
    ]);
    if (lastHour >= MAX_PER_HOUR || pending >= MAX_PENDING) {
      return NextResponse.json(
        { error: '제보가 일시적으로 많아 접수가 지연되고 있습니다. 잠시 후 다시 시도해주세요.' },
        { status: 429 },
      );
    }

    const submission = await prisma.submission.create({
      data: {
        popupData: {
          name: data.name,
          address: data.address,
          category: data.category,
          startDate: data.startDate,
          endDate: data.endDate || null,
          sourceUrl: data.sourceUrl || null,
        },
        submitterContact: data.submitterContact || null,
        status: 'pending',
      },
    });

    return NextResponse.json({ status: 'pending', id: submission.id });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: '입력값이 올바르지 않습니다.', details: error.errors }, { status: 400 });
    }
    console.error('Submission Error:', error);
    return NextResponse.json({ error: '제보 처리 중 오류가 발생했습니다.' }, { status: 500 });
  }
}
