-- STEP M-8: 브랜드 성과 리포트 공유 링크 (ReportLink)
-- 여러 번 실행해도 안전(idempotent). Supabase SQL Editor에서 수동 실행 후
-- `prisma migrate deploy`가 다시 적용해도 에러가 나지 않도록 함.

-- CreateTable
CREATE TABLE IF NOT EXISTS "ReportLink" (
    "id" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "popupId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revokedAt" TIMESTAMP(3),
    "openCount" INTEGER NOT NULL DEFAULT 0,
    "lastOpenedAt" TIMESTAMP(3),

    CONSTRAINT "ReportLink_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "ReportLink_token_key" ON "ReportLink"("token");
CREATE INDEX IF NOT EXISTS "ReportLink_popupId_idx" ON "ReportLink"("popupId");

-- AddForeignKey
DO $$
BEGIN
    ALTER TABLE "ReportLink"
        ADD CONSTRAINT "ReportLink_popupId_fkey"
        FOREIGN KEY ("popupId") REFERENCES "Popup"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

-- 토큰은 링크를 아는 사람에게 리포트를 열어주는 열쇠이므로 Supabase 공개 API(anon key) 접근을 차단.
-- Prisma(postgres 롤)는 RLS를 우회하므로 앱 동작에는 영향 없음.
ALTER TABLE "ReportLink" ENABLE ROW LEVEL SECURITY;
