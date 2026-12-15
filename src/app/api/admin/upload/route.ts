import { NextRequest, NextResponse } from 'next/server';
import { randomBytes } from 'crypto';
import { auth } from '@/lib/auth';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { ImageValidationError, MAX_UPLOAD_BYTES, makePopupImages } from '@/lib/image-process';

export const dynamic = 'force-dynamic';

const BUCKET = 'popup-images';

/**
 * 관리자 이미지 업로드 (STEP M-4.1)
 * 원본 1장을 받아 카드용(정사각)·상세용(가로형) WebP 2장을 만들어 저장한다.
 * 응답: { url(=cardUrl, 하위 호환), cardUrl, detailUrl, card:{width,height,bytes}, detail:{...} }
 */
export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const formData = await req.formData();
    const file = formData.get('file');

    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 });
    }

    const validTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!validTypes.includes(file.type)) {
      return NextResponse.json({ error: 'Invalid file type. Only jpg, png, webp are allowed.' }, { status: 400 });
    }

    if (file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json({ error: 'File size exceeds 5MB limit.' }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());

    let images;
    try {
      images = await makePopupImages(buffer);
    } catch (err) {
      if (err instanceof ImageValidationError) {
        return NextResponse.json({ error: err.message }, { status: 400 });
      }
      throw err;
    }

    // 확장자는 사용자 파일명이 아니라 우리가 만든 포맷(webp)으로 고정
    const base = `${Date.now()}-${randomBytes(4).toString('hex')}`;
    const cardName = `${base}-card.webp`;
    const detailName = `${base}-detail.webp`;

    const supabaseAdmin = getSupabaseAdmin();
    const bucket = supabaseAdmin.storage.from(BUCKET);
    const uploadOptions = { contentType: 'image/webp', cacheControl: '31536000' };

    const [cardRes, detailRes] = await Promise.all([
      bucket.upload(cardName, images.card.data, uploadOptions),
      bucket.upload(detailName, images.detail.data, uploadOptions),
    ]);

    if (cardRes.error || detailRes.error) {
      // 한쪽만 올라간 고아 파일이 남지 않도록 정리
      const uploaded = [!cardRes.error && cardName, !detailRes.error && detailName].filter(Boolean) as string[];
      if (uploaded.length > 0) {
        await bucket.remove(uploaded).catch(() => {});
      }
      const error = cardRes.error || detailRes.error;
      console.error('Supabase upload error:', error);
      return NextResponse.json({ error: `Failed to upload image: ${error?.message}` }, { status: 500 });
    }

    const cardUrl = bucket.getPublicUrl(cardName).data.publicUrl;
    const detailUrl = bucket.getPublicUrl(detailName).data.publicUrl;

    return NextResponse.json({
      url: cardUrl,
      cardUrl,
      detailUrl,
      card: { width: images.card.width, height: images.card.height, bytes: images.card.data.length },
      detail: { width: images.detail.width, height: images.detail.height, bytes: images.detail.data.length },
    });
  } catch (error: any) {
    console.error('Upload handler error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
