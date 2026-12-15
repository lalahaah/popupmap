import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";
import { calculatePopupStatus } from "@/lib/status";
import { geocode } from "@/lib/geocode";
import { resolveBrandId } from "@/lib/brand";
import { revalidatePublicPopupPages } from "@/lib/revalidate-public";
import { isDateOnly, isSponsorActive, normalizeSponsoredUntil } from "@/lib/sponsor";
import { todayKst } from "@/lib/kst";

export const dynamic = 'force-dynamic';

const PUBLIC_LIST_CACHE_CONTROL = 'public, max-age=0, s-maxage=60, stale-while-revalidate=120';

const popupSchema = z.object({
  name: z.string(),
  brandId: z.string().optional(),
  brand: z.string().optional(),
  description: z.string().optional(),
  category: z.enum(["FASHION", "BEAUTY", "FOOD", "GOODS", "EXHIBIT", "ETC"]),
  address: z.string(),
  lat: z.number().optional(),
  lng: z.number().optional(),
  startDate: z.string().transform((str) => new Date(str)),
  endDate: z.string().optional().transform((str) => str ? new Date(str) : undefined),
  status: z.enum(["upcoming", "ongoing", "ended"]).default("upcoming"),
  sourceType: z.enum(["manual", "user_submit", "brand_official"]),
  sourceUrl: z.string().optional(),
  images: z.array(z.string()).default([]),
  isSponsored: z.boolean().default(false),
  // 스폰서 종료일 "YYYY-MM-DD"(한국시간, 그 날 끝까지 광고). 비우면 무기한 (STEP M-9)
  sponsoredUntil: z.string().nullish().refine((v) => !v || isDateOnly(v), { message: "스폰서 종료일 형식이 올바르지 않습니다." }),
  isPartner: z.boolean().optional(),
});

