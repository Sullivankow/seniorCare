import type { ConfigService } from "@nestjs/config";

/** Durée membre inchangée : usage quotidien sur mobile, moindre privilège. */
export const DEFAULT_MEMBER_JWT_EXPIRES_IN = "7d";
/** Durée admin par défaut (hors production) : fenêtre d'exploitation réduite pour un accès étendu. */
export const DEFAULT_ADMIN_JWT_EXPIRES_IN = "30m";
/** Plafond admin imposé en production : une console ne garde jamais un jeton une journée entière. */
export const MAX_ADMIN_JWT_EXPIRES_MS = 8 * 60 * 60 * 1000;

const UNIT_MS: Record<string, number> = {
  s: 1000,
  m: 60 * 1000,
  h: 60 * 60 * 1000,
  d: 24 * 60 * 60 * 1000,
};

/**
 * Convertit une durée de configuration ("30m", "8h", "7d") en millisecondes.
 * Sous-ensemble volontairement strict, compatible avec l'interprétation de
 * jsonwebtoken : l'unité est obligatoire (un nombre seul y vaut des
 * millisecondes, source classique de session quasi infinie ou immédiate).
 */
export function parseDurationToMs(value: string): number {
  const match = /^\s*(\d+)\s*([smhd])\s*$/i.exec(value ?? "");
  if (!match) {
    throw new Error(
      `Durée invalide : "${value}". Format attendu : nombre + unité (s, m, h, d), par exemple "30m".`,
    );
  }
  return Number(match[1]) * UNIT_MS[match[2].toLowerCase()];
}

export interface ResolvedAuthDurations {
  memberExpiresIn: string;
  adminExpiresIn: string;
  memberMs: number;
  adminMs: number;
}

/**
 * Résout les deux durées JWT depuis la configuration. Échoue tôt (démarrage)
 * plutôt qu'à la première connexion : une durée invalide ne doit jamais
 * produire un jeton signé avec une valeur de repli silencieuse.
 */
export function resolveAuthDurations(
  config: Pick<ConfigService, "get">,
  options: { requireExplicitAdmin?: boolean; maxAdminMs?: number } = {},
): ResolvedAuthDurations {
  const memberExpiresIn =
    config.get<string>("JWT_EXPIRES_IN") ?? DEFAULT_MEMBER_JWT_EXPIRES_IN;
  const rawAdmin = config.get<string>("ADMIN_JWT_EXPIRES_IN");
  if (options.requireExplicitAdmin && !rawAdmin) {
    throw new Error(
      'Configuration production incomplète : ADMIN_JWT_EXPIRES_IN doit être défini explicitement (ex. "30m").',
    );
  }
  const adminExpiresIn = rawAdmin ?? DEFAULT_ADMIN_JWT_EXPIRES_IN;
  const memberMs = parseDurationToMs(memberExpiresIn);
  const adminMs = parseDurationToMs(adminExpiresIn);
  if (options.maxAdminMs !== undefined && adminMs > options.maxAdminMs) {
    throw new Error(
      `Configuration production incomplète : ADMIN_JWT_EXPIRES_IN ("${adminExpiresIn}") dépasse le plafond de 8h.`,
    );
  }
  return { memberExpiresIn, adminExpiresIn, memberMs, adminMs };
}
