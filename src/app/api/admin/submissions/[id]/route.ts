import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';
import { calculatePopupStatus } from '@/lib/status';
import { revalidatePublicPopupPages } from '@/lib/revalidate-public';
import { geocode } from '@/lib/geocode';
import { resolveBrandId } from '@/lib/brand';
import { isDateOnly, normalizeSponsoredUntil } from '@/lib/sponsor';

export const dynamic = 'force-dynamic';

const approveSchema = z.object({
  action: z.literal('approve'),
  editedData: z.object({
    name: z.string(),
    brand: z.string().optional(),
    description: z.string().optional(),
    category: z.enum(['FASHION', 'BEAUTY', 'FOOD', 'GOODS', 'EXHIBIT', 'ETC']),
    address: z.string(),
    startDate: z.string().transform((str) => new Date(str)),
    endDate: z.string().optional().transform((str) => str ? new Date(str) : undefined),
    sourceType: z.enum(['manual', 'user_submit', 'brand_official']).default('user_submit'),
    sourceUrl: z.string().min(1, '원문 링크는 필수입니다.'),
    images: z.array(z.string()).default([]),
    isSponsored: z.boolean().default(false),
    sponsoredUntil: z.string().nullish().refine((v) => !v || isDateOnly(v), { message: '스폰서 종료일 형식이 올바르지 않습니다.' }),
    isPartner: z.boolean().optional(),
  }),
});

const rejectSchema = z.object({
  action: z.literal('reject'),
});

const actionSchema = z.union([approveSchema, rejectSchema]);



export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const parsed = actionSchema.parse(body);

    const submission = await prisma.submission.findUnique({
      where: { id: params.id },
    });

    if (!submission) {
      return NextResponse.json({ error: '제보를 찾을 수 없습니다.' }, { status: 404 });
    }

    if (parsed.action === 'reject') {
      await prisma.submission.update({
        where: { id: params.id },
        data: { status: 'rejected' },
      });
      return NextResponse.json({ status: 'rejected' });
    }

    // action === 'approve'
    const { editedData } = parsed;

    // 지오코딩
    const coords = await geocode(editedData.address);
    if (!coords) {
      return NextResponse.json({ error: '주소의 위도/경도를 찾을 수 없습니다. 정확한 주소를 입력해주세요.' }, { status: 400 });
    }

    // Brand upsert — 승인 폼은 기존 파트너 상태를 모르므로 해제(false)는 반영하지 않는다.
    let brandId: string | null = null;
    if (editedData.brand) {
      brandId = await resolveBrandId(editedData.brand, editedData.isPartner, false);
    }

    // Popup 생성
    const status = calculatePopupStatus(editedData.startDate, editedData.endDate);

    const popup = await prisma.popup.create({
      data: {
        name: editedData.name,
        brandId,
        description: editedData.description,
        category: editedData.category,
        address: editedData.address,
        lat: coords.lat,
        lng: coords.lng,
        startDate: editedData.startDate,
        endDate: editedData.endDate,
        status: status,
        sourceType: editedData.sourceType,
        sourceUrl: editedData.sourceUrl,
        images: editedData.images,
        isSponsored: editedData.isSponsored,
        sponsoredUntil: normalizeSponsoredUntil(editedData.isSponsored, editedData.sponsoredUntil),
      },
    });

    // Submission 상태 업데이트
    await prisma.submission.update({
      where: { id: params.id },
      data: { status: 'approved' },
    });

    revalidatePublicPopupPages(popup.id);
    return NextResponse.json({ status: 'approved', popup });

  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: '입력값이 올바르지 않습니다.', details: error.errors }, { status: 400 });
    }
    console.error('PATCH /api/admin/submissions/[id] error:', error);
    return NextResponse.json({ error: '서버 오류가 발생했습니다.' }, { status: 500 });
  }
}
