import * as Sentry from "@sentry/nestjs";

/**
 * Initialisation du suivi d'erreurs distant. Importé en premier dans
 * main.ts pour instrumenter le démarrage. Sans SENTRY_DSN, Sentry reste
 * inactif : les erreurs restent visibles dans les logs et le journal
 * de supervision de la console admin.
 */
if (process.env.SENTRY_DSN) {
  Sentry.init({
    dsn: process.env.SENTRY_DSN,
    environment: process.env.SENTRY_ENVIRONMENT ?? process.env.NODE_ENV ?? "development",
    tracesSampleRate: Number(process.env.SENTRY_TRACES_SAMPLE_RATE ?? 0),
  });
} else {
  console.warn("[Sentry] SENTRY_DSN absent : le suivi d'erreurs distant est désactivé.");
}
