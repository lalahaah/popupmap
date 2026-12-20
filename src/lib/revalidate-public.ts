import { revalidatePath } from 'next/cache';

// 팝업이 추가·수정·삭제·상태 변경됐을 때 ISR 캐시(STEP M-7)를 즉시 비워 공개 페이지에 바로 반영한다.
// 실패해도 본래 작업(저장)은 성공으로 처리해야 하므로 오류는 삼키고 로그만 남긴다 — 최악의 경우 5분 뒤 자동 갱신된다.
// 주의: GET /api/popups(지도 목록)는 CDN 헤더 캐시(최대 1~3분)라 여기서 비울 수 없다.
export function revalidatePublicPopupPages(popupIds?: string | string[]) {
  try {
    revalidatePath('/this-week');
    revalidatePath('/closing-soon');
    revalidatePath('/area/[slug]', 'page');
    // 영문판(STEP M-10)
    revalidatePath('/en');
    revalidatePath('/en/this-week');
    revalidatePath('/en/closing-soon');
    revalidatePath('/en/area/[slug]', 'page');
    revalidatePath('/sitemap.xml');
    const ids = popupIds === undefined ? [] : Array.isArray(popupIds) ? popupIds : [popupIds];
    for (const id of ids) {
      revalidatePath(`/popup/${id}`);
      revalidatePath(`/en/popup/${id}`);
    }
  } catch (error) {
    console.error('revalidatePublicPopupPages failed:', error);
  }
}
