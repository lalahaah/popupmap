'use client';

import { useEffect } from 'react';
import { captureAttribution } from '@/lib/track';

/**
 * 첫 페이지 로드 시점에 유입 출처(UTM/레퍼러)를 확정해 둔다.
 * 지도 안에서 이동하며 URL 쿼리가 사라져도 이후 이벤트가 첫 유입 출처를 쓰도록 하기 위함.
 */
export function AttributionCapture() {
  useEffect(() => {
    captureAttribution();
  }, []);

  return null;
}
