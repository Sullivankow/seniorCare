-- À exécuter une fois sur la base seniorcare pour activer le planning famille.
DO $$ BEGIN
  CREATE TYPE daily_items_type_enum AS ENUM ('TASK', 'APPOINTMENT');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS daily_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "seniorId" uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  "createdBy" uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type daily_items_type_enum NOT NULL,
  title varchar(120) NOT NULL,
  description varchar(500),
  location varchar(240),
  "companionName" varchar(120),
  "specialistName" varchar(120),
  "scheduledAt" timestamptz NOT NULL,
  "endsAt" timestamptz,
  completed boolean NOT NULL DEFAULT false,
  "createdAt" timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "IDX_daily_items_senior_scheduled_at"
  ON daily_items ("seniorId", "scheduledAt");
