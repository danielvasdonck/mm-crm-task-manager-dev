-- CreateEnum
CREATE TYPE "AssignedTaskStatus" AS ENUM ('TODO', 'IN_PROGRESS', 'BLOCKED', 'DONE', 'CANCELLED');

-- CreateEnum
CREATE TYPE "AssignedTaskPriority" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'URGENT');

-- CreateEnum
CREATE TYPE "AssignedTaskEntityType" AS ENUM ('LEAD', 'CLIENT', 'MEETING', 'DEAL', 'CAMPAIGN', 'PROJECT');

-- CreateEnum
CREATE TYPE "AssignedTaskType" AS ENUM ('CUSTOM', 'REVIEW_LEAD_INTAKE', 'RUN_LEAD_RESEARCH', 'APPROVE_RESEARCH', 'SCHEDULE_DISCOVERY_CALL', 'CONDUCT_DISCOVERY_MEETING', 'UPLOAD_MEETING_TRANSCRIPT', 'GENERATE_FOLLOW_UP_QUESTIONS', 'SEND_QUESTIONNAIRE', 'PROMOTE_LEAD_TO_CLIENT', 'DRAFT_SCOPING_BRIEF', 'DRAFT_PROPOSAL', 'REVIEW_PROPOSAL', 'CLIENT_KICKOFF_MEETING', 'UPLOAD_MEETING_NOTES', 'RUN_SITUATIONAL_ANALYSIS', 'BUILD_WORK_PLAN', 'CAMPAIGN_SETUP', 'CREATIVE_REVIEW', 'WEEKLY_REPORT', 'MONTHLY_QBR_PREP', 'ADMIN_PACK_PREP', 'UPDATE_DEAL', 'SEND_CONTRACT_FOLLOW_UP');

-- CreateTable
CREATE TABLE "AssignedTask" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "type" "AssignedTaskType" NOT NULL DEFAULT 'CUSTOM',
    "status" "AssignedTaskStatus" NOT NULL DEFAULT 'TODO',
    "priority" "AssignedTaskPriority" NOT NULL DEFAULT 'MEDIUM',
    "dueDate" TIMESTAMP(3),
    "assigneeId" TEXT NOT NULL,
    "createdById" TEXT NOT NULL,
    "entityType" "AssignedTaskEntityType" NOT NULL,
    "leadId" TEXT,
    "clientId" TEXT,
    "meetingId" TEXT,
    "dealId" TEXT,
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AssignedTask_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AssignedTask_assigneeId_status_idx" ON "AssignedTask"("assigneeId", "status");

-- CreateIndex
CREATE INDEX "AssignedTask_leadId_idx" ON "AssignedTask"("leadId");

-- CreateIndex
CREATE INDEX "AssignedTask_clientId_idx" ON "AssignedTask"("clientId");

-- AddForeignKey
ALTER TABLE "AssignedTask" ADD CONSTRAINT "AssignedTask_assigneeId_fkey" FOREIGN KEY ("assigneeId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssignedTask" ADD CONSTRAINT "AssignedTask_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssignedTask" ADD CONSTRAINT "AssignedTask_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssignedTask" ADD CONSTRAINT "AssignedTask_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssignedTask" ADD CONSTRAINT "AssignedTask_meetingId_fkey" FOREIGN KEY ("meetingId") REFERENCES "Meeting"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssignedTask" ADD CONSTRAINT "AssignedTask_dealId_fkey" FOREIGN KEY ("dealId") REFERENCES "Deal"("id") ON DELETE SET NULL ON UPDATE CASCADE;
