/**
 * Masque les secrets d'un message avant journalisation : jetons, e-mails,
 * numéros de téléphone et valeurs de type mot de passe. Les journaux
 * (mémoire, base, Sentry) ne doivent jamais exposer ces données.
 */
export function sanitizeLogMessage(value: unknown, maxLength = 500): string {
  const raw =
    value instanceof Error ? value.message : typeof value === "string" ? value : String(value);
  return raw
    .replace(/Bearer\s+\S+/gi, "Bearer [masqué]")
    .replace(/[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/g, "[e-mail masqué]")
    .replace(/\b\+?\d[\d .()-]{7,}\d\b/g, "[numéro masqué]")
    .replace(/(password|token|secret)\s*[:=]\s*[^\s,;]+/gi, "$1=[masqué]")
    .slice(0, maxLength);
}
