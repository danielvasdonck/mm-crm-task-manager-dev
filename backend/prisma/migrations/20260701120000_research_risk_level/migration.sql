-- CreateEnum
CREATE TYPE "ResearchRiskLevel" AS ENUM ('CLEAR', 'LOW', 'ELEVATED', 'HIGH', 'SCAM');

-- AlterTable
ALTER TABLE "ResearchBrief" ADD COLUMN "riskLevel" "ResearchRiskLevel",
ADD COLUMN "riskSummary" TEXT;
