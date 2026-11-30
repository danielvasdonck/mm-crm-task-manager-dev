-- Backfill pipeline stages for leads created before Phase A lifecycle split
UPDATE "Lead"
SET "pipelineStage" = 'CLIENT'
WHERE "clientId" IS NOT NULL
  AND "pipelineStage" = 'LEAD';

UPDATE "Lead"
SET "pipelineStage" = 'CONTACT',
    "acceptedAt" = COALESCE("acceptedAt", "updatedAt")
WHERE "clientId" IS NULL
  AND "status" NOT IN ('NEW', 'DISQUALIFIED')
  AND "pipelineStage" = 'LEAD';

UPDATE "Lead"
SET "pipelineStage" = 'ARCHIVED',
    "archiveOutcome" = 'LOST'
WHERE "status" = 'DISQUALIFIED'
  AND "pipelineStage" = 'LEAD'
  AND "archiveOutcome" IS NULL;
