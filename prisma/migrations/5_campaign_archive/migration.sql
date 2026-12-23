CREATE TYPE "CampaignArchiveKind" AS ENUM ('STORY', 'CHARACTER', 'PHOTO');

CREATE TABLE "campaign_archive_entries" (
  "id" UUID NOT NULL,
  "campaignId" UUID NOT NULL,
  "authorId" UUID NOT NULL,
  "kind" "CampaignArchiveKind" NOT NULL,
  "title" VARCHAR(100) NOT NULL,
  "content" TEXT NOT NULL,
  "imageData" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "campaign_archive_entries_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "campaign_archive_entries_campaignId_kind_createdAt_idx" ON "campaign_archive_entries"("campaignId", "kind", "createdAt");
CREATE INDEX "campaign_archive_entries_authorId_idx" ON "campaign_archive_entries"("authorId");
ALTER TABLE "campaign_archive_entries" ADD CONSTRAINT "campaign_archive_entries_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "campaigns"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "campaign_archive_entries" ADD CONSTRAINT "campaign_archive_entries_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
