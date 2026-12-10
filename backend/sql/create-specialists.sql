-- À exécuter une fois sur seniorcare pour activer le répertoire des spécialistes.
CREATE TABLE IF NOT EXISTS specialists (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "seniorId" uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  "createdBy" uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  "fullName" varchar(120) NOT NULL,
  specialty varchar(120) NOT NULL,
  phone varchar(30),
  email varchar(254),
  address varchar(240),
  "clinicName" varchar(120),
  notes varchar(500),
  "createdAt" timestamptz NOT NULL DEFAULT now(),
  "updatedAt" timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "IDX_specialists_senior_name"
  ON specialists ("seniorId", "fullName");
