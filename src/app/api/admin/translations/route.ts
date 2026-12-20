import { NextResponse } from 'next/server';
import { z } from 'zod';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import {
  EN,
  isMissingTableError,
  sourceHashOf,
  translatePopupToEnglish,
  translationFieldsSchema,
} from '@/lib/translation';
import { revalidatePublicPopupPages } from '@/lib/revalidate-public';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// 팝업 영문 번역 관리 (STEP M-10). 관리자 전용.
//  action "draft": AI가 영문 초안을 만들어 저장한다 (비공개). 이미 공개된 번역이면 초안으로 덮어쓰고 비공개로 되돌린다.
//  action "save" : 관리자가 고친 값을 저장한다. publish=true면 검수 완료 → 영문판에 공개, false면 비공개 초안.

const draftSchema = z.object({ action: z.literal('draft'), popupId: z.string().min(1) });
const saveSchema = translationFieldsSchema.extend({
  action: z.literal('save'),
  popupId: z.string().min(1),
  publish: z.boolean(),
});

function serialize(t: { name: string; description: string | null; address: string | null; reviewedAt: Date | null }) {
  return { name: t.name, description: t.description ?? '', address: t.address ?? '', published: !!t.reviewedAt };
}

export async function POST(req: Request) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json().catch(() => null);

    if (body?.action === 'draft') {
      const { popupId } = draftSchema.parse(body);
      const popup = await prisma.popup.findUnique({
        where: { id: popupId },
        select: { name: true, description: true, address: true, category: true },
      });
      if (!popup) return NextResponse.json({ error: '팝업을 찾을 수 없습니다.' }, { status: 404 });

      let draft;
      try {
        draft = await translatePopupToEnglish(popup);
      } catch (e: any) {
        console.error('translations draft failed:', e);
        return NextResponse.json({ error: e?.message || 'AI 번역에 실패했습니다.' }, { status: 502 });
      }

      const data = {
        name: draft.name,
        description: draft.description,
        address: draft.address,
        reviewedAt: null,
        sourceHash: sourceHashOf(popup),
      };
      const saved = await prisma.popupTranslation.upsert({
        where: { popupId_locale: { popupId, locale: EN } },
        create: { popupId, locale: EN, ...data },
        update: data,
      });
      revalidatePublicPopupPages(popupId);
      return NextResponse.json({ translation: serialize(saved) });
    }

    if (body?.action === 'save') {
      const { popupId, publish, ...fields } = saveSchema.parse(body);
      const popup = await prisma.popup.findUnique({
        where: { id: popupId },
        select: { name: true, description: true, address: true },
      });
      if (!popup) return NextResponse.json({ error: '팝업을 찾을 수 없습니다.' }, { status: 404 });

      const data = {
        name: fields.name,
        description: fields.description,
        address: fields.address,
        reviewedAt: publish ? new Date() : null,
        sourceHash: sourceHashOf(popup),
      };
      const saved = await prisma.popupTranslation.upsert({
        where: { popupId_locale: { popupId, locale: EN } },
        create: { popupId, locale: EN, ...data },
        update: data,
      });
      revalidatePublicPopupPages(popupId);
      return NextResponse.json({ translation: serialize(saved) });
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.issues[0]?.message || '입력값이 올바르지 않습니다.' }, { status: 400 });
    }
    if (isMissingTableError(error)) {
      return NextResponse.json(
        { error: 'PopupTranslation 테이블이 없습니다. 20261220000000_add_popup_translation SQL을 먼저 실행해주세요.' },
        { status: 503 },
      );
    }
    console.error('POST /api/admin/translations error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
