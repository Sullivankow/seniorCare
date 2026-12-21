-- À exécuter une fois pour séparer les notifications famille SOS / demandes d'aide.
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS "familyUrgencyNotificationsEnabled" boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "familyHelpRequestNotificationsEnabled" boolean NOT NULL DEFAULT true;
