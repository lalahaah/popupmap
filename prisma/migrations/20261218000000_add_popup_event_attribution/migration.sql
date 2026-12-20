-- STEP M-9: 이벤트 유입 출처 컬럼 (UTM source / campaign)
-- 여러 번 실행해도 안전(idempotent): Supabase SQL Editor 수동 실행 후
-- `prisma migrate deploy`가 다시 적용해도 에러가 나지 않도록 함.
-- 기존 행은 NULL(= 직접/미상)로 남는다.

ALTER TABLE "PopupEvent" ADD COLUMN IF NOT EXISTS "source" TEXT;
ALTER TABLE "PopupEvent" ADD COLUMN IF NOT EXISTS "campaign" TEXT;
