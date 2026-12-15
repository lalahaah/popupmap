import sharp, { type Metadata } from 'sharp';

/**
 * 관리자 이미지 업로드 자동 가공 (STEP M-4.1)
 * 원본 1장 → 카드용(정사각) + 상세용(가로형) WebP 2장.
 * - 확장자/MIME이 아니라 실제 이미지 포맷(jpeg/png/webp)을 sharp로 검증
 * - EXIF 회전 보정(.rotate()), 메타데이터(GPS 등)는 재인코딩하면서 제거됨
 * - 원본보다 키우지 않음(업스케일 금지), 크롭은 attention(시선이 갈 만한 영역) 전략
 */

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
export const CARD_SIZE = 400; // 카드 썸네일 한 변(px). 화면에선 80x80 CSS px로 표시
export const DETAIL_MAX_WIDTH = 1200; // 상세 이미지 최대 폭(px)
export const MIN_SIDE = 200; // 이보다 작은 이미지는 상세 화면에서 너무 흐려짐
const MAX_INPUT_PIXELS = 40_000_000; // 약 6300x6300. 메모리 폭탄(디컴프레션 봄) 방지
const ALLOWED_FORMATS = new Set(['jpeg', 'png', 'webp']);
// 상세 화면 표시 비율(패널 440x250 ≈ 1.76, 공유 페이지 672x340 ≈ 1.98)의 중간값
const DETAIL_ASPECT = 16 / 9;

export class ImageValidationError extends Error {}

export interface ProcessedImage {
  data: Buffer;
  width: number;
  height: number;
}

export interface ProcessedPopupImages {
  card: ProcessedImage;
  detail: ProcessedImage;
}

export async function makePopupImages(input: Buffer): Promise<ProcessedPopupImages> {
  let meta: Metadata;
  try {
    meta = await sharp(input, { limitInputPixels: MAX_INPUT_PIXELS }).metadata();
  } catch (err) {
    if (/pixel limit/i.test(String((err as Error)?.message))) {
      throw new ImageValidationError('이미지 해상도가 너무 큽니다. (최대 약 4,000만 화소)');
    }
    console.error('[image-process] metadata failed:', err);
    throw new ImageValidationError('이미지를 읽을 수 없습니다. 손상되었거나 지원하지 않는 파일입니다.');
  }

  if (!meta.format || !ALLOWED_FORMATS.has(meta.format)) {
    throw new ImageValidationError('JPG, PNG, WebP 이미지만 업로드할 수 있습니다.');
  }
  if (!meta.width || !meta.height) {
    throw new ImageValidationError('이미지 크기를 확인할 수 없습니다.');
  }
  if (meta.width * meta.height > MAX_INPUT_PIXELS) {
    throw new ImageValidationError('이미지 해상도가 너무 큽니다. (최대 약 4,000만 화소)');
  }

  // EXIF Orientation 5~8은 가로/세로가 뒤바뀐 상태로 저장됨 → 회전 후 기준의 크기로 계산
  const swap = (meta.orientation ?? 1) >= 5;
  const srcW = swap ? meta.height : meta.width;
  const srcH = swap ? meta.width : meta.height;
  if (Math.min(srcW, srcH) < MIN_SIDE) {
    throw new ImageValidationError(`이미지가 너무 작습니다. 가로·세로 ${MIN_SIDE}px 이상으로 올려주세요.`);
  }

  // 카드: 정사각 (원본보다 키우지 않음)
  const cardSide = Math.min(CARD_SIZE, srcW, srcH);

  // 상세: 16:9 가로형, 폭 최대 1200px (원본보다 키우지 않음)
  let detailW = Math.min(DETAIL_MAX_WIDTH, srcW);
  let detailH = Math.round(detailW / DETAIL_ASPECT);
  if (detailH > srcH) {
    detailH = srcH;
    detailW = Math.round(detailH * DETAIL_ASPECT);
  }

  const make = async (w: number, h: number, quality: number): Promise<ProcessedImage> => {
    const { data, info } = await sharp(input, { limitInputPixels: MAX_INPUT_PIXELS })
      .rotate()
      .resize(w, h, { fit: 'cover', position: sharp.strategy.attention })
      .webp({ quality })
      .toBuffer({ resolveWithObject: true });
    return { data, width: info.width, height: info.height };
  };

  try {
    const [card, detail] = await Promise.all([
      make(cardSide, cardSide, 80),
      make(detailW, detailH, 82),
    ]);
    return { card, detail };
  } catch (err) {
    console.error('[image-process] processing failed:', err);
    throw new ImageValidationError('이미지를 처리할 수 없습니다. 다른 파일로 다시 시도해 주세요.');
  }
}
