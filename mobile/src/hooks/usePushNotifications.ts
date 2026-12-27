import { useCallback, useEffect, useState } from 'react';
import { AppState, Linking, Platform } from 'react-native';
import { useAuth } from '../context/AuthContext';
import {
  arePushNotificationsEnabled,
  ensurePushPermission,
  getPushPermissionState,
  PushPermissionState,
  registerPushToken,
  setPushNotificationsEnabled,
} from '../services/pushRegistration';
import { getErrorMessage } from '../utils/errorMessage';

type PermissionStatus = PushPermissionState | 'loading';

const permissionLabels: Record<PermissionStatus, string> = {
  loading: 'Vérification de l’autorisation…',
  granted: 'Autorisées sur cet appareil',
  denied: 'En attente d’autorisation',
  blocked: 'Désactivées dans les réglages du téléphone',
  unsupported: 'Non disponibles sur cet appareil',
};

/** Partage la demande de permission, la préférence et l'inscription du jeton entre les deux rôles. */
export function usePushNotifications(deniedMessage: string) {
  const { user } = useAuth();
  const userId = user?.id;
  const [permission, setPermission] = useState<PermissionStatus>('loading');
  const [enabled, setEnabled] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!userId || Platform.OS === 'web') return;
    try {
      const [currentPermission, currentPreference] = await Promise.all([
        getPushPermissionState(),
        arePushNotificationsEnabled(userId),
      ]);
      setPermission(currentPermission);
      setEnabled(currentPreference);
      if (currentPermission === 'granted' && currentPreference) {
        await registerPushToken(userId);
      }
      setError(null);
    } catch (requestError: unknown) {
      setError(getErrorMessage(requestError));
    }
  }, [userId]);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    void refresh();
    // Permission can change in system settings while the app is backgrounded.
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refresh();
    });
    return () => subscription.remove();
  }, [refresh]);

  const changeEnabled = useCallback(async (nextEnabled: boolean) => {
    if (!userId) return;
    setLoading(true);
    setError(null);
    try {
      if (!nextEnabled) {
        await setPushNotificationsEnabled(userId, false);
        setEnabled(false);
        return;
      }

      const nextPermission = await ensurePushPermission();
      setPermission(nextPermission);
      if (nextPermission === 'granted') {
        await setPushNotificationsEnabled(userId, true);
        setEnabled(true);
      } else if (nextPermission === 'blocked') {
        // Deux niveaux volontaires : le souhait applicatif (toggle) est mémorisé
        // avant d'ouvrir les réglages, pour que le retour dans l'app avec une
        // permission accordée déclenche l'inscription. L'étiquette affiche
        // séparément l'état système (« Désactivées dans les réglages »).
        await setPushNotificationsEnabled(userId, true);
        setEnabled(true);
        await Linking.openSettings();
      } else if (nextPermission === 'denied') {
        setError(deniedMessage);
      }
    } catch (requestError: unknown) {
      setError(getErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }, [deniedMessage, userId]);

  const openSystemSettings = useCallback(async () => {
    try { await Linking.openSettings(); }
    catch (settingsError: unknown) { setError(getErrorMessage(settingsError)); }
  }, []);

  return {
    enabled,
    error,
    hasUser: Boolean(userId),
    loading,
    permission,
    permissionLabel: permissionLabels[permission],
    changeEnabled,
    openSystemSettings,
  };
}
