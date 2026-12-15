'use client';

import React, { useState } from 'react';
import { CategoryPlaceholder } from '@/components/ui/CategoryPlaceholder';

/**
 * 관리자 이미지 업로드 (STEP M-4.1)
 * 파일 1번 업로드 → 서버가 카드용(정사각)·상세용(가로형) WebP를 자동 생성.
 * AdminPopupForm(신규 등록 / 팝업 수정·자동등록 검수 / 승인 큐)이 공통으로 사용한다.
 */

interface ImageUploadFieldProps {
  category: string;
  cardImage: string;
  detailImage: string;
  onChange: (next: { cardImage: string; detailImage: string }) => void;
}

// 서버 한도(5MB)와 Vercel 함수 요청 본문 한도(4.5MB)보다 작게 맞추기 위한 브라우저 측 사전 축소
const CLIENT_MAX_SIDE = 2400;
const CLIENT_MAX_BYTES = 3.5 * 1024 * 1024;

async function shrinkIfNeeded(file: File): Promise<File> {
  try {
    const bitmap = await createImageBitmap(file); // EXIF 회전이 반영된 상태로 디코딩
    const longest = Math.max(bitmap.width, bitmap.height);
    if (file.size <= CLIENT_MAX_BYTES && longest <= CLIENT_MAX_SIDE) {
      bitmap.close();
      return file;
    }
    const scale = Math.min(1, CLIENT_MAX_SIDE / longest);
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      bitmap.close();
      return file;
    }
    ctx.fillStyle = '#ffffff'; // JPEG 변환 시 투명 영역이 검게 되지 않도록
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.9));
    return blob ? new File([blob], 'upload.jpg', { type: 'image/jpeg' }) : file;
  } catch {
    return file; // 디코딩 실패 시 원본 그대로 보내 서버가 판단
  }
}

export default function ImageUploadField({ category, cardImage, detailImage, onChange }: ImageUploadFieldProps) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  const hasImage = !!(cardImage.trim() || detailImage.trim());

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) return;

    setUploading(true);
    setError('');
    try {
      const prepared = await shrinkIfNeeded(file);
      const form = new FormData();
      form.append('file', prepared);
      const res = await fetch('/api/admin/upload', { method: 'POST', body: form });
      let data: any = null;
      try {
        data = await res.json();
      } catch {
        // 서버가 JSON이 아닌 오류(예: 413)를 돌려준 경우
      }
      if (!res.ok) {
        throw new Error(data?.error || (res.status === 413 ? '파일이 너무 큽니다. 더 작은 이미지로 시도해 주세요.' : '업로드에 실패했습니다.'));
      }
      onChange({ cardImage: data.cardUrl || data.url, detailImage: data.detailUrl || data.url });
    } catch (err: any) {
      setError(err.message || '업로드에 실패했습니다.');
    } finally {
      setUploading(false);
      input.value = '';
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <div>
        <label className="block text-xs font-bold">대표 이미지</label>
        <p className="text-xs text-neutral-500 mt-0.5">
          한 번만 올리면 카드용(정사각)과 상세용(가로형)을 자동으로 만들어요. JPG·PNG·WebP, 큰 사진도 괜찮아요.
        </p>
      </div>

      <div className="flex flex-wrap items-start gap-4">
        <div className="flex flex-col gap-1">
          <span className="text-[10px] font-bold text-neutral-500">카드 미리보기</span>
          <div className="w-20 h-20 border-2 border-ink bg-neutral-200 overflow-hidden">
            {cardImage.trim() || detailImage.trim() ? (
              <img src={cardImage.trim() || detailImage.trim()} alt="카드 이미지 미리보기" className="w-full h-full object-cover" />
            ) : (
              <CategoryPlaceholder category={category} />
            )}
          </div>
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-[10px] font-bold text-neutral-500">상세 미리보기</span>
          <div className="w-44 h-20 border-2 border-ink bg-neutral-200 overflow-hidden">
            {detailImage.trim() || cardImage.trim() ? (
              <img src={detailImage.trim() || cardImage.trim()} alt="상세 이미지 미리보기" className="w-full h-full object-cover" />
            ) : (
              <CategoryPlaceholder category={category} />
            )}
          </div>
        </div>
        <div className="flex flex-col gap-2 justify-end self-stretch">
          <label className="cursor-pointer bg-brandYellow border-2 border-ink px-4 py-2 text-sm font-bold text-center shadow-[2px_2px_0_theme(colors.ink)] hover:bg-yellow-400 transition-colors">
            {uploading ? '업로드 중...' : hasImage ? '이미지 바꾸기' : '이미지 업로드'}
            <input
              type="file"
              accept="image/jpeg, image/png, image/webp"
              className="hidden"
              onChange={handleFile}
              disabled={uploading}
            />
          </label>
          {hasImage && (
            <button
              type="button"
              onClick={() => onChange({ cardImage: '', detailImage: '' })}
              disabled={uploading}
              className="px-4 py-1.5 bg-white border-2 border-ink text-xs font-bold text-brandRed hover:bg-red-50 transition-colors"
            >
              이미지 삭제
            </button>
          )}
        </div>
      </div>

      {!hasImage && (
        <p className="text-xs text-neutral-500">이미지를 올리지 않으면 위 미리보기처럼 카테고리 기본 이미지가 표시돼요.</p>
      )}
      {error && <p className="text-xs font-bold text-brandRed">{error}</p>}

      <details className="text-xs">
        <summary className="cursor-pointer font-bold text-neutral-600">직접 URL 입력 (고급)</summary>
        <div className="mt-2 flex flex-col gap-2">
          <div>
            <label className="block font-bold mb-1">카드 이미지 URL</label>
            <input
              value={cardImage}
              onChange={e => onChange({ cardImage: e.target.value, detailImage })}
              placeholder="http://..."
              className="w-full p-2 border-2 border-ink text-sm"
            />
          </div>
          <div>
            <label className="block font-bold mb-1">상세 이미지 URL</label>
            <input
              value={detailImage}
              onChange={e => onChange({ cardImage, detailImage: e.target.value })}
              placeholder="http://..."
              className="w-full p-2 border-2 border-ink text-sm"
            />
          </div>
        </div>
      </details>
    </div>
  );
}
