import { sanitizeAttr, sourceFromReferrer } from '@/lib/attribution';

export type PopupEventType = 'view' | 'outbound' | 'share';

type Attribution = { source: string | null; campaign: string | null };

const ATTR_KEY = 'pm_attr';

function readSaved(): Attribution | null {
  try {
    const raw = window.sessionStorage.getItem(ATTR_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return {
      source: sanitizeAttr(parsed?.source),
      campaign: sanitizeAttr(parsed?.campaign),
    };
  } catch {
    return null;
  }
}

/**
 * 유입 출처를 세션(탭) 단위로 1회 확정해 sessionStorage에 보관한다. (클라이언트 전용)
 * - URL에 utm_source가 있으면 항상 그 값으로 갱신 (같은 탭에서 새 링크로 들어온 경우)
 * - 없고 이미 저장된 출처가 있으면 유지 (지도 안 이동으로 쿼리가 사라져도 첫 유입을 보존)
 * - 둘 다 없으면 레퍼러 호스트를 고정 라벨(x/tiktok/…)로만 분류. 직접 유입은 null
 */
export function captureAttribution(): Attribution {
  if (typeof window === 'undefined') return { source: null, campaign: null };

  const params = new URLSearchParams(window.location.search);
  const utmSource = sanitizeAttr(params.get('utm_source'));
  const saved = readSaved();

  let attr: Attribution;
  if (utmSource) {
    attr = { source: utmSource, campaign: sanitizeAttr(params.get('utm_campaign')) };
  } else if (saved?.source) {
    return saved;
  } else {
    attr = {
      source: sourceFromReferrer(document.referrer, window.location.hostname),
      campaign: null,
    };
  }

  try {
    window.sessionStorage.setItem(ATTR_KEY, JSON.stringify(attr));
  } catch {
    // sessionStorage 차단 환경: 저장 없이 이번 호출에만 사용
  }
  return attr;
}

/**
 * 팝업 이벤트 전송 (클라이언트 전용). 실패해도 UX에 영향 없도록 조용히 무시.
 * - view: 같은 세션에서 같은 팝업은 1회만 집계 (sessionStorage 기반)
 * - outbound/share: 클릭마다 집계
 * - 유입 출처(source/campaign)가 있으면 함께 전송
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
  const { source, campaign } = captureAttribution();
  const payload = JSON.stringify({ type, source, campaign });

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
