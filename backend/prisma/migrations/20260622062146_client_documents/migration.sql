-- CreateEnum
CREATE TYPE "DocumentSlot" AS ENUM ('SOURCE', 'ANALYSIS', 'STRATEGY', 'PROPOSAL', 'MEETINGS', 'WORK_DRAFT', 'WORK_FINAL', 'REPORTING', 'ADMIN');

-- CreateEnum
CREATE TYPE "DocumentKind" AS ENUM ('RESEARCH_DOSSIER', 'MEETING_NOTES', 'PROPOSAL', 'INTERACTION_LOG', 'OTHER');

-- CreateTable
CREATE TABLE "ClientDocument" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "leadId" TEXT,
    "slot" "DocumentSlot" NOT NULL,
    "kind" "DocumentKind" NOT NULL DEFAULT 'OTHER',
    "title" TEXT NOT NULL,
    "contentMarkdown" TEXT,
    "mergeKey" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ClientDocument_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ClientDocument_clientId_slot_idx" ON "ClientDocument"("clientId", "slot");

-- CreateIndex
CREATE UNIQUE INDEX "ClientDocument_clientId_mergeKey_key" ON "ClientDocument"("clientId", "mergeKey");

-- AddForeignKey
ALTER TABLE "ClientDocument" ADD CONSTRAINT "ClientDocument_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;
