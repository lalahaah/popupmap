import type { Metadata } from 'next';
import Link from 'next/link';
import React from 'react';
import { CookieSettingsLink } from '@/components/analytics/CookieSettingsLink';

export const metadata: Metadata = {
  title: 'Privacy Policy | POPUPMAP',
  description: 'How POPUPMAP handles personal information and analytics data. English translation for convenience.',
  alternates: { canonical: '/en/privacy', languages: { en: '/en/privacy', ko: '/privacy' } },
};

// 한국어 방침(/privacy)의 편의 번역본 (STEP M-10). 내용은 한국어 방침과 같아야 하며, 한국어 방침을 고치면 이 페이지도 함께 고친다.
export default function PrivacyEnPage() {
  return (
    <div className="min-h-screen bg-paper text-ink p-6 sm:p-10 flex justify-center">
      <div className="w-full max-w-3xl">
        <div className="mb-8 flex items-center justify-between">
          <Link href="/en/this-week" className="text-brandBlue font-bold hover:underline">
            &larr; Back
          </Link>
          <a href="/privacy" hrefLang="ko" className="text-xs font-bold hover:underline">
            한국어
          </a>
        </div>
        <h1 className="text-2xl font-display font-bold mb-2">Privacy Policy</h1>
        <p className="text-xs text-neutral-600 mb-6">
          This is an English translation provided for convenience. If it differs from the Korean version, the Korean
          version prevails.
        </p>
        <div className="whitespace-pre-wrap text-sm leading-relaxed font-sans">
{`Lucifer Co., Ltd. (주식회사 루시퍼, the "Company") operates POPUPMAP (popupmap.app, the "Service"). In accordance with the Personal Information Protection Act of Korea, the Company protects users' personal information and handles related complaints promptly, as set out in this policy.

1. Personal information collected and how it is collected
- When submitting a pop-up tip (optional): email address or Instagram ID
- When writing a review: nickname (free text, not a real name)
- When sending an advertising / partnership inquiry: brand (company) name, contact person's name, email address (required), phone number (optional), inquiry details and preferred area / period (optional)
- Method: entered directly by the user in the tip form, review form or advertising / partnership inquiry form of the Service

2. Purposes of collection and use
- Reviewing tips and, when necessary, contacting the submitter
- Receiving and responding to advertising / partnership inquiries
- Managing inappropriate reviews or tips
- Operating and improving the Service

3. Retention period
When a user requests deletion, or once the purpose of collection and use has been achieved, the information is destroyed without delay, unless it must be retained for a period required by law.
- Advertising / partnership inquiries: destroyed without delay one year after receipt. If an inquiry leads to a contract, contract and settlement records are kept for five years as required by law, and the inquiry-stage personal information is destroyed separately.

4. Provision to third parties
In principle, the Company does not provide users' personal information to outside parties, except where the user has given prior consent or the law provides otherwise.

5. Outsourcing and overseas transfer
The Company outsources the following processing to operate the Service, and personal information may be transferred overseas in the process.
- Supabase Inc. (database and file storage) — Asia Pacific (Tokyo) region
- Vercel Inc. (web hosting and server operation) — United States
- Kakao Corp. (map service) — Republic of Korea
The Company takes necessary measures so that these processors comply with applicable personal information protection laws.

6. Rights of users and how to exercise them
Users may at any time request access to, correction of, or deletion of their personal information by contacting the address below, and the Company will act without delay.

7. Cookies and automatic collection tools
The Service may use cookies for user convenience. Users can refuse cookies in their browser settings, in which case some features of the Service may be limited.
To improve the Service, the Company uses Vercel Web Analytics and Google Analytics to collect visit statistics (page views, device and browser type and other non-identifying information). The number of views, outbound link clicks and shares per pop-up, and the referral channel (the UTM value in a link, or a category label of the referring site such as "x" or "tiktok", used to tell advertising and posts apart), are stored only as aggregate values that cannot identify an individual.
For visitors in the United Kingdom, the EU/EEA and Switzerland, the Company uses Google Analytics only with your consent (before you consent, Google Analytics is not loaded and its cookies are not set). In other regions, Google Analytics is also not used if you decline. Your choice is stored in your browser (local storage) and you can change or withdraw it at any time through "Cookie settings" below; withdrawing deletes Google Analytics cookies already stored. To decide whether consent is needed, the Company does not store your country; only a yes/no result is kept in your browser for 24 hours.

8. Security measures
The Company takes technical and administrative measures, such as access control and encryption, to protect personal information.

9. Privacy officer
- Name: Lucifer
- Email: hello@popupmap.app

10. Effective date
This policy takes effect on August 8, 2026.
(Revised December 15, 2026: added items collected and retention period for advertising / partnership inquiries)
(Revised December 20, 2026: clarified aggregation of referral channels)
(Revised December 20, 2026: added cookie consent for visitors in the United Kingdom, the EU/EEA and Switzerland)

Company: Lucifer Co., Ltd. (주식회사 루시퍼)
Business registration number: 109-87-01189
Address: 4F Unit A-73, 34 Sujiro 342beon-gil, Suji-gu, Yongin-si, Gyeonggi-do, Republic of Korea (Pungdeokcheon-dong)`}
        </div>
        <p className="mt-6 text-sm">
          <CookieSettingsLink label="Cookie settings" className="font-bold text-brandBlue" />
        </p>
      </div>
    </div>
  );
}
