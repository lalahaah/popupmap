import { prisma } from '@/lib/prisma';

/**
 * 브랜드 이름으로 Brand를 찾거나 만들고 id를 반환한다. (STEP M-4)
 * isPartner는 브랜드 전체(그 브랜드의 모든 팝업)에 적용되는 값이다.
 *  - isPartner === true  : 항상 파트너로 설정
 *  - isPartner === false : allowDowngrade가 true일 때만 해제
 *  - isPartner === undefined : 건드리지 않음
 * allowDowngrade는 "현재 DB 값을 보고 편집한 폼"(기존 팝업 수정)에서만 true로 쓴다.
 * 신규 등록/승인 폼은 기존 파트너 상태를 모른 채 false를 보내므로 해제하면 안 된다.
 */
export async function resolveBrandId(
  name: string,
  isPartner: boolean | undefined,
  allowDowngrade: boolean,
): Promise<string> {
  const existing = await prisma.brand.findFirst({ where: { name } });
  if (!existing) {
    const created = await prisma.brand.create({
      data: { name, isPartner: isPartner === true },
    });
    return created.id;
  }
  if (isPartner !== undefined && isPartner !== existing.isPartner && (isPartner || allowDowngrade)) {
    await prisma.brand.update({ where: { id: existing.id }, data: { isPartner } });
  }
  return existing.id;
}
