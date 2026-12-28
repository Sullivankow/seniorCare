-- Formule souscrite : les abonnements existants conservent le niveau Famille.
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS "subscriptionPlan" varchar(20) NOT NULL DEFAULT 'FAMILLE';
