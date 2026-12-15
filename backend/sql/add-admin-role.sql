-- À exécuter une fois avant le déploiement du backend avec rôle ADMIN.
-- La route publique d'inscription ne propose jamais ce rôle.
ALTER TYPE users_role_enum ADD VALUE IF NOT EXISTS 'ADMIN';
