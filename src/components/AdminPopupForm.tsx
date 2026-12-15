'use client';

import React, { useState } from 'react';
import ImageUploadField from '@/components/ImageUploadField';

export interface PopupFormData {
  name: string;
  brand: string;
  description: string;
  category: string;
  address: string;
  startDate: string;
  endDate: string;
  sourceType: string;
  sourceUrl: string;
  cardImage: string;
  detailImage: string;
  isSponsored: boolean;
  isPartner: boolean;
}

interface AdminPopupFormProps {
  initialData?: Partial<PopupFormData>;
  onSubmit: (data: PopupFormData) => Promise<void>;
  onCancel?: () => void;
  submitLabel?: string;
  extraButtons?: React.ReactNode;
}

export default function AdminPopupForm({ 
  initialData, 
  onSubmit, 
  onCancel, 
  submitLabel = '저장',
  extraButtons 
}: AdminPopupFormProps) {
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  
  const [formData, setFormData] = useState<PopupFormData>({
    name: initialData?.name || '',
    brand: initialData?.brand || '',
    description: initialData?.description || '',
    category: initialData?.category || 'ETC',
    address: initialData?.address || '',
    startDate: initialData?.startDate || '',
    endDate: initialData?.endDate || '',
    sourceType: initialData?.sourceType || 'manual',
    sourceUrl: initialData?.sourceUrl || '',
    cardImage: initialData?.cardImage || '',
    detailImage: initialData?.detailImage || '',
    isSponsored: initialData?.isSponsored || false,
    isPartner: initialData?.isPartner || false,
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value, type } = e.target;
    if (type === 'checkbox') {
      setFormData({ ...formData, [name]: (e.target as HTMLInputElement).checked });
    } else {
      setFormData({ ...formData, [name]: value });
    }
  };

  const handleSubmit = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      await onSubmit(formData);
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-6 bg-neutral-50 flex flex-col gap-4 border-2 border-ink shadow-[4px_4px_0_theme(colors.ink)]">
      {errorMsg && (
        <div className="p-3 bg-brandRed text-white text-sm font-bold border-2 border-ink">
          {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-bold mb-1">팝업 이름 *</label>
          <input name="name" value={formData.name} onChange={handleChange} className="w-full p-2 border-2 border-ink text-sm" required />
        </div>
        <div>
          <label className="block text-xs font-bold mb-1">브랜드</label>
          <input name="brand" value={formData.brand} onChange={handleChange} className="w-full p-2 border-2 border-ink text-sm" />
        </div>
        <div className="col-span-2">
          <label className="block text-xs font-bold mb-1">위치 *</label>
          <input name="address" value={formData.address} onChange={handleChange} className="w-full p-2 border-2 border-ink text-sm" placeholder="예: 무신사 스토어 성수" required />
        </div>
        <div className="col-span-2">
          <label className="block text-xs font-bold mb-1">설명</label>
          <textarea name="description" value={formData.description} onChange={handleChange} className="w-full p-2 border-2 border-ink text-sm h-20" />
        </div>
        <div>
          <label className="block text-xs font-bold mb-1">카테고리</label>
          <select name="category" value={formData.category} onChange={handleChange} className="w-full p-2 border-2 border-ink text-sm">
            <option value="FASHION">패션</option>
            <option value="BEAUTY">뷰티</option>
            <option value="FOOD">F&B</option>
            <option value="GOODS">굿즈</option>
            <option value="EXHIBIT">전시</option>
            <option value="ETC">기타</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-bold mb-1">제보 출처</label>
          <select name="sourceType" value={formData.sourceType} onChange={handleChange} className="w-full p-2 border-2 border-ink text-sm">
            <option value="user_submit">유저 제보</option>
            <option value="manual">수기 입력</option>
            <option value="brand_official">브랜드 공식</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-bold mb-1">시작일 *</label>
          <input type="date" name="startDate" value={formData.startDate} onChange={handleChange} className="w-full p-2 border-2 border-ink text-sm font-mono" required />
        </div>
        <div>
          <label className="block text-xs font-bold mb-1">종료일 *</label>
          <input type="date" name="endDate" value={formData.endDate} onChange={handleChange} className="w-full p-2 border-2 border-ink text-sm font-mono" required />
        </div>
        <div className="col-span-2">
          <label className="block text-xs font-bold mb-1">원문 링크</label>
          <input name="sourceUrl" value={formData.sourceUrl} onChange={handleChange} placeholder="http://..." className="w-full p-2 border-2 border-ink text-sm" />
        </div>
        <div className="col-span-2">
          <ImageUploadField
            category={formData.category}
            cardImage={formData.cardImage}
            detailImage={formData.detailImage}
            onChange={(next) => setFormData(prev => ({ ...prev, ...next }))}
          />
        </div>
        <div className="col-span-2 flex items-center gap-2 mt-2">
          <input type="checkbox" name="isSponsored" checked={formData.isSponsored} onChange={handleChange} id="sponsor" className="w-4 h-4" />
          <label htmlFor="sponsor" className="text-sm font-bold">스폰서(광고) 여부</label>
          <span className="text-xs text-neutral-500">체크 시 목록 상단 고정(최대 3개) + 지도 핀 강조 + AD 표기</span>
        </div>
        <div className="col-span-2 flex items-center gap-2">
          <input type="checkbox" name="isPartner" checked={formData.isPartner} onChange={handleChange} id="partner" disabled={!formData.brand.trim()} className="w-4 h-4" />
          <label htmlFor="partner" className={`text-sm font-bold ${formData.brand.trim() ? '' : 'text-neutral-400'}`}>공식 파트너 브랜드</label>
          <span className="text-xs text-neutral-500">
            {formData.brand.trim() ? `'${formData.brand.trim()}' 브랜드의 모든 팝업에 "공식 파트너" 뱃지가 표시됩니다` : '브랜드를 입력해야 선택할 수 있습니다'}
          </span>
        </div>
      </div>

      <div className="flex justify-end gap-3 mt-4 pt-4 border-t-2 border-ink">
        {extraButtons}
        {onCancel && (
          <button 
            onClick={onCancel}
            disabled={loading}
            className="px-6 py-2 bg-neutral-200 border-2 border-ink font-bold hover:bg-neutral-300 transition-colors"
          >
            취소
          </button>
        )}
        <button 
          onClick={handleSubmit}
          disabled={loading || !formData.name || !formData.address || !formData.startDate || !formData.endDate}
          className="px-6 py-2 bg-brandBlue text-white border-2 border-ink shadow-[2px_2px_0_theme(colors.ink)] font-bold active:translate-y-[2px] active:translate-x-[2px] active:shadow-none transition-all disabled:opacity-50"
        >
          {loading ? '처리중...' : submitLabel}
        </button>
      </div>
    </div>
  );
}
