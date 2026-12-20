'use client';

import { OPEN_CONSENT_EVENT } from '@/lib/consent';

/** 쿠키 동의 배너를 다시 여는 링크 — 동의 철회를 동의만큼 쉽게 하기 위한 장치 (STEP M-11). GA를 쓰지 않으면 보이지 않는다. */
export function CookieSettingsLink({ label = 'Cookie settings', className = '' }: { label?: string; className?: string }) {
  if (!process.env.NEXT_PUBLIC_GA_ID) return null;
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new Event(OPEN_CONSENT_EVENT))}
      className={`hover:underline ${className}`}
    >
      {label}
    </button>
  );
}
