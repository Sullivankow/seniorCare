-- À exécuter une fois pour enregistrer les prises confirmées par le senior.
CREATE TABLE IF NOT EXISTS medication_intakes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "seniorId" uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  "medicationId" uuid NOT NULL REFERENCES medications(id) ON DELETE CASCADE,
  "scheduledDate" date NOT NULL,
  "scheduledTime" varchar(5) NOT NULL,
  "takenAt" timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT "UQ_medication_intakes_dose" UNIQUE ("medicationId", "scheduledDate", "scheduledTime")
);

CREATE INDEX IF NOT EXISTS "IDX_medication_intakes_senior_date"
  ON medication_intakes ("seniorId", "scheduledDate");
