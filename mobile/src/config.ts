import Constants from 'expo-constants';

/**
 * Adresse de l'API.
 * 1. EXPO_PUBLIC_API_URL si définie (ex. serveur déployé)
 * 2. Sinon, en développement uniquement : l'IP du PC qui sert Expo + port 3000.
 * En production, l'URL est exigée en https : un build sans backend configuré
 * doit échouer visiblement au démarrage, pas appeler http://...:3000 en clair
 * (bloqué par ATS sur iOS de toute façon).
 */
function resolveApiOrigin(): string {
  const fromEnv = process.env.EXPO_PUBLIC_API_URL;
  if (fromEnv) {
    const origin = fromEnv.replace(/\/$/, '');
    if (!__DEV__ && !origin.startsWith('https://')) {
      throw new Error('Configuration invalide : EXPO_PUBLIC_API_URL doit utiliser https en production.');
    }
    return origin;
  }
  if (!__DEV__) {
    throw new Error('Configuration manquante : EXPO_PUBLIC_API_URL doit pointer vers l’API en production.');
  }

  const hostUri = Constants.expoConfig?.hostUri; // ex. "192.168.1.20:8081"
  const host = hostUri?.split(':')[0] ?? 'localhost';
  return `http://${host}:3000`;
}

export const API_ORIGIN = resolveApiOrigin();
export const API_URL = `${API_ORIGIN}/api`;
export const REALTIME_URL = `${API_ORIGIN}/realtime`;
