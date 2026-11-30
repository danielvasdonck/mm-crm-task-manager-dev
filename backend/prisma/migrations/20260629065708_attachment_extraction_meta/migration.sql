-- AlterTable
ALTER TABLE "ClientAttachment" ADD COLUMN     "extractionMethod" TEXT,
ADD COLUMN     "extractionStatus" TEXT;

-- AlterTable
ALTER TABLE "LeadAttachment" ADD COLUMN     "extractionMethod" TEXT,
ADD COLUMN     "extractionStatus" TEXT;
