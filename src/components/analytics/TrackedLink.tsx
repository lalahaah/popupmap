'use client';

import type { AnchorHTMLAttributes } from 'react';
import { trackPopupEvent, PopupEventType } from '@/lib/track';

interface TrackedLinkProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
  popupId: string;
  eventType?: PopupEventType;
}

/** 클릭 시 이벤트(기본: outbound)를 기록하는 외부 링크. 서버 컴포넌트에서 사용. */
export function TrackedLink({ popupId, eventType = 'outbound', onClick, ...rest }: TrackedLinkProps) {
  return (
    <a
      {...rest}
      onClick={(e) => {
        trackPopupEvent(popupId, eventType);
        onClick?.(e);
      }}
    />
  );
}
