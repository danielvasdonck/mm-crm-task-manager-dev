-- AlterTable
ALTER TABLE "CompanyWatch" ADD COLUMN     "scheduleHour" INTEGER NOT NULL DEFAULT 8,
ADD COLUMN     "scheduleMinute" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "scheduleWeekday" INTEGER,
ADD COLUMN     "timezone" TEXT NOT NULL DEFAULT 'Asia/Tokyo',
ADD COLUMN     "nextRunAt" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "CompanyWatch_enabled_nextRunAt_idx" ON "CompanyWatch"("enabled", "nextRunAt");
