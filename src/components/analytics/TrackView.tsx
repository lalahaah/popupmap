'use client';

import { useEffect } from 'react';
import { trackPopupEvent } from '@/lib/track';

/** 서버 컴포넌트 페이지에서 팝업 조회 이벤트를 1회 발생시키는 보이지 않는 컴포넌트 */
export function TrackView({ popupId }: { popupId: string }) {
  useEffect(() => {
    trackPopupEvent(popupId, 'view');
  }, [popupId]);

  return null;
}
