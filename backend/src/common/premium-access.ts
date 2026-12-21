/** Statut d'abonnement alimenté par les notifications serveur Apple/Google. */
export type SubscriptionStatus = "NONE" | "ACTIVE" | "EXPIRED" | "CANCELED";

/**
 * Règle métier unique : une bêta n'ouvre de droits que si le flag est posé
 * et que l'échéance est encore future. Toute comparaison stricte évite
 * d'accorder l'accès pile à l'instant d'expiration.
 */
export function isBetaAccessActive(
  isBetaTester: boolean | null | undefined,
  expiresAt: Date | string | null | undefined,
  now: Date = new Date(),
): boolean {
  if (!isBetaTester || !expiresAt) return false;
  return new Date(expiresAt).getTime() > now.getTime();
}

/** Droit premium effectif : bêta personnelle active ou abonnement confirmé. */
export function hasPremiumAccess(
  isBetaTester: boolean | null | undefined,
  expiresAt: Date | string | null | undefined,
  subscriptionStatus: SubscriptionStatus | null | undefined,
  now: Date = new Date(),
): boolean {
  return isBetaAccessActive(isBetaTester, expiresAt, now) || subscriptionStatus === "ACTIVE";
}
