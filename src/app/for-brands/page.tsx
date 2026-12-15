import type { Metadata } from 'next';
import Link from 'next/link';
import React from 'react';
import { BrandInquiryForm } from '@/components/forms/BrandInquiryForm';

export const metadata: Metadata = {
  title: '브랜드 광고·제휴 문의 | 팝업맵',
  description: '팝업맵 지도와 목록 맨 위에 내 팝업을 노출하세요. 스폰서 노출(AD), 공식 파트너 뱃지, 팝업 운영·홍보 대행 문의를 받습니다.',
  alternates: { canonical: '/for-brands' },
};

const products = [
  {
    badge: 'AD',
    badgeClass: 'bg-ink text-brandYellow',
    title: '스폰서 노출',
    points: [
      '목록 맨 위에 고정 (최대 3개 슬롯)',
      '지도에 노란색 큰 AD 핀으로 강조',
      '카드·상세 페이지에 "AD 광고" 표시 (표시·광고 규정 준수)',
    ],
    note: '팝업이 종료되면 상단 고정과 강조는 자동으로 해제됩니다.',
  },
  {
    badge: 'PARTNER',
    badgeClass: 'bg-brandBlue text-white',
    title: '공식 파트너 뱃지',
    points: [
      '브랜드의 모든 팝업 카드·상세 페이지에 "공식 파트너" 뱃지 표시',
      '팝업이 종료된 뒤에도 브랜드의 다른 팝업에 계속 표시',
    ],
    note: '스폰서 노출과 함께, 또는 따로 이용할 수 있습니다.',
  },
  {
    badge: 'OPS',
    badgeClass: 'bg-brandYellow text-ink',
    title: '팝업 운영·홍보 대행',
    points: [
      '팝업 등록 정보 정리와 업데이트 대행',
      '온라인 홍보 방향 상담',
    ],
    note: '진행 범위와 비용은 문의 내용을 확인한 뒤 안내드립니다.',
  },
];

export default function ForBrandsPage() {
  return (
    <div className="min-h-screen bg-paper text-ink p-6 sm:p-10 flex justify-center">
      <div className="w-full max-w-3xl">
        <div className="mb-8">
          <Link href="/" className="text-brandBlue font-bold hover:underline">
            &larr; 지도로 돌아가기
          </Link>
        </div>

        <header className="mb-10">
          <p className="font-mono text-xs font-bold text-brandRed mb-2">FOR BRANDS</p>
          <h1 className="font-display text-3xl sm:text-4xl leading-tight mb-4">
            내 팝업을 지도에서<br />가장 먼저 보여드립니다
          </h1>
          <p className="text-sm font-sans leading-relaxed text-neutral-700">
            팝업맵은 전국 팝업스토어의 오픈·마감 일정을 지도와 목록으로 보여주는 서비스입니다.
            팝업을 준비 중이거나 진행 중인 브랜드라면 아래 노출 상품을 확인하고 문의를 남겨주세요.
          </p>
        </header>

        <section className="mb-12" aria-labelledby="products-title">
          <h2 id="products-title" className="font-display text-xl mb-4">노출 상품</h2>
          <div className="grid gap-4">
            {products.map(p => (
              <article key={p.title} className="bg-white border-2 border-ink shadow-[4px_4px_0_theme(colors.ink)] p-5">
                <div className="flex items-center gap-3 mb-3">
                  <span className={`px-2 py-0.5 text-[11px] font-mono font-bold border border-ink ${p.badgeClass}`}>{p.badge}</span>
                  <h3 className="font-bold text-lg">{p.title}</h3>
                </div>
                <ul className="list-disc pl-5 text-sm font-sans leading-relaxed space-y-1">
                  {p.points.map(point => <li key={point}>{point}</li>)}
                </ul>
                <p className="mt-3 text-xs text-neutral-500 font-medium">{p.note}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="mb-12" aria-labelledby="flow-title">
          <h2 id="flow-title" className="font-display text-xl mb-4">진행 순서</h2>
          <ol className="grid sm:grid-cols-3 gap-3 text-sm font-sans">
            {[
              ['1', '문의 접수', '아래 양식으로 문의를 남겨주세요.'],
              ['2', '확인 및 안내', '입력하신 이메일로 노출 방식과 일정을 안내드립니다.'],
              ['3', '노출 시작', '협의가 끝나면 팝업맵에 반영됩니다.'],
            ].map(([n, t, d]) => (
              <li key={n} className="bg-white border-2 border-ink p-4">
                <span className="font-mono text-xs font-bold text-brandRed">STEP {n}</span>
                <p className="font-bold mt-1">{t}</p>
                <p className="text-xs text-neutral-600 mt-1 leading-relaxed">{d}</p>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="inquiry-title">
          <h2 id="inquiry-title" className="font-display text-xl mb-4">광고·제휴 문의</h2>
          <BrandInquiryForm />
        </section>
      </div>
    </div>
  );
}
