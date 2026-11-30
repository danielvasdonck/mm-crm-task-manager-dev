/*
  Warnings:

  - A unique constraint covering the columns `[clientId]` on the table `Lead` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterEnum
ALTER TYPE "LeadActivityType" ADD VALUE 'CLIENT_PROMOTED';

-- AlterTable
ALTER TABLE "Lead" ADD COLUMN     "clientId" TEXT,
ADD COLUMN     "promotedAt" TIMESTAMP(3);

-- CreateIndex
CREATE UNIQUE INDEX "Lead_clientId_key" ON "Lead"("clientId");

-- AddForeignKey
ALTER TABLE "Lead" ADD CONSTRAINT "Lead_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE SET NULL ON UPDATE CASCADE;
