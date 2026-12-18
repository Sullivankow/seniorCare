-- À exécuter une fois sur une base existante lorsque DB_SYNCHRONIZE=false.
DO $$ BEGIN
  CREATE TYPE help_requests_category_enum AS ENUM ('GROCERIES', 'TRANSPORT', 'HOUSEKEEPING', 'PHARMACY', 'APPOINTMENT', 'COMPANIONSHIP', 'OTHER');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE help_requests_status_enum AS ENUM ('PENDING', 'ACCEPTED', 'DECLINED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS help_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "seniorId" uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  "familyId" uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  category help_requests_category_enum NOT NULL,
  message varchar(300),
  status help_requests_status_enum NOT NULL DEFAULT 'PENDING',
  "dailyItemId" uuid,
  "scheduledAt" timestamptz,
  "createdAt" timestamptz NOT NULL DEFAULT now(),
  "updatedAt" timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "IDX_help_requests_family_status"
  ON help_requests ("familyId", status, "createdAt");
