-- STEP M-3: 출처 페이지 재검증 상태 (PopupRecheck)
-- 여러 번 실행해도 안전(idempotent). Supabase SQL Editor에서 수동 실행 후
-- `prisma migrate deploy`가 다시 적용해도 에러가 나지 않도록 함.

-- CreateTable
CREATE TABLE IF NOT EXISTS "PopupRecheck" (
    "popupId" TEXT NOT NULL,
    "checkedAt" TIMESTAMP(3) NOT NULL,
    "level" TEXT NOT NULL,
    "detail" TEXT NOT NULL,
    "everVerified" BOOLEAN NOT NULL DEFAULT false,
    "everMatched" BOOLEAN NOT NULL DEFAULT false,
    "failCount" INTEGER NOT NULL DEFAULT 0,
    "reasons" TEXT[],
    "ackedReasons" TEXT[],
    "needsReview" BOOLEAN NOT NULL DEFAULT false,
    "signals" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PopupRecheck_pkey" PRIMARY KEY ("popupId")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "PopupRecheck_needsReview_idx" ON "PopupRecheck"("needsReview");
CREATE INDEX IF NOT EXISTS "PopupRecheck_checkedAt_idx" ON "PopupRecheck"("checkedAt");

-- AddForeignKey
DO $$
BEGIN
    ALTER TABLE "PopupRecheck"
        ADD CONSTRAINT "PopupRecheck_popupId_fkey"
        FOREIGN KEY ("popupId") REFERENCES "Popup"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

-- Supabase 공개 API(anon key)로의 접근 차단. Prisma(postgres 롤)는 RLS를 우회하므로 앱 동작에는 영향 없음.
ALTER TABLE "PopupRecheck" ENABLE ROW LEVEL SECURITY;