export async function POST(req: Request) {
  try {
    const session = await auth();
    
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const parsedData = popupSchema.parse(body);

    const status = calculatePopupStatus(parsedData.startDate, parsedData.endDate);

    let lat = parsedData.lat;
    let lng = parsedData.lng;

    if (lat === undefined || lng === undefined) {
      const coords = await geocode(parsedData.address);
      if (!coords) {
        return NextResponse.json({ error: "주소의 위도/경도를 찾을 수 없습니다. 정확한 주소를 입력해주세요." }, { status: 400 });
      }
      lat = coords.lat;
      lng = coords.lng;
    }

    // 브랜드명으로 upsert. 신규 등록 폼은 기존 파트너 상태를 모르므로 해제(false)는 반영하지 않는다.
    let brandId = parsedData.brandId;
    if (parsedData.brand && !brandId) {
      brandId = await resolveBrandId(parsedData.brand, parsedData.isPartner, false);
    }

    const { brand: _brand, isPartner: _isPartner, sponsoredUntil: sponsoredUntilInput, ...dataForPopup } = parsedData;

    const popup = await prisma.popup.create({
      data: {
        ...dataForPopup,
        sponsoredUntil: normalizeSponsoredUntil(parsedData.isSponsored, sponsoredUntilInput),
        lat: lat!,
        lng: lng!,
        brandId: brandId,
        status: status,
      }
    });

    revalidatePublicPopupPages(popup.id);
    return NextResponse.json(popup, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "Invalid data", details: error.errors }, { status: 400 });
    }
    console.error("POST /api/popups error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

const MAX_RADIUS_KM = 200;

/**
 * 중심점·반경(km)을 감싸는 위경도 사각형. 원 안의 모든 점은 이 사각형 안에 있으므로 (정확한 거리 계산과 합치면) 결과가 같다.
 * 극지방 근처나 경도가 ±180을 넘는 경우는 경도 범위를 생략해 안전하게 전체를 후보로 둔다.
 */
function boundingBox(lat: number, lng: number, radiusKm: number) {
  const EARTH_RADIUS_KM = 6371; // getDistance와 같은 지구 반지름 (달라지면 사각형이 원보다 작아질 수 있다)
  const toDeg = 180 / Math.PI;
  const angular = radiusKm / EARTH_RADIUS_KM; // 라디안
  const dLat = angular * toDeg;
  // 구면에서 원이 차지하는 경도 폭: asin(sin(d) / cos(lat)). 극을 포함할 만큼 크면 경도 제한을 두지 않는다.
  const ratio = Math.sin(angular) / Math.cos(lat * (Math.PI / 180));
  const dLng = Math.abs(ratio) < 1 ? Math.asin(ratio) * toDeg : null;
  const lngMin = dLng === null ? null : lng - dLng;
  const lngMax = dLng === null ? null : lng + dLng;
  const wraps = lngMin !== null && lngMax !== null && (lngMin < -180 || lngMax > 180);
  // 부동소수점 오차 대비 아주 작은 여유(약 1m)
  const eps = 1e-5;
  return {
    latMin: lat - dLat - eps,
    latMax: lat + dLat + eps,
    lngMin: wraps || lngMin === null ? null : lngMin - eps,
    lngMax: wraps || lngMax === null ? null : lngMax + eps,
  };
}

function getDistance(lat1: number, lon1: number, lat2: number, lon2: number) {
  const R = 6371; // Radius of the earth in km
  const dLat = (lat2 - lat1) * (Math.PI / 180);
  const dLon = (lon2 - lon1) * (Math.PI / 180);
  const a = 
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * (Math.PI / 180)) * Math.cos(lat2 * (Math.PI / 180)) * 
    Math.sin(dLon / 2) * Math.sin(dLon / 2); 
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)); 
  const d = R * c; // Distance in km
  return d;
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const latStr = searchParams.get("lat");
  const lngStr = searchParams.get("lng");
  const radiusStr = searchParams.get("radius") || "5";
  const category = searchParams.get("category");
  const status = searchParams.get("status");
  const q = searchParams.get("q");

  if (!q && (!latStr || !lngStr)) {
    return NextResponse.json({ error: "Missing lat or lng parameters" }, { status: 400 });
  }

  // 반경 검색이면 좌표·반경을 먼저 검증하고, DB에서 사각형(bbox)으로 1차 거른 뒤 정확한 거리로 2차 거른다 (STEP M-7).
  let center: { lat: number; lng: number; radius: number } | null = null;
  if (!q) {
    const lat = parseFloat(latStr!);
    const lng = parseFloat(lngStr!);
    const radius = parseFloat(radiusStr);
    if (isNaN(lat) || isNaN(lng) || isNaN(radius) || radius <= 0 || radius > MAX_RADIUS_KM) {
      return NextResponse.json({ error: "Invalid lat, lng or radius parameters" }, { status: 400 });
    }
    center = { lat, lng, radius };
  }

  const where: any = {};
  if (center) {
    const box = boundingBox(center.lat, center.lng, center.radius);
    where.lat = { gte: box.latMin, lte: box.latMax };
    if (box.lngMin !== null && box.lngMax !== null) {
      where.lng = { gte: box.lngMin, lte: box.lngMax };
    }
  }
  if (category) {
    where.category = category;
  }
  if (status) {
    if (status !== 'all') {
      where.status = status;
    }
  } else {
    if (!q) {
      where.status = { not: 'ended' };
    }
  }
  if (q) {
    where.OR = [
      { name: { contains: q, mode: 'insensitive' } },
      { address: { contains: q, mode: 'insensitive' } }
    ];
  }

  try {
    // bbox는 [lat, lng] 인덱스로 후보만 읽어오는 1차 필터, 정확한 원형 반경은 아래에서 Haversine으로 확인한다.
    // 데이터가 훨씬 많아지면 PostGIS로 옮긴다.
    const allPopups = await prisma.popup.findMany({
      where,
      select: {
        id: true,
        name: true,
        category: true,
        address: true,
        lat: true,
        lng: true,
        startDate: true,
        endDate: true,
        status: true,
        images: true,
        description: true,
        sourceUrl: true,
        viewCount: true,
        isSponsored: true,
        sponsoredUntil: true,
        brand: { select: { name: true, isPartner: true } },
      }
    });

    // 스폰서 기간이 끝난 팝업은 일반 팝업으로 내보낸다 (STEP M-9). 목록 정렬·핀·카드는 이 값만 보므로 별도 처리 없이 자동 해제된다.
    // 광고 계약 종료일(sponsoredUntil)은 공개 응답에 싣지 않는다.
    const today = todayKst();
    let popups = allPopups.map(({ sponsoredUntil, ...popup }) => ({
      ...popup,
      isSponsored: isSponsorActive({ isSponsored: popup.isSponsored, sponsoredUntil }, today),
    }));

    if (center) {
      const c = center;
      popups = popups.filter(popup => getDistance(c.lat, c.lng, popup.lat, popup.lng) <= c.radius);
    }

    // 공개 목록은 CDN에 짧게 캐시한다 (STEP M-7). 같은 주소(좌표·필터)로 몰려도 DB는 1분에 한 번만 조회.
    // 관리자 수정 반영이 최대 약 1~3분 늦을 수 있다. 오류 응답에는 붙이지 않는다.
    return NextResponse.json({ popups }, { headers: { "Cache-Control": PUBLIC_LIST_CACHE_CONTROL } });
  } catch (error) {
    console.error("GET /api/popups error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
