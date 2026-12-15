-- 여러 번 실행해도 안전(idempotent). Supabase SQL Editor에서 수동 실행 후
-- `prisma migrate deploy`가 다시 적용해도 에러가 나지 않도록 함.

-- CreateTable
CREATE TABLE IF NOT EXISTS "AutoPublication" (
    "popupId" TEXT NOT NULL,
    "meta" JSONB NOT NULL,
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AutoPublication_pkey" PRIMARY KEY ("popupId")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "AutoPublication_reviewedAt_idx" ON "AutoPublication"("reviewedAt");

-- AddForeignKey
DO $$
BEGIN
    ALTER TABLE "AutoPublication"
        ADD CONSTRAINT "AutoPublication_popupId_fkey"
        FOREIGN KEY ("popupId") REFERENCES "Popup"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

-- Supabase 공개 API(anon key)로의 접근 차단. Prisma(postgres 롤)는 RLS를 우회하므로 앱 동작에는 영향 없음.
ALTER TABLE "AutoPublication" ENABLE ROW LEVEL SECURITY;
