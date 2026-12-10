-- À exécuter une fois sur seniorcare pour activer la fiche santé familiale.
CREATE TABLE IF NOT EXISTS health_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "seniorId" uuid NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  "updatedBy" uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  "birthDate" date,
  "heightCm" smallint CHECK ("heightCm" BETWEEN 50 AND 250),
  "weightKg" double precision CHECK ("weightKg" BETWEEN 2 AND 500),
  "bloodType" varchar(5),
  allergies varchar(1000),
  conditions varchar(1500),
  "medicalNotes" varchar(1000),
  "mobilityNeeds" varchar(500),
  "communicationNeeds" varchar(500),
  "emergencyInstructions" varchar(1000),
  "emergencyContactName" varchar(120),
  "emergencyContactPhone" varchar(30),
  "insuranceProvider" varchar(120),
  "insuranceNumber" varchar(80),
  "updatedAt" timestamptz NOT NULL DEFAULT now()
);
