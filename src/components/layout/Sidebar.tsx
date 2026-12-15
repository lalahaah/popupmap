'use client';

import React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { FilterChips } from '../list/FilterChips';
import { PopupCard } from '../list/PopupCard';
import { Popup } from '@/types/popup';
import { SORT_TABS } from '@/lib/constants';

interface SidebarProps {
  popups: Popup[];
  category: string;
  onCategoryChange: (category: string) => void;
  sortBy: string;
  onSortChange: (sort: string) => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  onSelectPopup: (popup: Popup) => void;
  onOpenSubmissionForm: () => void;
  highlightedPopupId?: string | null;
  showEnded: boolean;
  onShowEndedChange: (show: boolean) => void;
}

export function Sidebar({ popups, category, onCategoryChange, sortBy, onSortChange, searchQuery, onSearchChange, onSelectPopup, onOpenSubmissionForm, highlightedPopupId, showEnded, onShowEndedChange }: SidebarProps) {

  const newCount = popups.filter(p => {
    if (!p.startDate) return false;
    const today = new Date();
    today.setHours(0,0,0,0);
    const start = new Date(p.startDate);
    start.setHours(0,0,0,0);
    const diffDays = Math.ceil((today.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
    return diffDays >= 0 && diffDays <= 1;
  }).length;

  const closingSoonCount = popups.filter(p => {
    if (!p.endDate) return false;
    const today = new Date();
    today.setHours(0,0,0,0);
    const end = new Date(p.endDate);
    end.setHours(0,0,0,0);
    const diffDays = Math.ceil((end.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    return diffDays >= 0 && diffDays <= 3;
  }).length;

  return (
    <aside className="hidden md:flex desktop-sidebar w-[420px] h-full border-r-2 border-ink bg-paper flex-col z-20">
      {/* Header */}
      <div className="p-5 border-b-2 border-ink">
        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <Image src="/logo.svg" alt="Logo" width={32} height={32} />
              <h1 className="font-display text-2xl tracking-tight">POPUP MAP</h1>
            </div>
            <p className="text-xs font-bold mt-1 text-neutral-500">지금 진짜 열려있는 팝업만</p>
          </div>
          <div className="stub px-3 py-2 text-xs font-mono font-bold">D+0</div>
        </div>

        {/* status banner */}
        <div className="mt-4 border-2 border-ink bg-brandYellow px-4 py-3 flex items-center justify-between">
          <div>
            <p className="text-xs font-bold">오늘 새로 오픈</p>
            <p className="font-display text-lg leading-none mt-1">{newCount}곳</p>
          </div>
          <div className="text-right">
            <p className="text-xs font-bold">이번주 마감임박</p>
            <p className="font-display text-lg leading-none mt-1 text-brandRed">{closingSoonCount}곳</p>
          </div>
        </div>
      </div>

      {/* Search */}
      <div className="px-5 pt-4">
        <div className="flex items-center gap-2 border-2 border-ink px-3 py-2.5">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          <input 
            type="text" 
            placeholder="브랜드 또는 지역 검색" 
            className="w-full bg-transparent outline-none text-sm font-medium placeholder:text-neutral-400" 
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
          />
        </div>
      </div>

      {/* Category chips */}
      <FilterChips selectedCategory={category} onFilterChange={onCategoryChange} />

      {/* Sort tabs */}
      <div className="px-5 pt-4 pb-2 flex items-center justify-between border-b-2 border-ink">
        <div className="flex gap-4 text-sm font-bold">
          {SORT_TABS.map(tab => (
            <button
              key={tab.value}
              onClick={() => onSortChange(tab.value)}
              className={`pb-2 ${sortBy === tab.value ? 'border-b-[3px] border-brandRed text-ink' : 'text-neutral-400'}`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-3">
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input 
              type="checkbox" 
              className="w-3.5 h-3.5 accent-ink cursor-pointer"
              checked={showEnded}
              onChange={(e) => onShowEndedChange(e.target.checked)}
            />
            <span className="text-xs font-bold text-neutral-500">지난 팝업도 함께 보기</span>
          </label>
          <span className="text-xs font-mono font-bold text-neutral-500">({popups.length}곳)</span>
        </div>
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto scrollbar-hide px-5 py-4 space-y-4">
        {popups.map(popup => (
          <PopupCard 
            key={popup.id} 
            popup={popup} 
            onClick={() => onSelectPopup(popup)} 
            isHighlighted={highlightedPopupId === popup.id}
          />
        ))}
        {popups.length === 0 && (
          <div className="text-center py-10 text-sm font-bold text-neutral-500">
            검색 결과가 없습니다.
          </div>
        )}
      </div>

      {/* CTA */}
      <div className="p-5 border-t-2 border-ink">
        <button 
          onClick={onOpenSubmissionForm}
          className="w-full py-3 bg-brandRed text-white font-bold border-2 border-ink shadow-[4px_4px_0_theme(colors.ink)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-[2px_2px_0_theme(colors.ink)] transition-all"
        >
          + 팝업 제보하기
        </button>
        <div className="mt-4 text-center text-[10px] text-neutral-500 font-sans">
          <p>© 2026 주식회사 루시퍼 · hello@popupmap.app</p>
          <p className="mt-1">
            <Link href="/this-week" className="hover:underline font-bold">이번 주 팝업</Link>
            {" · "}
            <Link href="/closing-soon" className="hover:underline font-bold">마감 임박</Link>
            {" · "}
            <Link href="/for-brands" className="hover:underline font-bold">광고·제휴 문의</Link>
            {" · "}
            <Link href="/privacy" className="hover:underline">개인정보처리방침</Link>
            {" · "}
            <Link href="/terms" className="hover:underline">이용약관</Link>
          </p>
        </div>
      </div>
    </aside>
  );
}
