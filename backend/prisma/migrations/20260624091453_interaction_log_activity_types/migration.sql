-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "LeadActivityType" ADD VALUE 'DOCUMENT_GENERATED';
ALTER TYPE "LeadActivityType" ADD VALUE 'DOCUMENT_EDITED';
ALTER TYPE "LeadActivityType" ADD VALUE 'DOCUMENT_CREATED';
ALTER TYPE "LeadActivityType" ADD VALUE 'DOCUMENT_DELETED';
ALTER TYPE "LeadActivityType" ADD VALUE 'DOCUMENT_PROMOTED';
ALTER TYPE "LeadActivityType" ADD VALUE 'ATTACHMENT_UPLOADED';
ALTER TYPE "LeadActivityType" ADD VALUE 'ATTACHMENT_DELETED';
ALTER TYPE "LeadActivityType" ADD VALUE 'ENGAGEMENT_CHANGED';
