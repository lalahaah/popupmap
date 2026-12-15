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

// ── 노출수 (STEP M-9) ───────────────────────────────────────────────────
// 목록 카드/지도 핀이 "화면에 보인" 팝업 ID를 모아 한 번에 보낸다 (POST /api/impressions).
// 서버는 건수만 더하고 개인정보를 저장하지 않는다. 봇·관리자는 서버에서 제외한다.

export type ImpressionSurface = 'list' | 'map';

const IMPRESSION_URL = '/api/impressions';
const IMPRESSION_FLUSH_MS = 2000;
const IMPRESSION_CHUNK = 50; // 서버 상한(60)보다 작게

const impressionSeen = new Set<string>(); // sessionStorage가 막힌 환경에서도 같은 페이지 안 중복은 막는다
const impressionPending: Record<ImpressionSurface, Set<string>> = { list: new Set(), map: new Set() };
let impressionTimer: ReturnType<typeof setTimeout> | null = null;
let impressionListenersReady = false;

function sendImpressionBatch(surface: ImpressionSurface, ids: string[]) {
  const payload = JSON.stringify({ surface, ids });
  try {
    if (navigator.sendBeacon) {
      const blob = new Blob([payload], { type: 'application/json' });
      if (navigator.sendBeacon(IMPRESSION_URL, blob)) return;
    }
    fetch(IMPRESSION_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
      keepalive: true,
    }).catch(() => {});
  } catch {
    // 집계 실패는 사용자 경험에 영향이 없어야 한다
  }
}

function flushImpressions() {
  if (impressionTimer) {
    clearTimeout(impressionTimer);
    impressionTimer = null;
  }
  (['list', 'map'] as const).forEach((surface) => {
    const ids = Array.from(impressionPending[surface]);
    impressionPending[surface].clear();
    for (let i = 0; i < ids.length; i += IMPRESSION_CHUNK) {
      sendImpressionBatch(surface, ids.slice(i, i + IMPRESSION_CHUNK));
    }
  });
}

/**
 * 팝업 노출 1건 기록 (클라이언트 전용). 호출하는 쪽이 "1초 이상 보임" 조건을 확인한 뒤 부른다.
 * - 같은 방문(탭 세션)에서 같은 팝업·같은 노출면은 1회만 센다
 * - 숨김 탭에서는 세지 않는다
 * - 몇 초간 모았다가 한 번에 보낸다 (페이지를 떠날 때도 남은 건 전송)
 */
export function trackImpression(popupId: string, surface: ImpressionSurface): void {
  if (typeof window === 'undefined' || !popupId) return;
  if (document.visibilityState === 'hidden') return;

  const key = `pm_imp_${surface}_${popupId}`;
  if (impressionSeen.has(key)) return;
  try {
    if (window.sessionStorage.getItem(key)) {
      impressionSeen.add(key);
      return;
    }
    window.sessionStorage.setItem(key, '1');
  } catch {
    // sessionStorage 차단 환경: 메모리 기준으로만 중복을 막는다
  }
  impressionSeen.add(key);
  impressionPending[surface].add(popupId);

  if (!impressionListenersReady) {
    impressionListenersReady = true;
    window.addEventListener('pagehide', flushImpressions);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') flushImpressions();
    });
  }
  if (!impressionTimer) {
    impressionTimer = setTimeout(flushImpressions, IMPRESSION_FLUSH_MS);
  }
}

/** 노출로 인정하는 최소 "보인 시간"(ms) */
export const IMPRESSION_DWELL_MS = 1000;
