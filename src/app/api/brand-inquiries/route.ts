import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

// 문의 관심 항목 (STEP M-5). 화면 라벨은 src/lib/brand-inquiry.ts
const INTERESTS = ['sponsor', 'partner', 'operation', 'etc'] as const;

// 서버리스에서도 동작하는 DB 기반 제한 (IP는 저장하지 않는다 — 개인정보 최소 수집)
const MAX_PER_EMAIL_PER_DAY = 3;
const MAX_TOTAL_PER_HOUR = 30;

const text = (max: number) => z.string().trim().max(max);

const inquirySchema = z.object({
  brandName: text(80).min(1, '브랜드(회사)명을 입력해주세요.'),
  contactName: text(40).min(1, '담당자명을 입력해주세요.'),
  contactEmail: text(120).email('올바른 이메일 형식이 아닙니다.'),
  contactPhone: text(30).optional().nullable(),
  interests: z.array(z.enum(INTERESTS)).min(1, '관심 있는 항목을 하나 이상 선택해주세요.').max(INTERESTS.length),
  desiredArea: text(100).optional().nullable(),
  desiredPeriod: text(100).optional().nullable(),
  message: text(2000).optional().nullable(),
  consent: z.literal(true, { errorMap: () => ({ message: '개인정보 수집·이용에 동의해주세요.' }) }),
  // 봇 차단용 숨김 입력칸 (사람은 비워둔다)
  website: z.string().optional().nullable(),
});

const emptyToNull = (v?: string | null) => (v && v.length > 0 ? v : null);

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const data = inquirySchema.parse(body);

    // 봇이 숨김칸을 채우면 저장하지 않고 성공처럼 응답 (재시도 유도 방지)
    if (data.website && data.website.trim().length > 0) {
      return NextResponse.json({ status: 'received' });
    }

    const now = Date.now();
    const email = data.contactEmail.toLowerCase();

    const [sameEmail, total] = await Promise.all([
      prisma.brandInquiry.count({
        where: { contactEmail: email, createdAt: { gte: new Date(now - 24 * 60 * 60 * 1000) } },
      }),
      prisma.brandInquiry.count({
        where: { createdAt: { gte: new Date(now - 60 * 60 * 1000) } },
      }),
    ]);

    if (sameEmail >= MAX_PER_EMAIL_PER_DAY) {
      return NextResponse.json(
        { error: '같은 이메일로 하루에 접수할 수 있는 문의 횟수를 초과했습니다. 이미 접수된 문의를 확인 중이니 조금만 기다려주세요.' },
        { status: 429 },
      );
    }
    if (total >= MAX_TOTAL_PER_HOUR) {
      return NextResponse.json(
        { error: '문의가 일시적으로 많아 접수가 지연되고 있습니다. 잠시 후 다시 시도해주세요.' },
        { status: 429 },
      );
    }

    const inquiry = await prisma.brandInquiry.create({
      data: {
        brandName: data.brandName,
        contactName: data.contactName,
        contactEmail: email,
        contactPhone: emptyToNull(data.contactPhone),
        interests: Array.from(new Set(data.interests)),
        desiredArea: emptyToNull(data.desiredArea),
        desiredPeriod: emptyToNull(data.desiredPeriod),
        message: emptyToNull(data.message),
        consentAt: new Date(),
      },
      select: { id: true },
    });

    return NextResponse.json({ status: 'received', id: inquiry.id });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: error.errors[0]?.message || '입력값이 올바르지 않습니다.', details: error.errors },
        { status: 400 },
      );
    }
    console.error('BrandInquiry Error:', error);
    return NextResponse.json({ error: '문의 접수 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.' }, { status: 500 });
  }
}
