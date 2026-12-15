'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import AdminPopupForm, { PopupFormData } from '@/components/AdminPopupForm';
import { sponsorState } from '@/lib/sponsor';

const CATEGORIES = [
  { id: 'ALL', label: '전체' },
  { id: 'FASHION', label: '패션' },
  { id: 'BEAUTY', label: '뷰티' },
  { id: 'FOOD', label: 'F&B' },
  { id: 'GOODS', label: '굿즈' },
  { id: 'EXHIBIT', label: '전시' },
  { id: 'ETC', label: '기타' },
];

export default function PopupsClient({ initialPopups, initialEditingId = null }: { initialPopups: any[]; initialEditingId?: string | null }) {
  const [popups, setPopups] = useState(initialPopups);
  const [activeCategory, setActiveCategory] = useState('ALL');
  const [loading, setLoading] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(initialEditingId);
  const [expandedReviewId, setExpandedReviewId] = useState<string | null>(null);
  const [view, setView] = useState<'all' | 'review'>('all');

  // 재검증 알림(STEP M-3)에서 ?edit=ID 로 들어오면 해당 팝업 수정창으로 스크롤
  useEffect(() => {
    if (!initialEditingId) return;
    document.getElementById(`popup-${initialEditingId}`)?.scrollIntoView({ block: 'start' });
  }, [initialEditingId]);

  // 자동 게시되었고 아직 관리자가 검수하지 않은 팝업 (STEP M-2 사후검수)
  const isPendingReview = (p: any) => !!p.autoPublication && !p.autoPublication.reviewedAt;
  const pendingReviewCount = popups.filter(isPendingReview).length;
  const displayedPopups = view === 'review' ? popups.filter(isPendingReview) : popups;

  const fetchPopups = async (category: string) => {
    setLoading(true);
    try {
      const url = new URL('/api/admin/popups', window.location.origin);
      if (category !== 'ALL') {
        url.searchParams.set('category', category);
      }
      const res = await fetch(url.toString());
      if (res.ok) {
        const data = await res.json();
        setPopups(data.popups);
      }
    } catch (error) {
      console.error('Failed to fetch popups:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCategoryChange = (cat: string) => {
    setActiveCategory(cat);
    fetchPopups(cat);
  };

  const handleViewChange = async (next: 'all' | 'review') => {
    if (next === 'review' && activeCategory !== 'ALL') {
      // 검수 대기는 카테고리와 무관하게 전부 보여야 하므로 전체를 다시 불러온다
      setActiveCategory('ALL');
      await fetchPopups('ALL');
    }
    setView(next);
  };

  const handleReview = async (id: string) => {
    try {
      const res = await fetch(`/api/admin/popups/${id}/review`, { method: 'POST' });
      if (!res.ok) throw new Error();
      const data = await res.json();
      setPopups(prev => prev.map(p => (
        p.id === id && p.autoPublication
          ? { ...p, autoPublication: { ...p.autoPublication, reviewedAt: data.reviewedAt } }
          : p
      )));
    } catch {
      alert('검수 완료 처리에 실패했습니다.');
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`정말로 '${name}' 팝업을 삭제하시겠습니까?`)) {
      return;
    }
    try {
      const res = await fetch(`/api/admin/popups/${id}`, { method: 'DELETE' });
      if (res.ok) {
        setPopups(prev => prev.filter(p => p.id !== id));
      } else {
        alert('삭제에 실패했습니다.');
      }
    } catch (error) {
      console.error('Failed to delete popup:', error);
      alert('삭제에 실패했습니다.');
    }
  };

  const handleDeleteReview = async (reviewId: string, popupId: string) => {
    if (!confirm('이 리뷰를 삭제하시겠습니까?')) return;
    try {
      const res = await fetch(`/api/admin/reviews/${reviewId}`, { method: 'DELETE' });
      if (res.ok) {
        setPopups(prev => prev.map(p => {
          if (p.id === popupId) {
            return { ...p, reviews: p.reviews?.filter((r: any) => r.id !== reviewId) || [] };
          }
          return p;
        }));
      } else {
        alert('리뷰 삭제에 실패했습니다.');
      }
    } catch (error) {
      alert('오류가 발생했습니다.');
    }
  };

  const handleUpdate = async (id: string, data: PopupFormData) => {
    try {
      const cImg = data.cardImage?.trim() || '';
      const dImg = data.detailImage?.trim() || '';
      const images = (cImg || dImg) ? [cImg || dImg, dImg || cImg] : [];

      const payload = {
        ...data,
        images,
      };

      const res = await fetch(`/api/admin/popups/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || '수정에 실패했습니다.');
      }

      const updated = await res.json();
      setPopups(prev => prev.map(p => (
        p.id !== id && updated.brand && p.brand?.id === updated.brand.id
          // 파트너 여부는 브랜드 단위 값이므로 같은 브랜드의 다른 팝업 행도 함께 갱신
          ? { ...p, brand: updated.brand }
          : p.id === id
          ? {
              ...updated,
              reviews: p.reviews,
              autoPublication: p.autoPublication
                ? { ...p.autoPublication, reviewedAt: p.autoPublication.reviewedAt ?? new Date().toISOString() }
                : null,
            }
          : p
      )));
      setEditingId(null);
      alert('수정되었습니다.');
    } catch (error: any) {
      throw error;
    }
  };

  return (
    <div>
      {/* Header and Filter */}
      <div className="flex items-center justify-between mb-8">
        <h1 className="font-display text-3xl">전체 팝업 관리</h1>
        <Link 
          href="/admin/new"
          className="px-4 py-2 bg-brandYellow border-2 border-ink font-bold shadow-[2px_2px_0_theme(colors.ink)] hover:bg-yellow-400 active:translate-y-[2px] active:translate-x-[2px] active:shadow-none transition-all"
        >
          + 새 팝업 등록
        </Link>
      </div>

      <div className="flex gap-2 pb-4">
        <button
          onClick={() => handleViewChange('all')}
          className={`px-4 py-2 font-bold border-2 border-ink shadow-[2px_2px_0_theme(colors.ink)] transition-colors ${
            view === 'all' ? 'bg-ink text-white shadow-none translate-x-[2px] translate-y-[2px]' : 'bg-white text-ink hover:bg-neutral-100'
          }`}
        >
          전체
        </button>
        <button
          onClick={() => handleViewChange('review')}
          className={`px-4 py-2 font-bold border-2 border-ink shadow-[2px_2px_0_theme(colors.ink)] transition-colors ${
            view === 'review' ? 'bg-ink text-white shadow-none translate-x-[2px] translate-y-[2px]' : 'bg-white text-ink hover:bg-neutral-100'
          }`}
        >
          자동등록 검수 대기
          <span className={`ml-2 px-1.5 py-0.5 border-2 border-ink text-xs ${pendingReviewCount > 0 ? 'bg-brandRed text-white' : 'bg-neutral-100 text-ink'}`}>
            {pendingReviewCount}
          </span>
        </button>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-4 mb-4 hide-scrollbar">
        {CATEGORIES.map(cat => (
          <button
            key={cat.id}
            onClick={() => handleCategoryChange(cat.id)}
            className={`px-4 py-2 font-bold border-2 border-ink shadow-[2px_2px_0_theme(colors.ink)] whitespace-nowrap transition-colors ${
              activeCategory === cat.id ? 'bg-ink text-white shadow-none translate-x-[2px] translate-y-[2px]' : 'bg-white text-ink hover:bg-neutral-100'
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {/* List */}
      <div className="flex flex-col gap-4">
        {loading ? (
          <div className="p-8 bg-white border-2 border-ink text-center font-bold">로딩 중...</div>
        ) : displayedPopups.length === 0 ? (
          <div className="p-8 bg-white border-2 border-ink text-center font-bold">
            {view === 'review' ? '검수 대기 중인 자동등록 팝업이 없습니다.' : '등록된 팝업이 없습니다.'}
          </div>
        ) : (
          displayedPopups.map(popup => (
            <div key={popup.id} id={`popup-${popup.id}`} className="bg-white border-2 border-ink shadow-[4px_4px_0_theme(colors.ink)] scroll-mt-4">
              <div className="p-4 flex items-center justify-between border-b-2 border-ink">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="px-2 py-0.5 bg-neutral-200 border-2 border-ink text-[10px] font-bold">
                      {CATEGORIES.find(c => c.id === popup.category)?.label || popup.category}
                    </span>
                    <span className={`px-2 py-0.5 border-2 border-ink text-[10px] font-bold ${
                      popup.status === 'ongoing' ? 'bg-brandRed text-white' : 
                      popup.status === 'ended' ? 'bg-neutral-400 text-white' : 
                      'bg-brandYellow text-ink'
                    }`}>
                      {popup.status === 'ongoing' ? '진행중' : popup.status === 'ended' ? '종료' : '예정'}
                    </span>
                    {popup.isSponsored && (() => {
                      const state = sponsorState(popup);
                      const until = popup.sponsoredUntil ? new Date(popup.sponsoredUntil).toISOString().slice(5, 10).replace('-', '.') : '';
                      return state === 'expired' ? (
                        <span className="px-2 py-0.5 bg-neutral-300 text-neutral-600 border-2 border-neutral-500 text-[10px] font-bold" title="스폰서 기간이 끝나 일반 팝업으로 표시 중입니다">
                          광고 종료 ~{until}
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 bg-ink text-brandYellow border-2 border-ink text-[10px] font-bold">
                          스폰서 AD{until ? ` ~${until}` : ' · 무기한'}
                        </span>
                      );
                    })()}
                    {popup.brand?.isPartner && (
                      <span className="px-2 py-0.5 bg-brandBlue text-white border-2 border-ink text-[10px] font-bold">
                        파트너
                      </span>
                    )}
                    {popup.autoPublication && (
                      <span className="px-2 py-0.5 bg-brandBlue text-white border-2 border-ink text-[10px] font-bold">
                        자동등록
                      </span>
                    )}
                    {isPendingReview(popup) && (
                      <span className="px-2 py-0.5 bg-brandYellow text-ink border-2 border-ink text-[10px] font-bold">
                        검수 대기
                      </span>
                    )}
                  </div>
                  <h2 className="font-bold text-lg">{popup.name}</h2>
                  <p className="text-sm text-neutral-600 font-mono">
                    {new Date(popup.startDate).toLocaleDateString()} ~ {popup.endDate ? new Date(popup.endDate).toLocaleDateString() : ''}
                  </p>
                  {popup.autoPublication && (
                    <p className="text-xs text-neutral-600 mt-1">
                      {popup.address}
                      {popup.sourceUrl && (
                        <a
                          href={popup.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="ml-2 font-bold text-brandBlue underline"
                        >
                          출처 열기 ↗
                        </a>
                      )}
                    </p>
                  )}
                </div>
                
                <div className="flex gap-2">
                  {isPendingReview(popup) && (
                    <button
                      onClick={() => handleReview(popup.id)}
                      className="px-3 py-1.5 bg-brandBlue text-white border-2 border-ink font-bold text-sm hover:opacity-90 transition-opacity"
                    >
                      검수 완료
                    </button>
                  )}
                  <button 
                    onClick={() => {
                      setExpandedReviewId(expandedReviewId === popup.id ? null : popup.id);
                      setEditingId(null);
                    }}
                    className="px-3 py-1.5 bg-brandYellow border-2 border-ink font-bold text-sm hover:bg-yellow-400 transition-colors"
                  >
                    리뷰 관리 ({popup.reviews?.length || 0})
                  </button>
                  <button 
                    onClick={() => {
                      setEditingId(editingId === popup.id ? null : popup.id);
                      setExpandedReviewId(null);
                    }}
                    className="px-3 py-1.5 bg-neutral-100 border-2 border-ink font-bold text-sm hover:bg-neutral-200 transition-colors"
                  >
                    {editingId === popup.id ? '닫기' : '수정'}
                  </button>
                  <button 
                    onClick={() => handleDelete(popup.id, popup.name)}
                    className="px-3 py-1.5 bg-white border-2 border-ink text-brandRed font-bold text-sm hover:bg-red-50 transition-colors"
                  >
                    삭제
                  </button>
                </div>
              </div>

              {expandedReviewId === popup.id && (
                <div className="p-4 bg-neutral-50 border-b-2 border-ink">
                  <h3 className="font-bold mb-3">리뷰 목록</h3>
                  {(!popup.reviews || popup.reviews.length === 0) ? (
                    <p className="text-sm text-neutral-500">작성된 리뷰가 없습니다.</p>
                  ) : (
                    <div className="flex flex-col gap-3">
                      {popup.reviews.map((review: any) => (
                        <div key={review.id} className="bg-white p-3 border-2 border-ink flex items-start justify-between gap-4">
                          <div>
                            <div className="flex items-center gap-2 mb-1">
                              <span className="font-bold text-sm">{review.nickname}</span>
                              <span className="text-brandYellow text-xs">{'★'.repeat(review.rating)}</span>
                              <span className="text-xs text-neutral-400 font-mono">
                                {new Date(review.createdAt).toLocaleString()}
                              </span>
                            </div>
                            <p className="text-sm whitespace-pre-wrap">{review.comment}</p>
                          </div>
                          <button 
                            onClick={() => handleDeleteReview(review.id, popup.id)}
                            className="shrink-0 px-2 py-1 text-xs font-bold text-brandRed border-2 border-brandRed hover:bg-red-50 transition-colors"
                          >
                            삭제
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {editingId === popup.id && (
                <AdminPopupForm 
                  initialData={{
                    ...popup,
                    startDate: new Date(popup.startDate).toISOString().split('T')[0],
                    endDate: popup.endDate ? new Date(popup.endDate).toISOString().split('T')[0] : '',
                    cardImage: popup.images?.[0] || '',
                    detailImage: popup.images?.[1] || '',
                    brand: popup.brand?.name || '',
                    isPartner: !!popup.brand?.isPartner,
                    sponsoredUntil: popup.sponsoredUntil ? new Date(popup.sponsoredUntil).toISOString().split('T')[0] : '',
                  }}
                  onSubmit={(data) => handleUpdate(popup.id, data)}
                  onCancel={() => setEditingId(null)}
                  submitLabel="저장하기"
                />
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
