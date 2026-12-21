-- Accès bêta personnel et statut d'abonnement prêt pour les notifications Apple/Google.
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS "isBetaTester" boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "betaAccessExpiresAt" timestamptz,
  ADD COLUMN IF NOT EXISTS "subscriptionStatus" varchar(20) NOT NULL DEFAULT 'NONE';
