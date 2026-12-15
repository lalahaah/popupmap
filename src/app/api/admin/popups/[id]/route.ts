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

const updateSchema = z.object({
  name: z.string(),
  brand: z.string().optional(),
  description: z.string().optional(),
  category: z.enum(['FASHION', 'BEAUTY', 'FOOD', 'GOODS', 'EXHIBIT', 'ETC']),
  address: z.string(),
  startDate: z.string().transform((str) => new Date(str)),
  endDate: z.string().optional().transform((str) => str ? new Date(str) : undefined),
  sourceType: z.enum(['manual', 'user_submit', 'brand_official']).default('manual'),
  sourceUrl: z.string().optional(),
  images: z.array(z.string()).default([]),
  isSponsored: z.boolean().default(false),
  // 스폰서 종료일 "YYYY-MM-DD"(한국시간, 그 날 끝까지 광고). 비우면 무기한 (STEP M-9)
  sponsoredUntil: z.string().nullish().refine((v) => !v || isDateOnly(v), { message: '스폰서 종료일 형식이 올바르지 않습니다.' }),
  isPartner: z.boolean().optional(),
});

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const parsedData = updateSchema.parse(body);

    const existingPopup = await prisma.popup.findUnique({
      where: { id: params.id },
    });

    if (!existingPopup) {
      return NextResponse.json({ error: 'Popup not found' }, { status: 404 });
    }

    let lat = existingPopup.lat;
    let lng = existingPopup.lng;

    if (existingPopup.address !== parsedData.address) {
      const coords = await geocode(parsedData.address);
      if (!coords) {
        return NextResponse.json({ error: '주소의 위도/경도를 찾을 수 없습니다. 정확한 주소를 입력해주세요.' }, { status: 400 });
      }
      lat = coords.lat;
      lng = coords.lng;
    }

    // 브랜드명이 그대로면 폼의 파트너 값이 현재 DB 기준이므로 해제까지 반영한다.
    // 다른 브랜드로 바꾼 경우엔 그 브랜드의 기존 파트너 상태를 지우지 않도록 승격만 허용한다.
    let brandId: string | null = null;
    if (parsedData.brand) {
      const currentBrand = existingPopup.brandId
        ? await prisma.brand.findUnique({ where: { id: existingPopup.brandId }, select: { name: true } })
        : null;
      const sameBrand = currentBrand?.name === parsedData.brand;
      brandId = await resolveBrandId(parsedData.brand, parsedData.isPartner, sameBrand);
    }

    const status = calculatePopupStatus(parsedData.startDate, parsedData.endDate);

    const updatedPopup = await prisma.popup.update({
      where: { id: params.id },
      data: {
        name: parsedData.name,
        brandId,
        description: parsedData.description,
        category: parsedData.category,
        address: parsedData.address,
        lat,
        lng,
        startDate: parsedData.startDate,
        endDate: parsedData.endDate,
        status,
        sourceType: parsedData.sourceType,
        sourceUrl: parsedData.sourceUrl,
        images: parsedData.images,
        isSponsored: parsedData.isSponsored,
        sponsoredUntil: normalizeSponsoredUntil(parsedData.isSponsored, parsedData.sponsoredUntil),
      },
      include: {
        brand: true,
      },
    });

    // 자동 게시된 팝업을 관리자가 직접 수정했다면 검수 완료로 간주 (STEP M-2)
    // 테이블 미생성 등으로 실패해도 수정 자체는 성공시킨다.
    try {
      await prisma.autoPublication.updateMany({
        where: { popupId: params.id, reviewedAt: null },
        data: { reviewedAt: new Date() },
      });
    } catch (e) {
      console.error('AutoPublication review mark failed (migration 적용 여부 확인):', e);
    }

    revalidatePublicPopupPages(params.id);
    return NextResponse.json(updatedPopup);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Invalid data', details: error.errors }, { status: 400 });
    }
    console.error('PATCH /api/admin/popups/[id] error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

export async function DELETE(req: Request, { params }: { params: { id: string } }) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // 자동 게시된 팝업을 삭제하는 경우: 다음 자동수집에서 같은 팝업이 되살아나지 않도록
    // 'rejected' 제보(tombstone)를 남긴다. (수집기의 중복 판정이 최근 120일 제보 이력을 참조)
    let isAutoPublished = false;
    try {
      isAutoPublished = !!(await prisma.autoPublication.findUnique({
        where: { popupId: params.id },
        select: { popupId: true },
      }));
    } catch {
      // 테이블 미생성 환경에서는 일반 삭제로 진행
    }

    if (isAutoPublished) {
      const popup = await prisma.popup.findUnique({
        where: { id: params.id },
        include: { brand: true },
      });
      if (popup) {
        await prisma.$transaction([
          prisma.submission.create({
            data: {
              status: 'rejected',
              submitterContact: 'auto-collector:deleted',
              popupData: {
                name: popup.name,
                brand: popup.brand?.name ?? null,
                category: popup.category,
                address: popup.address,
                startDate: popup.startDate.toISOString().slice(0, 10),
                endDate: popup.endDate ? popup.endDate.toISOString().slice(0, 10) : null,
                sourceUrl: popup.sourceUrl,
                tombstone: true,
              },
            },
          }),
          prisma.popup.delete({ where: { id: params.id } }),
        ]);
        revalidatePublicPopupPages(params.id);
        return NextResponse.json({ success: true, tombstone: true });
      }
    }

    await prisma.popup.delete({
      where: { id: params.id },
    });

    revalidatePublicPopupPages(params.id);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('DELETE /api/admin/popups/[id] error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
