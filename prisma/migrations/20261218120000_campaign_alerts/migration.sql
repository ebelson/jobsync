-- CreateTable
CREATE TABLE "CampaignAlert" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "refId" TEXT NOT NULL,
    "messageId" INTEGER,
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "snoozedUntil" TIMESTAMP(3),
    "handledAt" TIMESTAMP(3),
    "action" TEXT,

    CONSTRAINT "CampaignAlert_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CampaignAlert_userId_kind_refId_key" ON "CampaignAlert"("userId", "kind", "refId");

-- CreateIndex
CREATE INDEX "CampaignAlert_userId_kind_idx" ON "CampaignAlert"("userId", "kind");

-- AddForeignKey
ALTER TABLE "CampaignAlert" ADD CONSTRAINT "CampaignAlert_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
