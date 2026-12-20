'use client';

import { useState } from 'react';

export interface TranslationRow {
  id: string;
  name: string;
  description: string;
  address: string;
  startDate: string;
  endDate: string | null;
  en: { name: string; description: string; address: string; published: boolean; stale: boolean } | null;
}

type Filter = 'all' | 'none' | 'draft' | 'published';

interface RowState {
  name: string;
  description: string;
  address: string;
  published: boolean;
  saved: boolean; // DB에 번역 행이 있는지
  stale: boolean;
  busy: boolean;
  message: string | null;
  error: boolean;
}

function initState(row: TranslationRow): RowState {
  return {
    name: row.en?.name ?? '',
    description: row.en?.description ?? '',
    address: row.en?.address ?? '',
    published: row.en?.published ?? false,
    saved: !!row.en,
    stale: row.en?.stale ?? false,
    busy: false,
    message: null,
    error: false,
  };
}

function statusOf(s: RowState): Exclude<Filter, 'all'> {
  if (!s.saved) return 'none';
  return s.published ? 'published' : 'draft';
}

const BULK_LIMIT = 5;

// 처음 열 때: 번역이 필요한 항목이 있으면 그 탭, 없으면 검수 대기 초안, 그것도 없으면 전체
function initialFilter(rows: TranslationRow[]): Filter {
  const has = (f: Exclude<Filter, 'all'>) => rows.some(r => statusOf(initState(r)) === f);
  return has('none') ? 'none' : has('draft') ? 'draft' : 'all';
}

