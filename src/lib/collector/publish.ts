import { prisma } from '@/lib/prisma';
import { calculatePopupStatus } from '@/lib/status';
import { revalidatePublicPopupPages } from '@/lib/revalidate-public';
import { geocodeDetailed } from '@/lib/geocode';
import type { RawCandidate } from './llm';
import { isGoogleHost, type VerificationResult } from './verify';
import { GEMINI_MODEL, MAX_AUTO_DURATION_DAYS } from './config';

// 한국 본토+제주 대략 범위 (잘못된 지오코딩 결과 방어)
const KOREA_BOUNDS = { latMin: 33.0, latMax: 38.7, lngMin: 124.5, lngMax: 132.0 };

// 위치가 특정되지 않는 모호한 주소 표현
const VAGUE_ADDRESS = /일대|인근|근처|주변|미정|추후|비공개|공개\s*예정|장소\s*변경/;

const DAY_MS = 24 * 60 * 60 * 1000;

export interface RuleResult {
  ok: boolean;
  reason?: string;
}

function parseYmd(s: string | null | undefined): Date | null {
  if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  // 달력상 존재하지 않는 날짜(예: 2026-02-30)는 JS Date가 다음 달로 자동 보정하므로 직접 걸러낸다
  const [y, m, day] = s.split('-').map(Number);
  const check = new Date(Date.UTC(y, m - 1, day));
  if (check.getUTCFullYear() !== y || check.getUTCMonth() !== m - 1 || check.getUTCDate() !== day) return null;
  const d = new Date(`${s}T00:00:00+09:00`);
  return isNaN(d.getTime()) ? null : d;
}

/**
 * 자동 게시 가능 여부를 판정하는 순수 함수 (DB/네트워크 없음).
 * 보수적으로 설계: 하나라도 의심스러우면 승인 큐(사람 검수)로 보낸다.
 */
export function checkAutoPublishRules(
  cand: RawCandidate,
  verification: VerificationResult,
  effectiveUrl: string,
  todayKst: string
): RuleResult {
  if (verification.level !== 'verified') {
    return { ok: false, reason: `출처 검증 단계가 ${verification.level} (verified만 자동 게시)` };
  }

  if (verification.address?.matched !== true) {
    return {
      ok: false,
      reason: `출처 본문에서 주소를 확인하지 못함 (${verification.address?.detail ?? '주소 검증 정보 없음'})`,
    };
  }

  if (!effectiveUrl || isGoogleHost(effectiveUrl)) {
    return { ok: false, reason: '유효한 외부 출처 URL 없음' };
  }

  const name = (cand.name || '').trim();
  if (name.length < 2 || name.length > 80) {
    return { ok: false, reason: `이름 길이 이상 (${name.length}자)` };
  }

  const start = parseYmd(cand.startDate);
  const end = parseYmd(cand.endDate);
  if (!start) return { ok: false, reason: '시작일 파싱 실패' };
  if (!end) return { ok: false, reason: '종료일 없음 또는 파싱 실패 (종료일 없는 팝업은 사람이 확인)' };
  if (start.getTime() > end.getTime()) return { ok: false, reason: '시작일이 종료일보다 늦음' };

  const durationDays = Math.round((end.getTime() - start.getTime()) / DAY_MS) + 1;
  if (durationDays > MAX_AUTO_DURATION_DAYS) {
    return { ok: false, reason: `운영기간 ${durationDays}일 > ${MAX_AUTO_DURATION_DAYS}일 (파싱 오류 의심)` };
  }

  const today = parseYmd(todayKst);
  if (today && end.getTime() < today.getTime()) {
    return { ok: false, reason: '이미 종료된 팝업' };
  }

  const address = (cand.address || '').trim();
  if (address.length < 6) return { ok: false, reason: '주소가 너무 짧음' };
  if (VAGUE_ADDRESS.test(address)) return { ok: false, reason: '주소 표현이 모호함' };

  return { ok: true };
}

export type CoordsResult =
  | { ok: true; lat: number; lng: number }
  | { ok: false; reason: string };

/**
 * 자동 게시용 좌표 확보. 카카오 "주소검색" 매칭만 인정한다.
 * 키워드 검색으로 대체된 결과는 엉뚱한 장소일 수 있어 사람 검수로 보낸다.
 */
export async function resolveCoordsStrict(address: string): Promise<CoordsResult> {
  const result = await geocodeDetailed(address);
  if (!result) return { ok: false, reason: '지오코딩 실패 (주소를 찾지 못함 또는 KAKAO_REST_API_KEY 없음)' };
  if (result.method !== 'address') {
    return { ok: false, reason: '주소검색 매칭 실패 (키워드 대체 검색 결과는 자동 게시하지 않음)' };
  }
  const { lat, lng } = result;
  if (
    !Number.isFinite(lat) || !Number.isFinite(lng) ||
    lat < KOREA_BOUNDS.latMin || lat > KOREA_BOUNDS.latMax ||
    lng < KOREA_BOUNDS.lngMin || lng > KOREA_BOUNDS.lngMax
  ) {
    return { ok: false, reason: `좌표가 한국 범위를 벗어남 (${lat}, ${lng})` };
  }
  return { ok: true, lat, lng };
}

/**
 * 검증을 통과한 후보를 Popup으로 즉시 게시하고, 사후검수용 AutoPublication 레코드를 함께 만든다.
 * Popup + AutoPublication은 한 번의 쿼리(nested create)로 원자적으로 생성된다.
 * - sourceType은 'manual' 유지, isSponsored는 항상 false
 */
export async function publishAutoPopup(params: {
  candidate: RawCandidate;
  effectiveUrl: string;
  verification: VerificationResult;
  lat: number;
  lng: number;
}) {
  const { candidate, effectiveUrl, verification, lat, lng } = params;

  let brandId: string | null = null;
  if (candidate.brandName) {
    let brand = await prisma.brand.findFirst({ where: { name: candidate.brandName } });
    if (!brand) {
      brand = await prisma.brand.create({ data: { name: candidate.brandName } });
    }
    brandId = brand.id;
  }

  const startDate = new Date(candidate.startDate);
  const endDate = candidate.endDate ? new Date(candidate.endDate) : undefined;

  const created = await prisma.popup.create({
    data: {
      name: candidate.name.trim(),
      brandId,
      description: candidate.description || null,
      category: candidate.category,
      address: candidate.address.trim(),
      lat,
      lng,
      startDate,
      endDate,
      status: calculatePopupStatus(startDate, endDate),
      sourceType: 'manual',
      sourceUrl: effectiveUrl,
      images: [],
      isSponsored: false,
      autoPublication: {
        create: {
          meta: {
            model: GEMINI_MODEL,
            verification: verification.level,
            detail: verification.detail,
            addressCheck: verification.address?.detail ?? null,
            originalSourceUrl: candidate.sourceUrl,
            collectedAt: new Date().toISOString(),
          },
        },
      },
    },
    select: { id: true, name: true },
  });
  revalidatePublicPopupPages(created.id);
  return created;
}
