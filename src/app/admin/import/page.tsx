import ImportClient from './ImportClient';

export const dynamic = 'force-dynamic';

export default function AdminImportPage() {
  return (
    <div className="min-h-screen bg-paper p-8">
      <div className="max-w-4xl mx-auto">
        <h1 className="font-display text-3xl mb-2">공식 일정 가져오기</h1>
        <p className="text-sm text-neutral-600 mb-6 font-medium">
          백화점·몰·브랜드 <b>공식 페이지를 직접 읽고</b>, 팝업 일정이 적힌 부분을 복사해 붙여넣으세요. AI가 팝업별로 정리하고
          붙여넣은 글과 대조해 확인한 뒤, 고른 항목을 <b>승인 대기 목록</b>에 넣습니다(바로 게시되지 않습니다).
          검색은 하지 않고 붙여넣은 글만 사용합니다.
        </p>
        <ImportClient />
      </div>
    </div>
  );
}
