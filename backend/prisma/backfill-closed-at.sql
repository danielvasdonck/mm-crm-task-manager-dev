-- Preview: how many rows will be updated
SELECT COUNT(*) AS needs_backfill
FROM "Deal"
WHERE stage IN ('WON', 'LOST')
  AND "closedAt" IS NULL;

-- Backfill: use last update time as close time
UPDATE "Deal"
SET "closedAt" = "updatedAt"
WHERE stage IN ('WON', 'LOST')
  AND "closedAt" IS NULL;

-- Verify: should return 0
SELECT COUNT(*) AS still_missing
FROM "Deal"
WHERE stage IN ('WON', 'LOST')
  AND "closedAt" IS NULL;