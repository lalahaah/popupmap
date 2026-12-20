'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import {
  CONSENT_KEY,
  GEO_CACHE_KEY,
  GEO_CACHE_MS,
  OPEN_CONSENT_EVENT,
} from '@/lib/consent';

// GA4 로더 + 쿠키 동의 배너 (STEP M-11)
// - 영국·EU/EEA·스위스(또는 지역을 알 수 없음)에서는 동의 전에는 GA 스크립트를 아예 로드하지 않는다(쿠키 없음).
// - 그 밖의 지역은 기존처럼 바로 로드한다. 사용자가 명시적으로 거부한 경우는 지역과 무관하게 로드하지 않는다.
// - NEXT_PUBLIC_GA_ID가 없으면 아무것도 하지 않는다(배너도 없음). Vercel Web Analytics는 쿠키를 쓰지 않아 대상이 아니다.
// - 검색엔진·미리보기 봇에는 배너도 GA도 띄우지 않는다.

const GA_ID = process.env.NEXT_PUBLIC_GA_ID;
const BOT_UA = /bot|crawl|spider|slurp|headless|lighthouse|preview|facebookexternalhit/i;

type Stored = 'granted' | 'denied' | null;

function readConsent(): Stored {
  try {
    const v = window.localStorage.getItem(CONSENT_KEY);
    return v === 'granted' || v === 'denied' ? v : null;
  } catch {
    return null;
  }
}

function writeConsent(value: 'granted' | 'denied') {
  try {
    window.localStorage.setItem(CONSENT_KEY, value);
  } catch {
    // 저장이 막힌 환경: 이번 방문에만 적용
  }
}

/** 동의가 필요한 지역인지: 24시간 캐시를 쓰고, 조회에 실패하면 "필요함"으로 본다 */
async function resolveRequired(): Promise<boolean> {
  try {
    const cached = JSON.parse(window.localStorage.getItem(GEO_CACHE_KEY) || 'null');
    if (cached && typeof cached.required === 'boolean' && Date.now() - cached.ts < GEO_CACHE_MS) {
      return cached.required;
    }
  } catch {
    // 캐시 무시
  }
  try {
    const res = await fetch('/api/geo', { cache: 'no-store' });
    if (!res.ok) return true;
    const { required } = await res.json();
    const value = required !== false;
    try {
      window.localStorage.setItem(GEO_CACHE_KEY, JSON.stringify({ required: value, ts: Date.now() }));
    } catch {
      // ignore
    }
    return value;
  } catch {
    return true;
  }
}

function loadGa() {
  const w = window as any;
  if (!GA_ID || w.__pmGaLoaded) return;
  w.__pmGaLoaded = true;
  w[`ga-disable-${GA_ID}`] = false;
  w.dataLayer = w.dataLayer || [];
  w.gtag = function gtag() {
    // gtag.js는 배열이 아니라 arguments 객체를 기대한다
    // eslint-disable-next-line prefer-rest-params
    w.dataLayer.push(arguments);
  };
  w.gtag('js', new Date());
  w.gtag('config', GA_ID);
  const script = document.createElement('script');
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA_ID)}`;
  document.head.appendChild(script);
}

/** 거부/철회: 이후 GA 전송을 막고, 이미 심어진 GA 쿠키를 지운다 */
function disableGa() {
  const w = window as any;
  if (GA_ID) w[`ga-disable-${GA_ID}`] = true;
  const host = window.location.hostname;
  const parts = host.split('.');
  const domains = new Set<string | undefined>([undefined, host]);
  for (let i = 0; i < parts.length - 1; i++) domains.add('.' + parts.slice(i).join('.'));
  for (const pair of document.cookie.split(';')) {
    const name = pair.split('=')[0].trim();
    if (!/^(_ga|_gid|_gat)/.test(name)) continue;
    for (const domain of Array.from(domains)) {
      document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${domain ? `; domain=${domain}` : ''}`;
    }
  }
}

export function AnalyticsConsent() {
  const [show, setShow] = useState(false);
  const pathname = usePathname() || '/';
  const isEnglish = pathname === '/en' || pathname.startsWith('/en/');

  useEffect(() => {
    if (!GA_ID || BOT_UA.test(navigator.userAgent)) return;

    let cancelled = false;
    (async () => {
      const stored = readConsent();
      if (stored === 'granted') return loadGa();
      if (stored === 'denied') return; // 명시적 거부는 지역과 무관하게 존중
      const required = await resolveRequired();
      if (cancelled) return;
      if (required) setShow(true);
      else loadGa();
    })();

    const reopen = () => setShow(true);
    window.addEventListener(OPEN_CONSENT_EVENT, reopen);
    return () => {
      cancelled = true;
      window.removeEventListener(OPEN_CONSENT_EVENT, reopen);
    };
  }, []);

  if (!GA_ID || !show) return null;

  const accept = () => {
    writeConsent('granted');
    setShow(false);
    loadGa();
    (window as any)[`ga-disable-${GA_ID}`] = false;
  };
  const decline = () => {
    writeConsent('denied');
    setShow(false);
    disableGa();
  };

  const btn = 'px-4 py-2 text-xs font-bold border-2 border-ink bg-white hover:bg-brandYellow transition-colors';

  return (
    <div
      role="dialog"
      aria-label={isEnglish ? 'Cookie consent' : '쿠키 동의 · Cookie consent'}
      className="fixed inset-x-0 bottom-0 z-[9999] p-3 sm:p-4 pointer-events-none"
    >
      <div className="pointer-events-auto mx-auto max-w-2xl bg-paper border-2 border-ink shadow-[4px_4px_0_theme(colors.ink)] p-4 text-xs leading-relaxed text-ink">
        {!isEnglish && (
          <p className="mb-1">
            방문 통계를 위해 Google Analytics 쿠키를 사용합니다. 동의하신 경우에만 사용하며, 언제든 철회할 수 있습니다.
          </p>
        )}
        <p>
          We use Google Analytics cookies to understand how visitors use POPUPMAP. They are set only if you accept, and
          you can change your choice at any time.{' '}
          <a href={isEnglish ? '/en/privacy' : '/privacy'} className="underline font-bold">
            {isEnglish ? 'Privacy Policy' : '개인정보처리방침 / Privacy Policy'}
          </a>
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button onClick={accept} className={btn}>
            {isEnglish ? 'Accept' : '동의 · Accept'}
          </button>
          <button onClick={decline} className={btn}>
            {isEnglish ? 'Decline' : '거부 · Decline'}
          </button>
        </div>
      </div>
    </div>
  );
}
