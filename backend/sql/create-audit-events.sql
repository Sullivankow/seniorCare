CREATE TABLE IF NOT EXISTS audit_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "actorId" UUID NULL REFERENCES users(id) ON DELETE SET NULL,
  action VARCHAR(80) NOT NULL,
  category VARCHAR(60) NOT NULL,
  description VARCHAR(500) NOT NULL,
  "targetType" VARCHAR(60) NULL,
  "targetId" VARCHAR(120) NULL,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "IDX_audit_events_createdAt" ON audit_events ("createdAt" DESC);
CREATE INDEX IF NOT EXISTS "IDX_audit_events_action" ON audit_events (action);
