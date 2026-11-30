/*
  Warnings:

  - The values [CLIENT_REPORTING_SUMMARY,CLIENT_ADMIN_PACK,MEETING_ANALYSIS] on the enum `AiJobStatus` will be removed. If these variants are still used in the database, this will fail.

*/
-- AlterEnum
BEGIN;
CREATE TYPE "AiJobStatus_new" AS ENUM ('QUEUED', 'RUNNING', 'COMPLETED', 'FAILED');
ALTER TABLE "public"."AiJob" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "AiJob" ALTER COLUMN "status" TYPE "AiJobStatus_new" USING ("status"::text::"AiJobStatus_new");
ALTER TYPE "AiJobStatus" RENAME TO "AiJobStatus_old";
ALTER TYPE "AiJobStatus_new" RENAME TO "AiJobStatus";
DROP TYPE "public"."AiJobStatus_old";
ALTER TABLE "AiJob" ALTER COLUMN "status" SET DEFAULT 'QUEUED';
COMMIT;

-- AlterEnum
ALTER TYPE "AiJobType" ADD VALUE 'CLIENT_ADMIN_PACK';