export default function TranslationsClient({ initialRows }: { initialRows: TranslationRow[] }) {
  const [states, setStates] = useState<Record<string, RowState>>(() =>
    Object.fromEntries(initialRows.map(r => [r.id, initState(r)])),
  );
  const [filter, setFilter] = useState<Filter>(() => initialFilter(initialRows));
  const [bulkBusy, setBulkBusy] = useState(false);

  const patch = (id: string, p: Partial<RowState>) =>
    setStates(prev => ({ ...prev, [id]: { ...prev[id], ...p } }));

  async function call(body: Record<string, unknown>) {
    const res = await fetch('/api/admin/translations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json?.error || `요청 실패 (${res.status})`);
    return json.translation as { name: string; description: string; address: string; published: boolean };
  }

  async function draft(id: string, confirmOverwrite = true) {
    const s = states[id];
    if (confirmOverwrite && s.published && !window.confirm('공개 중인 영문 번역을 AI 초안으로 덮어쓰고 비공개로 되돌립니다. 계속할까요?')) return;
    patch(id, { busy: true, message: null, error: false });
    try {
      const t = await call({ action: 'draft', popupId: id });
      patch(id, { ...t, saved: true, stale: false, busy: false, message: 'AI 초안을 만들었습니다. 검수 후 공개하세요.' });
    } catch (e: any) {
      patch(id, { busy: false, message: e.message, error: true });
    }
  }

  async function save(id: string, publish: boolean) {
    const s = states[id];
    if (!s.name.trim()) {
      patch(id, { message: '영문 이름을 입력해주세요.', error: true });
      return;
    }
    patch(id, { busy: true, message: null, error: false });
    try {
      const t = await call({
        action: 'save',
        popupId: id,
        name: s.name,
        description: s.description,
        address: s.address,
        publish,
      });
      patch(id, {
        ...t,
        saved: true,
        stale: false,
        busy: false,
        message: publish ? '영문판에 공개했습니다.' : '비공개 초안으로 저장했습니다.',
      });
    } catch (e: any) {
      patch(id, { busy: false, message: e.message, error: true });
    }
  }

  async function bulkDraft() {
    const targets = initialRows.filter(r => statusOf(states[r.id]) === 'none').slice(0, BULK_LIMIT);
    if (targets.length === 0) return;
    setBulkBusy(true);
    for (const r of targets) {
      // 순차 실행: 한 번에 한 건씩 (AI 호출 제한·실패 격리)
      await draft(r.id, false);
    }
    setBulkBusy(false);
  }

  const counts = { all: initialRows.length, none: 0, draft: 0, published: 0 };
  for (const r of initialRows) counts[statusOf(states[r.id])] += 1;
  const visible = initialRows.filter(r => filter === 'all' || statusOf(states[r.id]) === filter);

  const tabs: Array<{ key: Filter; label: string }> = [
    { key: 'none', label: `번역 필요 ${counts.none}` },
    { key: 'draft', label: `초안(검수 대기) ${counts.draft}` },
    { key: 'published', label: `공개 ${counts.published}` },
    { key: 'all', label: `전체 ${counts.all}` },
  ];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        {tabs.map(t => (
          <button
            key={t.key}
            onClick={() => setFilter(t.key)}
            className={`px-3 py-1.5 text-xs font-bold border-2 border-ink ${filter === t.key ? 'bg-brandYellow' : 'bg-white hover:bg-brandYellow/30'}`}
          >
            {t.label}
          </button>
        ))}
        <button
          onClick={bulkDraft}
          disabled={bulkBusy || counts.none === 0}
          className="ml-auto px-3 py-1.5 text-xs font-bold border-2 border-ink bg-brandBlue text-white disabled:opacity-50"
        >
          {bulkBusy ? '초안 생성 중…' : `번역 필요 항목 AI 초안 (최대 ${BULK_LIMIT}건)`}
        </button>
      </div>

      {visible.length === 0 && (
        <div className="p-8 bg-white border-2 border-ink text-center font-bold text-sm">이 목록에는 항목이 없습니다.</div>
      )}

      {visible.map(row => {
        const s = states[row.id];
        const status = statusOf(s);
        return (
          <section key={row.id} className="bg-white border-2 border-ink shadow-[4px_4px_0_theme(colors.ink)]">
            <div className="p-4 border-b-2 border-ink flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <h2 className="font-bold">{row.name}</h2>
                <p className="text-xs text-neutral-600 mt-0.5">{row.address}</p>
                <p className="text-xs font-mono text-neutral-500 mt-0.5">
                  {row.startDate} ~ {row.endDate ?? '상시'}
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {status === 'none' && <span className="px-2 py-0.5 text-xs font-bold border-2 border-ink bg-paper">번역 없음</span>}
                {status === 'draft' && <span className="px-2 py-0.5 text-xs font-bold border-2 border-ink bg-brandYellow">초안(비공개)</span>}
                {status === 'published' && <span className="px-2 py-0.5 text-xs font-bold border-2 border-ink bg-brandBlue text-white">EN 공개 중</span>}
                {s.stale && <span className="px-2 py-0.5 text-xs font-bold border-2 border-brandRed text-brandRed bg-red-50">원문 변경됨 · 재검수</span>}
              </div>
            </div>

            {row.description && (
              <p className="px-4 pt-3 text-xs text-neutral-600 whitespace-pre-wrap line-clamp-3">{row.description}</p>
            )}

            <div className="p-4 grid gap-3">
              <label className="grid gap-1 text-xs font-bold">
                English name
                <input
                  value={s.name}
                  onChange={e => patch(row.id, { name: e.target.value })}
                  className="border-2 border-ink px-2 py-1.5 text-sm font-normal"
                  maxLength={200}
                />
              </label>
              <label className="grid gap-1 text-xs font-bold">
                English address
                <input
                  value={s.address}
                  onChange={e => patch(row.id, { address: e.target.value })}
                  className="border-2 border-ink px-2 py-1.5 text-sm font-normal"
                  maxLength={300}
                />
              </label>
              <label className="grid gap-1 text-xs font-bold">
                English description
                <textarea
                  value={s.description}
                  onChange={e => patch(row.id, { description: e.target.value })}
                  rows={3}
                  className="border-2 border-ink px-2 py-1.5 text-sm font-normal"
                  maxLength={1200}
                />
              </label>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => draft(row.id)}
                  disabled={s.busy || bulkBusy}
                  className="px-3 py-1.5 text-xs font-bold border-2 border-ink bg-white hover:bg-brandYellow/30 disabled:opacity-50"
                >
                  {s.busy ? '처리 중…' : 'AI 초안 생성'}
                </button>
                <button
                  onClick={() => save(row.id, false)}
                  disabled={s.busy || bulkBusy || !s.name.trim()}
                  className="px-3 py-1.5 text-xs font-bold border-2 border-ink bg-white hover:bg-brandYellow/30 disabled:opacity-50"
                >
                  초안으로 저장
                </button>
                <button
                  onClick={() => save(row.id, true)}
                  disabled={s.busy || bulkBusy || !s.name.trim()}
                  className="px-3 py-1.5 text-xs font-bold border-2 border-ink bg-brandBlue text-white disabled:opacity-50"
                >
                  {s.published ? '수정 내용 저장(공개 유지)' : '검수 완료 · 영문 공개'}
                </button>
                {s.published && (
                  <button
                    onClick={() => save(row.id, false)}
                    disabled={s.busy || bulkBusy}
                    className="px-3 py-1.5 text-xs font-bold border-2 border-brandRed text-brandRed bg-white disabled:opacity-50"
                  >
                    공개 취소
                  </button>
                )}
                {s.published && (
                  <a
                    href={`/en/popup/${row.id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 text-xs font-bold hover:underline"
                  >
                    영문 페이지 보기 ↗
                  </a>
                )}
                {s.message && (
                  <span className={`text-xs font-bold ${s.error ? 'text-brandRed' : 'text-neutral-700'}`}>{s.message}</span>
                )}
              </div>
            </div>
          </section>
        );
      })}
    </div>
  );
}
