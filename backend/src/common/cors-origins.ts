/**
 * Origines web autorisées, partagées par l'API HTTP et la passerelle Socket.IO.
 * - CORS_ORIGINS renseigné : exactement ces origines (séparées par des virgules).
 * - Sinon : accès web coupé en production, ouvert en développement (Expo Go).
 * Les clients mobiles natifs n'envoient pas d'en-tête Origin et ne sont pas concernés.
 */
export function resolveCorsOrigin(
  corsOrigins: string | undefined,
  nodeEnv: string | undefined,
): string[] | boolean {
  const allowed = (corsOrigins ?? "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
  if (allowed.length > 0) return allowed;
  return nodeEnv === "production" ? false : true;
}
