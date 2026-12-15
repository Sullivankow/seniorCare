/** Rôle d'un utilisateur : détermine l'interface et les droits. */
export enum Role {
  SENIOR = 'SENIOR',
  FAMILY = 'FAMILY',
  /** Compte réservé à la console web; jamais proposé dans l'inscription publique. */
  ADMIN = 'ADMIN',
}
