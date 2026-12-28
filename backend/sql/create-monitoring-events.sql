CREATE TABLE IF NOT EXISTS monitoring_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source VARCHAR(16) NOT NULL,
  level VARCHAR(16) NOT NULL,
  kind VARCHAR(120) NOT NULL,
  message VARCHAR(500) NOT NULL,
  context JSONB NULL,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "IDX_monitoring_events_createdAt" ON monitoring_events ("createdAt" DESC);
CREATE INDEX IF NOT EXISTS "IDX_monitoring_events_level" ON monitoring_events (level);
