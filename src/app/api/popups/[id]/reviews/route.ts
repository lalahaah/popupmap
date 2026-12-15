import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';

export const dynamic = 'force-dynamic';

const reviewSchema = z.object({
  nickname: z.string().min(1, '닉네임을 입력해주세요.').max(20, '닉네임은 20자 이내로 입력해주세요.'),
  rating: z.number().int().min(1).max(5),
  comment: z.string().min(1, '리뷰 내용을 입력해주세요.').max(300, '리뷰는 300자 이내로 입력해주세요.'),
});

// 서버리스에서도 동작하는 DB 기반 제한 (STEP M-7). 예전 메모리 방식은 인스턴스마다 따로 세서 사실상 무효였다.
// IP는 저장하지 않으므로(개인정보 최소 수집) 사람별이 아니라 "팝업별·전체" 기준 상한이다.
// 사람(IP)별 제한이 필요하면 Vercel Firewall 속도 제한 규칙을 함께 쓴다.
const MAX_PER_POPUP_PER_HOUR = 20;
const MAX_TOTAL_PER_HOUR = 100;

export async function GET(req: Request, { params }: { params: { id: string } }) {
  try {
    const reviews = await prisma.review.findMany({
      where: { popupId: params.id },
      orderBy: { createdAt: 'desc' },
    });
    return NextResponse.json(reviews);
  } catch (error) {
    console.error('Fetch Reviews Error:', error);
    return NextResponse.json({ error: '리뷰를 불러오는 중 오류가 발생했습니다.' }, { status: 500 });
  }
}

export async function POST(req: Request, { params }: { params: { id: string } }) {
  try {
    const body = await req.json();
    const data = reviewSchema.parse(body);

    const since = new Date(Date.now() - 60 * 60 * 1000);
    const [popupCount, totalCount] = await Promise.all([
      prisma.review.count({ where: { popupId: params.id, createdAt: { gte: since } } }),
      prisma.review.count({ where: { createdAt: { gte: since } } }),
    ]);
    if (popupCount >= MAX_PER_POPUP_PER_HOUR || totalCount >= MAX_TOTAL_PER_HOUR) {
      return NextResponse.json(
        { error: '리뷰가 일시적으로 많아 등록이 지연되고 있습니다. 잠시 후 다시 시도해주세요.' },
        { status: 429 },
      );
    }

    const review = await prisma.review.create({
      data: {
        popupId: params.id,
        nickname: data.nickname,
        rating: data.rating,
        comment: data.comment,
      },
    });

    return NextResponse.json(review);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: '입력값이 올바르지 않습니다.', details: error.errors }, { status: 400 });
    }
    console.error('Review Create Error:', error);
    return NextResponse.json({ error: '리뷰 작성 중 오류가 발생했습니다.' }, { status: 500 });
  }
}
