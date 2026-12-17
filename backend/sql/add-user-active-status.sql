-- État administratif des comptes : les comptes existants restent actifs.
ALTER TABLE users ADD COLUMN IF NOT EXISTS "isActive" boolean NOT NULL DEFAULT true;
COMMENT ON COLUMN users."isActive" IS 'Compte activé; les comptes désactivés ne peuvent pas obtenir ou conserver une session valide.';
