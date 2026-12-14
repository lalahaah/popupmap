-- CreateTable
CREATE TABLE "PopupEvent" (
    "id" TEXT NOT NULL,
    "popupId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PopupEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PopupEvent_popupId_type_idx" ON "PopupEvent"("popupId", "type");

-- CreateIndex
CREATE INDEX "PopupEvent_createdAt_idx" ON "PopupEvent"("createdAt");

-- AddForeignKey
ALTER TABLE "PopupEvent" ADD CONSTRAINT "PopupEvent_popupId_fkey" FOREIGN KEY ("popupId") REFERENCES "Popup"("id") ON DELETE CASCADE ON UPDATE CASCADE;
