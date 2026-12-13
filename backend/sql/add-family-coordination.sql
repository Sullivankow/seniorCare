-- Redesign interface famille : téléphone joignable, prise en charge des urgences,
-- date de renouvellement des ordonnances. À appliquer avant de déployer le backend.
ALTER TABLE users ADD COLUMN IF NOT EXISTS phone VARCHAR(30);
ALTER TABLE alerts ADD COLUMN IF NOT EXISTS "handledById" UUID;
ALTER TABLE alerts ADD COLUMN IF NOT EXISTS "handledAt" TIMESTAMPTZ;
ALTER TABLE prescriptions ADD COLUMN IF NOT EXISTS "renewalDate" DATE;
