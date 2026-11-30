-- CreateEnum
CREATE TYPE "LeadMemberRole" AS ENUM ('OWNER', 'CONTRIBUTOR');

-- CreateTable
CREATE TABLE "LeadMember" (
    "id" TEXT NOT NULL,
    "leadId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "role" "LeadMemberRole" NOT NULL DEFAULT 'CONTRIBUTOR',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LeadMember_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "LeadMember_userId_idx" ON "LeadMember"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "LeadMember_leadId_userId_key" ON "LeadMember"("leadId", "userId");

-- AddForeignKey
ALTER TABLE "LeadMember" ADD CONSTRAINT "LeadMember_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeadMember" ADD CONSTRAINT "LeadMember_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
