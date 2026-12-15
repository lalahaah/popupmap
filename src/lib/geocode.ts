export type GeocodeMethod = 'address' | 'keyword';

export interface GeocodeResult {
  lat: number;
  lng: number;
  /** address: 카카오 주소검색(도로명/지번) 매칭 / keyword: 키워드 장소검색 대체 매칭(정확도 낮음) */
  method: GeocodeMethod;
}

export async function geocodeDetailed(address: string): Promise<GeocodeResult | null> {
  const apiKey = process.env.KAKAO_REST_API_KEY;
  if (!apiKey) {
    console.warn("KAKAO_REST_API_KEY가 설정되어 있지 않습니다.");
    return null;
  }

  const headers = { Authorization: `KakaoAK ${apiKey}` };

  // 1. 주소 검색
  try {
    const addrRes = await fetch(`https://dapi.kakao.com/v2/local/search/address.json?query=${encodeURIComponent(address)}`, { headers });
    if (addrRes.ok) {
      const data = await addrRes.json();
      if (data.documents && data.documents.length > 0) {
        return {
          lat: parseFloat(data.documents[0].y),
          lng: parseFloat(data.documents[0].x),
          method: 'address',
        };
      }
    }
  } catch (error) {
    console.error(`주소 검색 요청 실패:`, error);
  }

  // 2. 키워드 검색
  try {
    const searchKeyword = address.replace(/\s+[B\d]+층.*/, '');
    const keywordRes = await fetch(`https://dapi.kakao.com/v2/local/search/keyword.json?query=${encodeURIComponent(searchKeyword)}`, { headers });
    if (keywordRes.ok) {
      const data = await keywordRes.json();
      if (data.documents && data.documents.length > 0) {
        return {
          lat: parseFloat(data.documents[0].y),
          lng: parseFloat(data.documents[0].x),
          method: 'keyword',
        };
      }
    }
  } catch (error) {
    console.error(`키워드 검색 요청 실패:`, error);
  }

  return null;
}

export async function geocode(address: string): Promise<{ lat: number; lng: number } | null> {
  const result = await geocodeDetailed(address);
  return result ? { lat: result.lat, lng: result.lng } : null;
}
