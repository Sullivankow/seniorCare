import * as Sentry from '@sentry/react-native';

let initialized = false;

/**
 * Active le suivi des crashs et erreurs non gérées. Sans
 * EXPO_PUBLIC_SENTRY_DSN, Sentry reste inactif et l'app fonctionne
 * normalement. L'initialisation est protégée : sous Expo Go (sans modules
 * natifs Sentry), l'échec est silencieux.
 */
export function initErrorTracking(): void {
  if (initialized) return;
  const dsn = process.env.EXPO_PUBLIC_SENTRY_DSN;
  if (!dsn) {
    if (__DEV__) console.log('[Sentry] EXPO_PUBLIC_SENTRY_DSN absent : suivi distant désactivé.');
    return;
  }
  try {
    Sentry.init({
      dsn,
      environment: __DEV__ ? 'development' : 'production',
      // Crashs natifs + erreurs JS ; pas de tracing de performances pour limiter le volume.
      tracesSampleRate: 0,
    });
    initialized = true;
  } catch {
    // Expo Go ou native modules indisponibles : on continue sans Sentry.
  }
}

/** Associe les erreurs suivantes au compte connecté (ou les dissocie). */
export function setTrackingUser(userId: string | null): void {
  if (!initialized) return;
  try {
    Sentry.setUser(userId ? { id: userId } : null);
  } catch {
    // Ignoré : le suivi ne doit jamais casser l'app.
  }
}

/** Remonte explicitement une erreur attrapée (diagnostic complémentaire). */
export function captureError(error: unknown, context?: Record<string, string>): void {
  if (!initialized) return;
  try {
    Sentry.captureException(error instanceof Error ? error : new Error(String(error)), {
      extra: context,
    });
  } catch {
    // Ignoré : le suivi ne doit jamais casser l'app.
  }
}
