-- STEP M-9: 광고 판매 준비 — 스폰서 종료일 + 목록·지도 노출수 일별 합계
-- 여러 번 실행해도 안전(idempotent). Supabase SQL Editor에서 수동 실행 후
-- `prisma migrate deploy`가 다시 적용해도 에러가 나지 않도록 함.
--
-- ⚠ 배포 순서: 이 SQL을 먼저 실행한 뒤 코드를 머지/배포하세요.
--   (Popup에 컬럼이 추가되므로, 컬럼이 없는 DB에 새 코드가 먼저 배포되면 팝업 조회가 실패합니다.
--    반대로 SQL만 먼저 실행하는 것은 기존 코드에 영향이 없습니다.)

-- 1) 스폰서 종료일 (null = 무기한 → 기존 스폰서 팝업은 동작 그대로)
ALTER TABLE "Popup" ADD COLUMN IF NOT EXISTS "sponsoredUntil" TIMESTAMP(3);

-- 2) 노출수 일별 합계 (개인정보 없음: 팝업·날짜·노출면·광고여부별 건수만)
CREATE TABLE IF NOT EXISTS "PopupImpressionDaily" (
    "popupId" TEXT NOT NULL,
    "day" DATE NOT NULL,
    "surface" TEXT NOT NULL,
    "sponsored" BOOLEAN NOT NULL DEFAULT false,
    "count" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "PopupImpressionDaily_pkey" PRIMARY KEY ("popupId","day","surface","sponsored")
);

CREATE INDEX IF NOT EXISTS "PopupImpressionDaily_day_idx" ON "PopupImpressionDaily"("day");

DO $$
BEGIN
    ALTER TABLE "PopupImpressionDaily"
        ADD CONSTRAINT "PopupImpressionDaily_popupId_fkey"
        FOREIGN KEY ("popupId") REFERENCES "Popup"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

-- Supabase 공개 API(anon key)로 직접 읽거나 쓰지 못하게 차단. Prisma(postgres 롤)는 RLS를 우회하므로 앱 동작에는 영향 없음.
ALTER TABLE "PopupImpressionDaily" ENABLE ROW LEVEL SECURITY;
