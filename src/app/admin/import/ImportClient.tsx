'use client';

import React, { useState } from 'react';
import Link from 'next/link';

interface Candidate {
  name: string;
  brandName: string | null;
  category: string;
  address: string;
  startDate: string;
  endDate: string | null;
  description: string;
  sourceUrl: string;
}
interface PreviewItem {
  candidate: Candidate;
  verification: { level: string; detail: string };
  ended: boolean;
  duplicate: boolean;
}

const LEVEL: Record<string, { label: string; className: string }> = {
  verified: { label: '글에서 이름·일정 확인', className: 'bg-emerald-100 text-emerald-800 border-emerald-600' },
  name_only: { label: '일정 표기 미확인', className: 'bg-amber-100 text-amber-800 border-amber-600' },
  mismatch: { label: '글에서 이름 미확인', className: 'bg-rose-100 text-rose-800 border-rose-600' },
  unreadable: { label: '확인 불가', className: 'bg-neutral-200 text-neutral-700 border-neutral-500' },
};
const CATEGORY: Record<string, string> = { FASHION: '패션', BEAUTY: '뷰티', FOOD: 'F&B', GOODS: '굿즈', EXHIBIT: '전시', ETC: '기타' };

export default function ImportClient() {
  const [sourceUrl, setSourceUrl] = useState('');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [items, setItems] = useState<PreviewItem[] | null>(null);
  const [invalid, setInvalid] = useState<Array<{ name: string; detail: string }>>([]);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [result, setResult] = useState<{ created: number; skippedDuplicates: string[] } | null>(null);

  const call = async (payload: object) => {
    const res = await fetch('/api/admin/import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || '요청에 실패했습니다.');
    return data;
  };

  const preview = async () => {
    setBusy(true);
    setError('');
    setResult(null);
    try {
      const data = await call({ action: 'preview', sourceUrl, text });
      const list: PreviewItem[] = data.items;
      setItems(list);
      setInvalid(data.invalid || []);
      // 기본 선택: 중복·종료·글에서 이름이 확인되지 않은 건은 제외
      setSelected(new Set(list.map((it, i) => (!it.duplicate && !it.ended && it.verification.level !== 'mismatch' ? i : -1)).filter(i => i >= 0)));
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const enqueue = async () => {
    if (!items) return;
    setBusy(true);
    setError('');
    try {
      const picked = items.filter((_, i) => selected.has(i)).map(it => ({ candidate: it.candidate, verification: it.verification }));
      const data = await call({ action: 'enqueue', sourceUrl, items: picked });
      setResult(data);
      setItems(null);
      setText('');
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const toggle = (i: number) =>
    setSelected(prev => {
      const next = new Set(prev);
      next.has(i) ? next.delete(i) : next.add(i);
      return next;
    });

  return (
    <div className="flex flex-col gap-6">
      <section className="bg-white border-2 border-ink shadow-[4px_4px_0_theme(colors.ink)] p-4 flex flex-col gap-3">
        <label className="text-sm font-bold">
          공식 페이지 주소 (출처로 저장됩니다)
          <input
            value={sourceUrl}
            onChange={e => setSourceUrl(e.target.value)}
            placeholder="https://..."
            className="mt-1 w-full border-2 border-ink p-2 text-sm font-normal"
          />
        </label>
        <label className="text-sm font-bold">
          붙여넣은 본문 ({text.length.toLocaleString()} / 30,000자)
          <textarea
            value={text}
            onChange={e => setText(e.target.value)}
            rows={10}
            placeholder="공식 페이지에서 팝업 일정이 적힌 부분을 복사해 붙여넣으세요."
            className="mt-1 w-full border-2 border-ink p-2 text-sm font-normal"
          />
        </label>
        <div>
          <button
            onClick={preview}
            disabled={busy || !sourceUrl.trim() || text.trim().length < 30}
            className="px-4 py-2 bg-brandBlue text-white font-bold border-2 border-ink shadow-[2px_2px_0_theme(colors.ink)] disabled:opacity-50"
          >
            {busy && !items ? 'AI가 정리하는 중…' : 'AI로 정리하기'}
          </button>
        </div>
      </section>

      {error && <div className="p-4 bg-rose-100 border-2 border-ink font-bold text-sm">{error}</div>}

      {result && (
        <div className="p-4 bg-emerald-100 border-2 border-ink font-bold text-sm">
          승인 대기 목록에 {result.created}건을 추가했습니다.
          {result.skippedDuplicates.length > 0 && ` (중복으로 제외 ${result.skippedDuplicates.length}건: ${result.skippedDuplicates.join(', ')})`}{' '}
          <Link href="/admin/submissions" className="underline text-brandBlue">승인 대기 목록으로 이동 →</Link>
        </div>
      )}

      {items && (
        <section className="bg-white border-2 border-ink shadow-[4px_4px_0_theme(colors.ink)]">
          <div className="p-4 border-b-2 border-ink flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-bold text-lg">정리 결과 <span className="font-mono text-sm text-neutral-500">{items.length}</span></h2>
            <button
              onClick={enqueue}
              disabled={busy || selected.size === 0}
              className="px-4 py-2 bg-brandYellow text-ink font-bold border-2 border-ink shadow-[2px_2px_0_theme(colors.ink)] disabled:opacity-50"
            >
              {busy ? '추가 중…' : `승인 대기 목록에 추가 (${selected.size}건)`}
            </button>
          </div>
          {items.length === 0 ? (
            <p className="p-4 text-sm text-neutral-500">본문에서 팝업 정보를 찾지 못했습니다.</p>
          ) : (
            <ul>
              {items.map((it, i) => {
                const lv = LEVEL[it.verification.level] ?? LEVEL.unreadable;
                const c = it.candidate;
                return (
                  <li key={i} className="p-4 border-b border-neutral-200 flex gap-3">
                    <input type="checkbox" checked={selected.has(i)} onChange={() => toggle(i)} className="mt-1.5 h-4 w-4 shrink-0" aria-label={`${c.name} 선택`} />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <span className="font-bold">{c.name}</span>
                        <span className="px-1.5 py-0.5 text-xs border border-ink bg-white">{CATEGORY[c.category] ?? c.category}</span>
                        <span className={`px-2 py-0.5 text-xs font-bold border ${lv.className}`}>{lv.label}</span>
                        {it.duplicate && <span className="px-2 py-0.5 text-xs font-bold border border-ink bg-neutral-300">이미 등록됨(중복)</span>}
                        {it.ended && <span className="px-2 py-0.5 text-xs font-bold border border-ink bg-neutral-300">종료됨</span>}
                      </div>
                      <p className="text-sm text-neutral-700">{c.address}</p>
                      <p className="text-xs font-mono text-neutral-500 mt-0.5">
                        {c.startDate} ~ {c.endDate ?? '미정'}{c.brandName ? ` · ${c.brandName}` : ''}
                      </p>
                      {c.description && <p className="text-xs text-neutral-600 mt-1">{c.description}</p>}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          {invalid.length > 0 && (
            <div className="p-4 text-xs text-neutral-600 border-t-2 border-ink">
              <p className="font-bold mb-1">형식이 맞지 않아 제외된 항목 {invalid.length}건</p>
              <ul className="list-disc pl-4">
                {invalid.map((v, i) => <li key={i}>{v.name} — {v.detail}</li>)}
              </ul>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
