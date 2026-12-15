'use client';

import React, { useMemo, useState } from 'react';

interface LinkRow {
  id: string;
  token: string;
  popupId: string;
  popupName: string;
  createdAt: string;
  revokedAt: string | null;
  openCount: number;
  lastOpenedAt: string | null;
  summary?: { impressions: number | null; view: number; outbound: number } | null;
}
interface PopupOption {
  id: string;
  name: string;
  status: string;
  sponsor: { state: 'off' | 'unlimited' | 'active' | 'expired'; until: string | null };
  brandName: string | null;
}

/** 광고 상태 뱃지 (끔이면 표시 없음) */
function SponsorBadge({ sponsor }: { sponsor: PopupOption['sponsor'] }) {
  if (sponsor.state === 'off') return null;
  const until = sponsor.until ? sponsor.until.slice(5).replace('-', '.') : '';
  if (sponsor.state === 'expired') {
    return <span className="ml-2 px-1.5 py-0.5 bg-neutral-300 text-neutral-600 text-xs font-bold">광고 종료 ~{until}</span>;
  }
  return <span className="ml-2 px-1.5 py-0.5 bg-brandYellow text-ink text-xs font-bold">AD {until ? `~${until}` : '무기한'}</span>;
}

const fmt = (iso: string) =>
  new Date(iso).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', year: '2-digit', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });

export default function ReportsClient({ initialLinks, popups }: { initialLinks: LinkRow[]; popups: PopupOption[] }) {
  const [links, setLinks] = useState(initialLinks);
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const candidates = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (q ? popups.filter(p => p.name.toLowerCase().includes(q) || (p.brandName ?? '').toLowerCase().includes(q)) : popups).slice(0, 12);
  }, [popups, query]);

  const urlOf = (token: string) => `${window.location.origin}/report/${token}`;

  const create = async (popup: PopupOption) => {
    setBusy(popup.id);
    try {
      const res = await fetch('/api/admin/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ popupId: popup.id }),
      });
      if (!res.ok) throw new Error('링크 생성에 실패했습니다.');
      const { link } = await res.json();
      setLinks(prev => [
        { id: link.id, token: link.token, popupId: popup.id, popupName: popup.name, createdAt: link.createdAt, revokedAt: null, openCount: 0, lastOpenedAt: null, summary: null },
        ...prev,
      ]);
    } catch (err: any) {
      alert(err.message);
    } finally {
      setBusy(null);
    }
  };

  const copy = async (l: LinkRow) => {
    const url = urlOf(l.token);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(l.id);
      setTimeout(() => setCopiedId(c => (c === l.id ? null : c)), 2000);
    } catch {
      window.prompt('아래 주소를 복사하세요', url);
    }
  };

  const revoke = async (l: LinkRow) => {
    if (!confirm(`"${l.popupName}" 리포트 링크를 폐기할까요? 이 링크로는 더 이상 열 수 없습니다.`)) return;
    setBusy(l.id);
    try {
      const res = await fetch(`/api/admin/reports/${l.id}`, { method: 'PATCH' });
      if (!res.ok) throw new Error('폐기에 실패했습니다.');
      const { link } = await res.json();
      setLinks(prev => prev.map(x => (x.id === l.id ? { ...x, revokedAt: link.revokedAt } : x)));
    } catch (err: any) {
      alert(err.message);
    } finally {
      setBusy(null);
    }
  };

  const remove = async (l: LinkRow) => {
    if (!confirm('이 링크 기록을 삭제할까요?')) return;
    setBusy(l.id);
    try {
      const res = await fetch(`/api/admin/reports/${l.id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('삭제에 실패했습니다.');
      setLinks(prev => prev.filter(x => x.id !== l.id));
    } catch (err: any) {
      alert(err.message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="flex flex-col gap-8">
      <section className="bg-white border-2 border-ink shadow-[4px_4px_0_theme(colors.ink)] p-4">
        <h2 className="font-bold text-lg mb-3">새 리포트 링크 만들기</h2>
        <input
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder="팝업 이름 또는 브랜드 이름으로 검색"
          className="w-full border-2 border-ink p-2 text-sm mb-3"
        />
        <ul className="flex flex-col gap-1">
          {candidates.map(p => (
            <li key={p.id} className="flex items-center justify-between gap-3 border-b border-neutral-200 py-1.5">
              <span className="text-sm min-w-0">
                <span className="font-bold">{p.name}</span>
                {p.brandName && <span className="text-neutral-500"> · {p.brandName}</span>}
                <SponsorBadge sponsor={p.sponsor} />
                {p.status === 'ended' && <span className="ml-2 text-xs text-neutral-500">(종료)</span>}
              </span>
              <button
                onClick={() => create(p)}
                disabled={busy === p.id}
                className="shrink-0 px-3 py-1 text-sm font-bold bg-brandBlue text-white border-2 border-ink disabled:opacity-50"
              >
                링크 만들기
              </button>
            </li>
          ))}
          {candidates.length === 0 && <li className="text-sm text-neutral-500 py-2">검색 결과가 없습니다.</li>}
        </ul>
      </section>

      <section className="bg-white border-2 border-ink shadow-[4px_4px_0_theme(colors.ink)]">
        <div className="p-4 border-b-2 border-ink">
          <h2 className="font-bold text-lg">만든 링크 <span className="font-mono text-sm text-neutral-500">{links.length}</span></h2>
        </div>
        {links.length === 0 ? (
          <p className="p-4 text-sm text-neutral-500">아직 만든 링크가 없습니다.</p>
        ) : (
          <ul>
            {links.map(l => (
              <li key={l.id} className="p-4 border-b border-neutral-200 flex flex-col gap-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold">
                    {l.popupName}
                    {l.revokedAt && <span className="ml-2 px-1.5 py-0.5 bg-neutral-300 text-ink text-xs">폐기됨</span>}
                  </span>
                  <span className="text-xs font-mono text-neutral-500">
                    생성 {fmt(l.createdAt)} · 열람 {l.openCount}회{l.lastOpenedAt ? ` · 최근 ${fmt(l.lastOpenedAt)}` : ''}
                  </span>
                </div>
                {l.summary && (
                  <p className="text-xs font-mono text-neutral-600">
                    노출 {l.summary.impressions === null ? '준비 중' : l.summary.impressions.toLocaleString('ko-KR')} · 조회 {l.summary.view.toLocaleString('ko-KR')} · 원문클릭 {l.summary.outbound.toLocaleString('ko-KR')}
                  </p>
                )}
                <div className="flex flex-wrap gap-2">
                  {!l.revokedAt && (
                    <>
                      <button onClick={() => copy(l)} className="px-3 py-1 text-sm font-bold bg-brandYellow text-ink border-2 border-ink">
                        {copiedId === l.id ? '복사됨 ✓' : '주소 복사'}
                      </button>
                      <a href={`/report/${l.token}`} target="_blank" rel="noopener noreferrer" className="px-3 py-1 text-sm font-bold bg-white border-2 border-ink hover:bg-brandYellow/30">
                        리포트 열기
                      </a>
                      <button onClick={() => revoke(l)} disabled={busy === l.id} className="px-3 py-1 text-sm font-bold bg-white border-2 border-ink text-brandRed disabled:opacity-50">
                        폐기
                      </button>
                    </>
                  )}
                  <button onClick={() => remove(l)} disabled={busy === l.id} className="px-3 py-1 text-sm font-bold bg-white border-2 border-ink disabled:opacity-50">
                    기록 삭제
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
