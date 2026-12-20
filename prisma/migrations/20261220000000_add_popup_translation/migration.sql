-- STEP M-10: 팝업 영문 번역 (PopupTranslation)
-- 여러 번 실행해도 안전(idempotent). Supabase SQL Editor에서 수동 실행 후
-- `prisma migrate deploy`가 다시 적용해도 에러가 나지 않도록 함.

-- CreateTable
CREATE TABLE IF NOT EXISTS "PopupTranslation" (
    "id" TEXT NOT NULL,
    "popupId" TEXT NOT NULL,
    "locale" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "address" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "sourceHash" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PopupTranslation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "PopupTranslation_popupId_locale_key" ON "PopupTranslation"("popupId", "locale");
CREATE INDEX IF NOT EXISTS "PopupTranslation_locale_reviewedAt_idx" ON "PopupTranslation"("locale", "reviewedAt");

-- AddForeignKey
DO $$
BEGIN
    ALTER TABLE "PopupTranslation"
        ADD CONSTRAINT "PopupTranslation_popupId_fkey"
        FOREIGN KEY ("popupId") REFERENCES "Popup"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

-- Supabase 공개 API(anon key)로의 접근 차단. Prisma(postgres 롤)는 RLS를 우회하므로 앱 동작에는 영향 없음.
ALTER TABLE "PopupTranslation" ENABLE ROW LEVEL SECURITY;
