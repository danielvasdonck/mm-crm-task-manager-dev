/*
  Warnings:

  - A unique constraint covering the columns `[gmailMessageId]` on the table `Lead` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "Lead" ADD COLUMN     "gmailMessageId" TEXT,
ADD COLUMN     "gmailThreadId" TEXT;

-- CreateTable
CREATE TABLE "GmailSyncState" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "refreshToken" TEXT,
    "email" TEXT,
    "lastSyncedAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GmailSyncState_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Lead_gmailMessageId_key" ON "Lead"("gmailMessageId");
