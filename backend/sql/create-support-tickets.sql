CREATE TABLE IF NOT EXISTS support_tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "creatorId" uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  subject varchar(120) NOT NULL,
  category varchar(20) NOT NULL CHECK (category IN ('BUG', 'ACCOUNT', 'QUESTION', 'OTHER')),
  priority varchar(16) NOT NULL DEFAULT 'NORMAL' CHECK (priority IN ('NORMAL', 'PRIORITY')),
  status varchar(20) NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'IN_PROGRESS', 'WAITING_USER', 'RESOLVED')),
  messages jsonb NOT NULL DEFAULT '[]'::jsonb,
  "createdAt" timestamptz NOT NULL DEFAULT now(),
  "updatedAt" timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "IDX_support_tickets_creatorId" ON support_tickets ("creatorId");
CREATE INDEX IF NOT EXISTS "IDX_support_tickets_status" ON support_tickets (status);
CREATE INDEX IF NOT EXISTS "IDX_support_tickets_updatedAt" ON support_tickets ("updatedAt" DESC);
