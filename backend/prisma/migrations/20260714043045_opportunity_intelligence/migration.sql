-- CreateEnum
CREATE TYPE "WatchCadence" AS ENUM ('DAILY', 'WEEKLY');

-- CreateEnum
CREATE TYPE "BusinessEventCategory" AS ENUM ('COMMERCIAL', 'ORGANIZATIONAL', 'DIGITAL_PRESENCE', 'COMPETITIVE', 'TECHNICAL');

-- CreateEnum
CREATE TYPE "BusinessEventType" AS ENUM ('WEBSITE_CHANGED', 'PRICING_CHANGED', 'PRODUCT_LAUNCH', 'FUNDING', 'ACQUISITION', 'PARTNERSHIP', 'EXPANSION', 'EXEC_CHANGE', 'COMPETITOR_MOVE', 'TECH_STACK_CHANGED', 'OTHER');

-- CreateEnum
CREATE TYPE "InsightSeverity" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL');

-- CreateEnum
CREATE TYPE "InsightUrgency" AS ENUM ('LATER', 'THIS_WEEK', 'TODAY');

-- CreateEnum
CREATE TYPE "BusinessImpact" AS ENUM ('LOW', 'MEDIUM', 'HIGH');

-- CreateEnum
CREATE TYPE "InsightStatus" AS ENUM ('NEW', 'ACKNOWLEDGED', 'ACTED', 'DISMISSED');

-- CreateEnum
CREATE TYPE "OpportunityActionType" AS ENUM ('REVIEW_PROPOSAL', 'SCHEDULE_OUTREACH', 'UPDATE_STAKEHOLDERS', 'STRATEGY_NOTE', 'REVIEW_POSITIONING', 'COMPETITIVE_BRIEF', 'NONE');

-- AlterEnum
ALTER TYPE "AiJobType" ADD VALUE 'COMPANY_INTELLIGENCE_SCAN';

-- AlterEnum
ALTER TYPE "AssignedTaskType" ADD VALUE 'REVIEW_INTELLIGENCE_INSIGHT';

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "LeadActivityType" ADD VALUE 'INTELLIGENCE_EVENT';
ALTER TYPE "LeadActivityType" ADD VALUE 'INTELLIGENCE_INSIGHT';

-- CreateTable
CREATE TABLE "CompanyWatch" (
    "id" TEXT NOT NULL,
    "leadId" TEXT,
    "clientId" TEXT,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "cadence" "WatchCadence" NOT NULL DEFAULT 'DAILY',
    "lastScannedAt" TIMESTAMP(3),
    "lastSnapshotHash" TEXT,
    "watchUrls" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CompanyWatch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BusinessEvent" (
    "id" TEXT NOT NULL,
    "watchId" TEXT NOT NULL,
    "leadId" TEXT,
    "clientId" TEXT,
    "category" "BusinessEventCategory" NOT NULL,
    "type" "BusinessEventType" NOT NULL,
    "title" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "sourceUrl" TEXT,
    "evidence" JSONB,
    "detectionConfidence" DOUBLE PRECISION NOT NULL,
    "detectedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dedupeKey" TEXT NOT NULL,

    CONSTRAINT "BusinessEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OpportunityInsight" (
    "id" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "whyItMatters" TEXT NOT NULL,
    "aiSummary" TEXT NOT NULL,
    "suggestedAction" TEXT NOT NULL,
    "actionType" "OpportunityActionType" NOT NULL,
    "importance" INTEGER NOT NULL,
    "severity" "InsightSeverity" NOT NULL,
    "urgency" "InsightUrgency" NOT NULL,
    "businessImpact" "BusinessImpact" NOT NULL,
    "judgmentConfidence" DOUBLE PRECISION NOT NULL,
    "status" "InsightStatus" NOT NULL DEFAULT 'NEW',
    "acknowledgedAt" TIMESTAMP(3),
    "acknowledgedById" TEXT,
    "actedAt" TIMESTAMP(3),
    "dismissedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OpportunityInsight_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CompanyWatch_leadId_key" ON "CompanyWatch"("leadId");

-- CreateIndex
CREATE UNIQUE INDEX "CompanyWatch_clientId_key" ON "CompanyWatch"("clientId");

-- CreateIndex
CREATE INDEX "CompanyWatch_enabled_cadence_lastScannedAt_idx" ON "CompanyWatch"("enabled", "cadence", "lastScannedAt");

-- CreateIndex
CREATE INDEX "BusinessEvent_clientId_detectedAt_idx" ON "BusinessEvent"("clientId", "detectedAt");

-- CreateIndex
CREATE INDEX "BusinessEvent_leadId_detectedAt_idx" ON "BusinessEvent"("leadId", "detectedAt");

-- CreateIndex
CREATE INDEX "BusinessEvent_detectedAt_idx" ON "BusinessEvent"("detectedAt");

-- CreateIndex
CREATE UNIQUE INDEX "BusinessEvent_watchId_dedupeKey_key" ON "BusinessEvent"("watchId", "dedupeKey");

-- CreateIndex
CREATE UNIQUE INDEX "OpportunityInsight_eventId_key" ON "OpportunityInsight"("eventId");

-- CreateIndex
CREATE INDEX "OpportunityInsight_status_severity_createdAt_idx" ON "OpportunityInsight"("status", "severity", "createdAt");

-- AddForeignKey
ALTER TABLE "CompanyWatch" ADD CONSTRAINT "CompanyWatch_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CompanyWatch" ADD CONSTRAINT "CompanyWatch_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BusinessEvent" ADD CONSTRAINT "BusinessEvent_watchId_fkey" FOREIGN KEY ("watchId") REFERENCES "CompanyWatch"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BusinessEvent" ADD CONSTRAINT "BusinessEvent_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BusinessEvent" ADD CONSTRAINT "BusinessEvent_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OpportunityInsight" ADD CONSTRAINT "OpportunityInsight_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "BusinessEvent"("id") ON DELETE CASCADE ON UPDATE CASCADE;
