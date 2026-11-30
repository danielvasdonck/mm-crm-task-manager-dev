-- AlterTable
ALTER TABLE "AssignedTask" ADD COLUMN     "linkedMeetingId" TEXT,
ADD COLUMN     "linkedQuestionnaireId" TEXT;

-- AlterTable
ALTER TABLE "DiscoveryAnalysis" ADD COLUMN     "approvedAt" TIMESTAMP(3),
ADD COLUMN     "approvedById" TEXT,
ADD COLUMN     "reviewStatus" "DocumentReviewStatus" NOT NULL DEFAULT 'DRAFT';

-- AddForeignKey
ALTER TABLE "DiscoveryAnalysis" ADD CONSTRAINT "DiscoveryAnalysis_approvedById_fkey" FOREIGN KEY ("approvedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
