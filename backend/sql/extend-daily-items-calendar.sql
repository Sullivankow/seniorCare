-- À exécuter une fois sur une base existante pour les détails de l'agenda partagé.
ALTER TABLE daily_items
  ADD COLUMN IF NOT EXISTS location varchar(240),
  ADD COLUMN IF NOT EXISTS "companionName" varchar(120),
  ADD COLUMN IF NOT EXISTS "specialistName" varchar(120),
  ADD COLUMN IF NOT EXISTS "endsAt" timestamptz;
