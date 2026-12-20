import { prisma } from '@/lib/prisma';
import { EN, sourceHashOf } from '@/lib/translation';
import TranslationsClient, { type TranslationRow } from './TranslationsClient';

// Server Component
export const dynamic = 'force-dynamic';

export default async function AdminTranslationsPage() {
  let rows: TranslationRow[] = [];
  let tableMissing = false;

  try {
    const popups = await prisma.popup.findMany({
      where: { status: { not: 'ended' } },
      orderBy: [{ endDate: 'asc' }, { startDate: 'asc' }],
      select: {
        id: true,
        name: true,
        description: true,
        address: true,
        startDate: true,
        endDate: true,
        translations: { where: { locale: EN }, take: 1 },
      },
    });
    rows = popups.map(p => {
      const t = p.translations[0];
      return {
        id: p.id,
        name: p.name,
        description: p.description ?? '',
        address: p.address,
        startDate: p.startDate.toISOString().slice(0, 10),
        endDate: p.endDate ? p.endDate.toISOString().slice(0, 10) : null,
        en: t
          ? {
              name: t.name,
              description: t.description ?? '',
              address: t.address ?? '',
              published: !!t.reviewedAt,
              // 번역한 뒤 한국어 원문(이름·설명·주소)이 바뀌었는지
              stale: !!t.sourceHash && t.sourceHash !== sourceHashOf(p),
            }
          : null,
      };
    });
  } catch (error) {
    // PopupTranslation 마이그레이션 전에는 안내 문구만 보여준다
    console.error('[admin/translations] PopupTranslation 조회 실패 (마이그레이션 필요?):', error);
    tableMissing = true;
  }

  return (
    <div className="min-h-screen bg-paper p-8">
      <div className="max-w-5xl mx-auto">
        <h1 className="font-display text-3xl mb-2">영문 번역 (Translations)</h1>
        <p className="text-sm text-neutral-600 mb-6 font-medium">
          진행·예정 팝업의 영문 이름·주소·설명을 AI로 초안을 만들고, <b>직접 검수한 뒤 공개</b>합니다.
          공개한 팝업만 영문판(<code>/en/…</code>)에 노출됩니다. 브랜드명·날짜·주소가 정확한지 꼭 확인하세요.
        </p>
        {tableMissing ? (
          <div className="p-8 bg-white border-2 border-ink font-bold">
            번역 테이블이 아직 준비되지 않았습니다. Supabase에 PopupTranslation 마이그레이션 SQL
            (<code>20261220000000_add_popup_translation</code>)을 먼저 실행해주세요.
          </div>
        ) : (
          <TranslationsClient initialRows={rows} />
        )}
      </div>
    </div>
  );
}
