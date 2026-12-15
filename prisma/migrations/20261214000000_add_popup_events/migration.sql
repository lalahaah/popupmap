-- 여러 번 실행해도 안전(idempotent)하게 작성: Supabase SQL Editor 수동 실행 후
-- `prisma migrate deploy`가 다시 적용해도 에러가 나지 않도록 함.

-- CreateTable
CREATE TABLE IF NOT EXISTS "PopupEvent" (
    "id" TEXT NOT NULL,
    "popupId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PopupEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "PopupEvent_popupId_type_idx" ON "PopupEvent"("popupId", "type");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "PopupEvent_createdAt_idx" ON "PopupEvent"("createdAt");

-- AddForeignKey
DO $$
BEGIN
    ALTER TABLE "PopupEvent"
        ADD CONSTRAINT "PopupEvent_popupId_fkey"
        FOREIGN KEY ("popupId") REFERENCES "Popup"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;
