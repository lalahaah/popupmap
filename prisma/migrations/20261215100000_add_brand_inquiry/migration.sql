-- STEP M-5: 브랜드 광고/제휴 문의 (BrandInquiry)
-- 여러 번 실행해도 안전(idempotent). Supabase SQL Editor에서 수동 실행 후
-- `prisma migrate deploy`가 다시 적용해도 에러가 나지 않도록 함.

-- CreateTable
CREATE TABLE IF NOT EXISTS "BrandInquiry" (
    "id" TEXT NOT NULL,
    "brandName" TEXT NOT NULL,
    "contactName" TEXT NOT NULL,
    "contactEmail" TEXT NOT NULL,
    "contactPhone" TEXT,
    "interests" TEXT[],
    "desiredArea" TEXT,
    "desiredPeriod" TEXT,
    "message" TEXT,
    "consentAt" TIMESTAMP(3) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'new',
    "adminMemo" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BrandInquiry_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "BrandInquiry_status_createdAt_idx" ON "BrandInquiry"("status", "createdAt");
CREATE INDEX IF NOT EXISTS "BrandInquiry_contactEmail_createdAt_idx" ON "BrandInquiry"("contactEmail", "createdAt");

-- 개인정보(이메일/연락처)가 들어 있으므로 Supabase 공개 API(anon key) 접근 차단.
-- Prisma(postgres 롤)는 RLS를 우회하므로 앱 동작에는 영향 없음.
ALTER TABLE "BrandInquiry" ENABLE ROW LEVEL SECURITY;
