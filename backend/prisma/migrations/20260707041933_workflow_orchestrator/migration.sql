-- CreateEnum
CREATE TYPE "DocumentReviewStatus" AS ENUM ('DRAFT', 'READY_FOR_REVIEW', 'APPROVED', 'REJECTED');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "AssignedTaskType" ADD VALUE 'REVIEW_ANALYSIS';
ALTER TYPE "AssignedTaskType" ADD VALUE 'REVIEW_SCOPING_BRIEF';
ALTER TYPE "AssignedTaskType" ADD VALUE 'REVIEW_FOLLOW_UP';
ALTER TYPE "AssignedTaskType" ADD VALUE 'REVIEW_WORK_PLAN';

-- AlterTable
ALTER TABLE "AssignedTask" ADD COLUMN     "linkedDocumentId" TEXT,
ADD COLUMN     "linkedResearchBriefId" TEXT;

-- AlterTable
ALTER TABLE "Client" ADD COLUMN     "automationEnabled" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "ClientDocument" ADD COLUMN     "approvedAt" TIMESTAMP(3),
ADD COLUMN     "approvedById" TEXT,
ADD COLUMN     "reviewStatus" "DocumentReviewStatus" NOT NULL DEFAULT 'DRAFT';

-- AlterTable
ALTER TABLE "Lead" ADD COLUMN     "automationEnabled" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "ResearchBrief" ADD COLUMN     "approvedAt" TIMESTAMP(3),
ADD COLUMN     "approvedById" TEXT,
ADD COLUMN     "reviewStatus" "DocumentReviewStatus" NOT NULL DEFAULT 'DRAFT';

-- CreateIndex
CREATE INDEX "AssignedTask_type_status_idx" ON "AssignedTask"("type", "status");

-- CreateIndex
CREATE INDEX "ClientDocument_reviewStatus_idx" ON "ClientDocument"("reviewStatus");

-- AddForeignKey
ALTER TABLE "ClientDocument" ADD CONSTRAINT "ClientDocument_approvedById_fkey" FOREIGN KEY ("approvedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ResearchBrief" ADD CONSTRAINT "ResearchBrief_approvedById_fkey" FOREIGN KEY ("approvedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
