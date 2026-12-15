'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { reasonLabel } from '@/lib/recheck/decide';

interface Alert {
  popupId: string;
  checkedAt: string;
  level: string;
  detail: string;
  reasons: string[];
  signals: { notices?: { key: string; snippet: string }[]; dateHints?: string[]; finalUrl?: string };
  popup: { id: string; name: string; address: string; startDate: string; endDate: string | null; sourceUrl: string | null; status: string };
}

export default function RechecksClient({ initialAlerts }: { initialAlerts: Alert[] }) {
  const [alerts, setAlerts] = useState(initialAlerts);
  const [busyId, setBusyId] = useState<string | null>(null);

  const ack = async (popupId: string) => {
    setBusyId(popupId);
    try {
      const res = await fetch(`/api/admin/rechecks/${popupId}/ack`, { method: 'POST' });
      if (!res.ok) throw new Error('처리에 실패했습니다.');
      setAlerts(prev => prev.filter(a => a.popupId !== popupId));
    } catch (err: any) {
      alert(err.message);
    } finally {
      setBusyId(null);
    }
  };

  if (alerts.length === 0) {
    return <div className="p-8 bg-white border-2 border-ink text-center font-bold">확인할 알림이 없습니다.</div>;
  }

  return (
    <div className="flex flex-col gap-4">
      {alerts.map(a => {
        const src = a.popup.sourceUrl;
        const notices = a.signals.notices ?? [];
        const hints = a.signals.dateHints ?? [];
        return (
          <div key={a.popupId} className="bg-white border-2 border-ink shadow-[4px_4px_0_theme(colors.ink)]">
            <div className="p-4 border-b-2 border-ink flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="font-bold text-lg">{a.popup.name}</h2>
                <p className="text-xs font-mono text-neutral-600 mt-1">
                  기록된 일정 {a.popup.startDate} ~ {a.popup.endDate ?? '상시'} · 검사 {new Date(a.checkedAt).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' })}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {src && (
                  <a href={src} target="_blank" rel="noopener noreferrer" className="px-3 py-1.5 text-xs font-bold border-2 border-ink bg-paper hover:bg-brandYellow">
                    출처 열기 ↗
                  </a>
                )}
                <Link href={`/admin/popups?edit=${a.popupId}`} className="px-3 py-1.5 text-xs font-bold border-2 border-ink bg-neutral-100 hover:bg-neutral-200">
                  팝업 수정
                </Link>
                <button
                  disabled={busyId === a.popupId}
                  onClick={() => ack(a.popupId)}
                  className="px-3 py-1.5 text-xs font-bold border-2 border-ink bg-brandBlue text-white disabled:opacity-40"
                >
                  확인 완료
                </button>
              </div>
            </div>

            <div className="p-4 text-sm flex flex-col gap-3">
              <ul className="list-disc pl-5 space-y-1">
                {a.reasons.map(r => (
                  <li key={r} className="font-bold text-brandRed">{reasonLabel(r)}</li>
                ))}
              </ul>

              {notices.length > 0 && (
                <div className="bg-paper border border-ink p-3">
                  <p className="text-xs font-bold mb-1">출처에서 발견된 안내 문구</p>
                  {notices.map(n => (
                    <p key={n.key} className="text-xs leading-relaxed">
                      <b>[{n.key}]</b> …{n.snippet}…
                    </p>
                  ))}
                </div>
              )}

              {hints.length > 0 && (
                <p className="text-xs">
                  <b>출처 본문의 날짜 표기</b> <span className="font-mono">{hints.join(' · ')}</span>
                  <span className="text-neutral-500"> (참고용 — 팝업 일정과 다른 행사의 날짜가 섞여 있을 수 있어요)</span>
                </p>
              )}

              <p className="text-xs text-neutral-500">검사 결과: {a.detail}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
