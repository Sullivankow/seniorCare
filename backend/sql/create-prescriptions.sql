-- À exécuter une fois sur seniorcare si DB_SYNCHRONIZE=false.
CREATE TABLE IF NOT EXISTS prescriptions (
  id uuid PRIMARY KEY,
  "seniorId" uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  "uploadedByFamilyId" uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title varchar(180) NOT NULL,
  "storageKey" varchar(255) NOT NULL UNIQUE,
  "mimeType" varchar(50) NOT NULL,
  "fileSizeBytes" integer NOT NULL CHECK ("fileSizeBytes" BETWEEN 1 AND 20971520),
  "createdAt" timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "IDX_prescriptions_senior_created_at"
  ON prescriptions ("seniorId", "createdAt");
