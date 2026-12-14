export type PopupEventType = 'view' | 'outbound' | 'share';

/**
 * 팝업 이벤트 전송 (클라이언트 전용). 실패해도 UX에 영향 없도록 조용히 무시.
 * - view: 같은 세션에서 같은 팝업은 1회만 집계 (sessionStorage 기반)
 * - outbound/share: 클릭마다 집계
 */
export function trackPopupEvent(popupId: string, type: PopupEventType): void {
  if (typeof window === 'undefined' || !popupId) return;

  if (type === 'view') {
    try {
      const key = `pm_view_${popupId}`;
      if (window.sessionStorage.getItem(key)) return;
      window.sessionStorage.setItem(key, '1');
    } catch {
      // sessionStorage 차단 환경: 중복 집계 감수
    }
  }

  const url = `/api/popups/${encodeURIComponent(popupId)}/events`;
  const payload = JSON.stringify({ type });

  try {
    if (navigator.sendBeacon) {
      const blob = new Blob([payload], { type: 'application/json' });
      if (navigator.sendBeacon(url, blob)) return;
    }
    fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
      keepalive: true,
    }).catch(() => {});
  } catch {
    // ignore
  }
}
