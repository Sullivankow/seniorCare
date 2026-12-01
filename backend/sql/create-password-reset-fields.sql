-- À exécuter une fois lorsque DB_SYNCHRONIZE=false.
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS "resetPasswordTokenHash" varchar(64),
  ADD COLUMN IF NOT EXISTS "resetPasswordExpiresAt" timestamptz;

CREATE INDEX IF NOT EXISTS "IDX_users_reset_password_token"
  ON users ("resetPasswordTokenHash");
