-- À exécuter une fois depuis la racine du dépôt si DB_SYNCHRONIZE=false.
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS "sessionVersion" integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "inviteCodeExpiresAt" timestamptz;

-- Les codes déjà distribués restent valides une semaine après la migration.
UPDATE users
SET "inviteCodeExpiresAt" = NOW() + INTERVAL '7 days'
WHERE role = 'SENIOR'
  AND "inviteCode" IS NOT NULL
  AND "inviteCodeExpiresAt" IS NULL;

CREATE TABLE IF NOT EXISTS "rate_limit_buckets" (
  "bucketKey" varchar(64) PRIMARY KEY,
  "windowStartedAt" timestamptz NOT NULL,
  "hits" integer NOT NULL
);

CREATE INDEX IF NOT EXISTS "IDX_rate_limit_buckets_window"
  ON "rate_limit_buckets" ("windowStartedAt");
