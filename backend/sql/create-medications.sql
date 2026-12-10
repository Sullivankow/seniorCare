-- À exécuter une fois sur seniorcare pour activer le dossier des traitements.
CREATE TABLE IF NOT EXISTS medications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "seniorId" uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  "createdBy" uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name varchar(120) NOT NULL,
  dosage varchar(80) NOT NULL,
  times jsonb NOT NULL,
  instructions varchar(500),
  "createdAt" timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "IDX_medications_senior_name"
  ON medications ("seniorId", name);
