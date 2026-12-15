'use client';

import React, { useState } from 'react';
import { INQUIRY_STATUSES, interestLabel } from '@/lib/brand-inquiry';

interface Inquiry {
  id: string;
  brandName: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string | null;
  interests: string[];
  desiredArea: string | null;
  desiredPeriod: string | null;
  message: string | null;
  status: string;
  adminMemo: string | null;
  createdAt: string;
}

const statusBadge: Record<string, string> = {
  new: 'bg-brandRed text-white',
  contacted: 'bg-brandYellow text-ink',
  closed: 'bg-neutral-300 text-ink',
};

const FILTERS = [{ value: 'all', label: '전체' }, ...INQUIRY_STATUSES.map(s => ({ value: s.value as string, label: s.label }))];

export default function InquiriesClient({ initialInquiries }: { initialInquiries: Inquiry[] }) {
  const [inquiries, setInquiries] = useState(initialInquiries);
  const [filter, setFilter] = useState('all');
  const [memos, setMemos] = useState<Record<string, string>>(
    Object.fromEntries(initialInquiries.map(i => [i.id, i.adminMemo ?? ''])),
  );
  const [busyId, setBusyId] = useState<string | null>(null);

  const patch = async (id: string, body: { status?: string; adminMemo?: string }) => {
    setBusyId(id);
    try {
      const res = await fetch(`/api/admin/inquiries/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error('저장에 실패했습니다.');
      const { inquiry } = await res.json();
      setInquiries(prev => prev.map(i => (i.id === id ? { ...i, status: inquiry.status, adminMemo: inquiry.adminMemo } : i)));
    } catch (err: any) {
      alert(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const remove = async (id: string, brandName: string) => {
    if (!confirm(`"${brandName}" 문의를 삭제할까요? 삭제하면 복구할 수 없습니다.`)) return;
    setBusyId(id);
    try {
      const res = await fetch(`/api/admin/inquiries/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('삭제에 실패했습니다.');
      setInquiries(prev => prev.filter(i => i.id !== id));
    } catch (err: any) {
      alert(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const shown = filter === 'all' ? inquiries : inquiries.filter(i => i.status === filter);
  const countOf = (v: string) => (v === 'all' ? inquiries.length : inquiries.filter(i => i.status === v).length);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2">
        {FILTERS.map(f => (
          <button
            key={f.value}
            onClick={() => setFilter(f.value)}
            className={`px-3 py-1.5 text-sm font-bold border-2 border-ink ${filter === f.value ? 'bg-ink text-white' : 'bg-white hover:bg-brandYellow/30'}`}
          >
            {f.label} {countOf(f.value)}
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <div className="p-8 bg-white border-2 border-ink text-center font-bold">문의가 없습니다.</div>
      ) : (
        shown.map(i => (
          <div key={i.id} className="bg-white border-2 border-ink shadow-[4px_4px_0_theme(colors.ink)]">
            <div className="p-4 border-b-2 border-ink flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <h2 className="font-bold text-lg">{i.brandName}</h2>
                  <span className={`px-2 py-0.5 text-xs font-bold border border-ink ${statusBadge[i.status] ?? statusBadge.closed}`}>
                    {INQUIRY_STATUSES.find(s => s.value === i.status)?.label ?? i.status}
                  </span>
                </div>
                <p className="text-xs font-mono text-neutral-500">{new Date(i.createdAt).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' })}</p>
              </div>
              <div className="flex gap-2">
                {INQUIRY_STATUSES.map(s => (
                  <button
                    key={s.value}
                    disabled={busyId === i.id || i.status === s.value}
                    onClick={() => patch(i.id, { status: s.value })}
                    className="px-3 py-1.5 text-xs font-bold border-2 border-ink bg-paper hover:bg-brandYellow disabled:opacity-40"
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="p-4 grid sm:grid-cols-2 gap-x-6 gap-y-2 text-sm">
              <p><b>담당자</b> {i.contactName}</p>
              <p><b>이메일</b> <a href={`mailto:${i.contactEmail}`} className="text-brandBlue underline">{i.contactEmail}</a></p>
              <p><b>연락처</b> {i.contactPhone ?? '-'}</p>
              <p><b>관심 항목</b> {i.interests.map(interestLabel).join(', ')}</p>
              <p><b>희망 지역</b> {i.desiredArea ?? '-'}</p>
              <p><b>희망 기간</b> {i.desiredPeriod ?? '-'}</p>
              {i.message && (
                <p className="sm:col-span-2 whitespace-pre-wrap bg-paper border border-ink p-3"><b>문의 내용</b>{'\n'}{i.message}</p>
              )}
            </div>

            <div className="p-4 border-t-2 border-ink flex flex-col gap-2">
              <label className="text-xs font-bold" htmlFor={`memo-${i.id}`}>내부 메모 (고객에게 보이지 않음)</label>
              <textarea
                id={`memo-${i.id}`}
                rows={2}
                maxLength={2000}
                value={memos[i.id] ?? ''}
                onChange={e => setMemos(prev => ({ ...prev, [i.id]: e.target.value }))}
                className="w-full p-2 border-2 border-ink text-sm"
              />
              <div className="flex justify-between">
                <button
                  disabled={busyId === i.id || (memos[i.id] ?? '') === (i.adminMemo ?? '')}
                  onClick={() => patch(i.id, { adminMemo: memos[i.id] ?? '' })}
                  className="px-3 py-1.5 text-xs font-bold border-2 border-ink bg-brandBlue text-white disabled:opacity-40"
                >
                  메모 저장
                </button>
                <button
                  disabled={busyId === i.id}
                  onClick={() => remove(i.id, i.brandName)}
                  className="px-3 py-1.5 text-xs font-bold border-2 border-ink bg-white text-brandRed hover:bg-brandRed hover:text-white disabled:opacity-40"
                >
                  삭제
                </button>
              </div>
            </div>
          </div>
        ))
      )}
    </div>
  );
}
