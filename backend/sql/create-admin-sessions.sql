-- Sessions de console admin (une ligne par jeton émis, révocation ciblée via `jti`).
-- À exécuter une fois depuis la racine du dépôt si DB_SYNCHRONIZE=false.
CREATE TABLE IF NOT EXISTS admin_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "adminId" UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  ip VARCHAR(64) NULL,
  "userAgent" VARCHAR(500) NULL,
  "expiresAt" TIMESTAMPTZ NOT NULL,
  "revokedAt" TIMESTAMPTZ NULL,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "IDX_admin_sessions_adminId" ON admin_sessions ("adminId");
CREATE INDEX IF NOT EXISTS "IDX_admin_sessions_expiresAt" ON admin_sessions ("expiresAt");
