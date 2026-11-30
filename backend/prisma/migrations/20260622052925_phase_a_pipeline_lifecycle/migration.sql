-- CreateEnum
CREATE TYPE "PipelineStage" AS ENUM ('LEAD', 'CONTACT', 'CLIENT', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "LeadArchiveOutcome" AS ENUM ('LOST', 'SPAM');

-- CreateEnum
CREATE TYPE "ClientEngagementStage" AS ENUM ('PROPOSAL', 'WON', 'LOST', 'CLOSED');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "LeadActivityType" ADD VALUE 'LEAD_ACCEPTED';
ALTER TYPE "LeadActivityType" ADD VALUE 'LEAD_ARCHIVED';

-- AlterTable
ALTER TABLE "Client" ADD COLUMN     "engagementStage" "ClientEngagementStage" NOT NULL DEFAULT 'PROPOSAL';

-- AlterTable
ALTER TABLE "Lead" ADD COLUMN     "acceptedAt" TIMESTAMP(3),
ADD COLUMN     "archiveOutcome" "LeadArchiveOutcome",
ADD COLUMN     "pipelineStage" "PipelineStage" NOT NULL DEFAULT 'LEAD';
