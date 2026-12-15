// 브랜드 문의 공통 상수 (STEP M-5) — 공개 폼과 관리자 화면에서 같은 라벨을 쓴다.

export const INQUIRY_INTERESTS = [
  { value: 'sponsor', label: '스폰서 노출(AD)' },
  { value: 'partner', label: '공식 파트너 뱃지' },
  { value: 'operation', label: '팝업 운영·홍보 대행' },
  { value: 'etc', label: '기타 제휴' },
] as const;

export const INQUIRY_STATUSES = [
  { value: 'new', label: '신규' },
  { value: 'contacted', label: '연락함' },
  { value: 'closed', label: '종료' },
] as const;

export type InquiryStatus = (typeof INQUIRY_STATUSES)[number]['value'];

export function interestLabel(value: string): string {
  return INQUIRY_INTERESTS.find(i => i.value === value)?.label ?? value;
}
