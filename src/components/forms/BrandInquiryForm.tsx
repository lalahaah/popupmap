'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { INQUIRY_INTERESTS } from '@/lib/brand-inquiry';

const inputClass =
  'w-full p-3 bg-white border-2 border-ink focus:outline-none focus:ring-2 focus:ring-brandBlue focus:border-brandBlue text-sm font-medium';

export function BrandInquiryForm() {
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg('');

    const fd = new FormData(e.currentTarget);
    const data = {
      brandName: fd.get('brandName') as string,
      contactName: fd.get('contactName') as string,
      contactEmail: fd.get('contactEmail') as string,
      contactPhone: (fd.get('contactPhone') as string) || null,
      interests: fd.getAll('interests') as string[],
      desiredArea: (fd.get('desiredArea') as string) || null,
      desiredPeriod: (fd.get('desiredPeriod') as string) || null,
      message: (fd.get('message') as string) || null,
      consent: fd.get('consent') === 'on',
      website: (fd.get('website') as string) || null,
    };

    try {
      const res = await fetch('/api/brand-inquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || '문의 접수에 실패했습니다. 잠시 후 다시 시도해주세요.');
      }
      setSuccess(true);
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="bg-white border-2 border-ink shadow-[4px_4px_0_theme(colors.ink)] p-8 text-center flex flex-col items-center gap-4">
        <div className="w-16 h-16 bg-brandYellow border-2 border-ink flex items-center justify-center rounded-full">
          <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><polyline points="20 6 9 17 4 12"></polyline></svg>
        </div>
        <h3 className="font-display text-2xl">THANK YOU!</h3>
        <p className="text-sm font-bold text-neutral-600 leading-relaxed">
          문의가 접수되었습니다.<br />
          확인 후 입력하신 이메일로 연락드리겠습니다.
        </p>
        <Link
          href="/"
          className="mt-2 px-8 py-3 bg-brandRed text-white font-bold border-2 border-ink shadow-[4px_4px_0_theme(colors.ink)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-[2px_2px_0_theme(colors.ink)] transition-all"
        >
          지도로 돌아가기
        </Link>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white border-2 border-ink shadow-[4px_4px_0_theme(colors.ink)] p-6 flex flex-col gap-5"
    >
      {errorMsg && (
        <div className="p-3 bg-brandRed text-white text-sm font-bold border-2 border-ink" role="alert">
          {errorMsg}
        </div>
      )}

      {/* 봇 차단용 숨김 입력칸: 사람에게는 보이지 않고, 채워지면 서버가 저장하지 않는다 */}
      <div aria-hidden="true" className="absolute -left-[9999px] w-px h-px overflow-hidden">
        <label>
          웹사이트
          <input type="text" name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      <div className="grid sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="brandName" className="block text-sm font-bold mb-1.5">브랜드(회사)명 <span className="text-brandRed">*</span></label>
          <input id="brandName" type="text" name="brandName" required maxLength={80} className={inputClass} placeholder="예: 팝업맵 코스메틱" />
        </div>
        <div>
          <label htmlFor="contactName" className="block text-sm font-bold mb-1.5">담당자명 <span className="text-brandRed">*</span></label>
          <input id="contactName" type="text" name="contactName" required maxLength={40} className={inputClass} placeholder="예: 홍길동" />
        </div>
      </div>

      <div className="grid sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="contactEmail" className="block text-sm font-bold mb-1.5">이메일 <span className="text-brandRed">*</span></label>
          <input id="contactEmail" type="email" name="contactEmail" required maxLength={120} className={inputClass} placeholder="회신받으실 이메일" />
        </div>
        <div>
          <label htmlFor="contactPhone" className="block text-sm font-bold mb-1.5">연락처 (선택)</label>
          <input id="contactPhone" type="tel" name="contactPhone" maxLength={30} className={inputClass} placeholder="예: 010-0000-0000" />
        </div>
      </div>

      <fieldset>
        <legend className="block text-sm font-bold mb-2">관심 항목 <span className="text-brandRed">*</span> <span className="text-xs text-neutral-500 font-medium">(복수 선택 가능)</span></legend>
        <div className="grid sm:grid-cols-2 gap-2">
          {INQUIRY_INTERESTS.map(item => (
            <label key={item.value} className="flex items-center gap-2 p-3 border-2 border-ink bg-paper cursor-pointer text-sm font-bold">
              <input type="checkbox" name="interests" value={item.value} className="w-4 h-4" />
              {item.label}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="grid sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="desiredArea" className="block text-sm font-bold mb-1.5">희망 지역·장소 (선택)</label>
          <input id="desiredArea" type="text" name="desiredArea" maxLength={100} className={inputClass} placeholder="예: 성수동, 더현대 서울" />
        </div>
        <div>
          <label htmlFor="desiredPeriod" className="block text-sm font-bold mb-1.5">희망 기간 (선택)</label>
          <input id="desiredPeriod" type="text" name="desiredPeriod" maxLength={100} className={inputClass} placeholder="예: 2027년 1월 둘째 주~셋째 주" />
        </div>
      </div>

      <div>
        <label htmlFor="message" className="block text-sm font-bold mb-1.5">문의 내용 (선택)</label>
        <textarea id="message" name="message" rows={4} maxLength={2000} className={inputClass} placeholder="진행 중이거나 준비 중인 팝업, 궁금한 점을 자유롭게 적어주세요." />
      </div>

      <label className="flex items-start gap-2 text-xs font-medium leading-relaxed cursor-pointer">
        <input type="checkbox" name="consent" required className="w-4 h-4 mt-0.5 shrink-0" />
        <span>
          <b>[필수] 개인정보 수집·이용에 동의합니다.</b> 수집 항목: 브랜드명, 담당자명, 이메일, 연락처(선택) · 목적: 광고·제휴 문의 응대 ·
          보유 기간: 문의 접수일로부터 1년 후 지체 없이 파기(계약이 체결된 경우 관계 법령에 따라 계약·정산 자료로 별도 보관). 자세한 내용은 <Link href="/privacy" className="underline text-brandBlue" target="_blank">개인정보처리방침</Link>을 확인해주세요.
        </span>
      </label>

      <button
        type="submit"
        disabled={loading}
        className="w-full py-4 bg-brandBlue text-white font-bold border-2 border-ink shadow-[4px_4px_0_theme(colors.ink)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-[2px_2px_0_theme(colors.ink)] transition-all disabled:opacity-50 disabled:active:translate-x-0 disabled:active:translate-y-0 disabled:active:shadow-[4px_4px_0_theme(colors.ink)]"
      >
        {loading ? '접수 중...' : '문의 보내기'}
      </button>
    </form>
  );
}
