export interface PopupBrand {
  name: string;
  isPartner: boolean;
}

export interface Popup {
  id: string;
  name: string;
  category: string;
  address?: string;
  lat: number;
  lng: number;
  startDate?: string | Date;
  endDate?: string | Date;
  status: string;
  images: string[];
  description?: string | null;
  sourceUrl?: string | null;
  viewCount?: number;
  /** 스폰서(광고) 팝업 여부 — 표시광고 규정상 UI에서 반드시 "AD"로 표기 (STEP M-4) */
  isSponsored?: boolean;
  brand?: PopupBrand | null;
}
