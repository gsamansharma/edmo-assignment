-- CreateEnum
CREATE TYPE "CampaignStatus" AS ENUM ('BRIEF_CREATED', 'PLAN_APPROVED', 'DRAFTS_IN_REVIEW', 'LAUNCHED');

-- CreateEnum
CREATE TYPE "ChannelType" AS ENUM ('GOOGLE_SEARCH', 'LINKEDIN_ADS', 'META_ADS', 'RETARGETING', 'EMAIL_NURTURE', 'ORGANIC_SOCIAL');

-- CreateEnum
CREATE TYPE "AssetType" AS ENUM ('AD_COPY', 'LANDING_PAGE', 'REGISTRATION_FORM');

-- CreateEnum
CREATE TYPE "AssetStatus" AS ENUM ('DRAFT', 'APPROVED');

-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('MARKETING', 'ADMISSIONS_ADVISOR');

-- CreateTable
CREATE TABLE "Campaign" (
    "id" TEXT NOT NULL,
    "status" "CampaignStatus" NOT NULL DEFAULT 'BRIEF_CREATED',
    "eventType" TEXT NOT NULL,
    "program" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "eventDateTime" TIMESTAMP(3) NOT NULL,
    "audience" TEXT NOT NULL,
    "registrationGoal" INTEGER NOT NULL,
    "paidBudget" INTEGER NOT NULL,
    "launchedAt" TIMESTAMP(3),
    "createdBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Campaign_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChannelOption" (
    "id" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "channelType" "ChannelType" NOT NULL,
    "audience" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "cpr" INTEGER NOT NULL,
    "budget" INTEGER NOT NULL,
    "estimatedRegistrations" INTEGER NOT NULL,
    "isSelected" BOOLEAN NOT NULL DEFAULT true,
    "isApproved" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "ChannelOption_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CampaignAsset" (
    "id" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "channelOptionId" TEXT,
    "assetType" "AssetType" NOT NULL,
    "content" JSONB NOT NULL,
    "status" "AssetStatus" NOT NULL DEFAULT 'DRAFT',
    "version" INTEGER NOT NULL DEFAULT 1,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CampaignAsset_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LaunchRecord" (
    "id" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "channelSummary" JSONB NOT NULL,
    "liveUrl" TEXT NOT NULL,
    "launchedBy" TEXT NOT NULL,
    "launchedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LaunchRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL,
    "campaignId" TEXT,
    "actorEmail" TEXT NOT NULL,
    "actorRole" "UserRole" NOT NULL,
    "action" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "metadata" JSONB NOT NULL DEFAULT '{}',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ChannelOption_campaignId_channelType_key" ON "ChannelOption"("campaignId", "channelType");

-- CreateIndex
CREATE UNIQUE INDEX "LaunchRecord_campaignId_key" ON "LaunchRecord"("campaignId");

-- CreateIndex
CREATE INDEX "AuditLog_campaignId_createdAt_idx" ON "AuditLog"("campaignId", "createdAt");

-- AddForeignKey
ALTER TABLE "ChannelOption" ADD CONSTRAINT "ChannelOption_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CampaignAsset" ADD CONSTRAINT "CampaignAsset_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CampaignAsset" ADD CONSTRAINT "CampaignAsset_channelOptionId_fkey" FOREIGN KEY ("channelOptionId") REFERENCES "ChannelOption"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LaunchRecord" ADD CONSTRAINT "LaunchRecord_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;
