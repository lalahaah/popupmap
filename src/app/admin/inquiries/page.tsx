import { prisma } from '@/lib/prisma';
import InquiriesClient from './InquiriesClient';

// Server Component
export const dynamic = 'force-dynamic';

export default async function AdminInquiriesPage() {
  let inquiries: Awaited<ReturnType<typeof prisma.brandInquiry.findMany>> = [];
  let tableMissing = false;

  try {
    inquiries = await prisma.brandInquiry.findMany({ orderBy: { createdAt: 'desc' }, take: 200 });
  } catch (error) {
    // BrandInquiry 마이그레이션 전에는 안내 문구만 보여준다
    console.error('[admin/inquiries] BrandInquiry 조회 실패 (마이그레이션 필요?):', error);
    tableMissing = true;
  }

  // Date는 클라이언트 컴포넌트로 직접 넘기지 않고 문자열로 변환
  const serialized = inquiries.map(i => ({
    ...i,
    consentAt: i.consentAt.toISOString(),
    createdAt: i.createdAt.toISOString(),
  }));

  return (
    <div className="min-h-screen bg-paper p-8">
      <div className="max-w-4xl mx-auto">
        <h1 className="font-display text-3xl mb-8">브랜드 문의</h1>
        {tableMissing ? (
          <div className="p-8 bg-white border-2 border-ink font-bold">
            문의 테이블이 아직 준비되지 않았습니다. Supabase에 BrandInquiry 마이그레이션 SQL을 먼저 실행해주세요.
          </div>
        ) : (
          <InquiriesClient initialInquiries={serialized} />
        )}
      </div>
    </div>
  );
}
