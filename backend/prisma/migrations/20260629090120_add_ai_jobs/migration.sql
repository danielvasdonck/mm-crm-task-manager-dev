-- CreateEnum
CREATE TYPE "AiJobStatus" AS ENUM ('QUEUED', 'RUNNING', 'COMPLETED', 'FAILED');

-- CreateEnum
CREATE TYPE "AiJobType" AS ENUM ('LEAD_RESEARCH', 'LEAD_FOLLOW_UP', 'LEAD_ANALYSIS', 'LEAD_QUESTIONNAIRE', 'CLIENT_FOLLOW_UP', 'CLIENT_ANALYSIS', 'CLIENT_SCOPING_BRIEF', 'CLIENT_PROPOSAL', 'CLIENT_WORK_PLAN', 'CLIENT_REPORTING_SUMMARY', 'MEETING_ANALYSIS');

-- CreateTable
CREATE TABLE "AiJob" (
    "id" TEXT NOT NULL,
    "type" "AiJobType" NOT NULL,
    "status" "AiJobStatus" NOT NULL DEFAULT 'QUEUED',
    "entityId" TEXT NOT NULL,
    "payload" JSONB,
    "result" JSONB,
    "error" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "startedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "AiJob_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AiJob_status_createdAt_idx" ON "AiJob"("status", "createdAt");

-- CreateIndex
CREATE INDEX "AiJob_entityId_type_idx" ON "AiJob"("entityId", "type");
