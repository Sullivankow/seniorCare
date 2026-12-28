import React, { useEffect, useRef } from 'react';
import { router, Stack, usePathname } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as Notifications from 'expo-notifications';
import { AppState } from 'react-native';
import { AuthProvider } from '../src/context/AuthContext';
import { useAuth } from '../src/context/AuthContext';
import { AppearanceProvider, useAppearance } from '../src/context/AppearanceContext';
import { AccessibilityProvider } from '../src/context/AccessibilityContext';
import { setPremiumAccessRequiredHandler } from '../src/api/client';
import { syncMedicationReminders } from '../src/services/medicationReminders';
import { initErrorTracking, setTrackingUser } from '../src/services/error-tracking';

// Suivi des crashs (inactif sans EXPO_PUBLIC_SENTRY_DSN, silencieux sous Expo Go).
initErrorTracking();

function AppNavigation() {
  const { mode } = useAppearance();
  const { user } = useAuth();
  const pathname = usePathname();
  const premiumRedirectPending = useRef(false);
  useEffect(() => {
    if (!pathname.endsWith('/subscription')) premiumRedirectPending.current = false;
  }, [pathname]);
  useEffect(() => {
    setPremiumAccessRequiredHandler(() => {
      if (user?.role !== 'FAMILY' || pathname.endsWith('/subscription') || premiumRedirectPending.current) return;
      premiumRedirectPending.current = true;
      router.push('/(family)/subscription');
    });
    return () => setPremiumAccessRequiredHandler(null);
  }, [pathname, user?.role]);
  useEffect(() => {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowAlert: true,
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: true,
      }),
    });
    const openAlert = (data: Notifications.NotificationContent['data']) => {
      if (data?.type === 'task-assigned' && user?.role === 'SENIOR') {
        router.push('/calendar');
        return;
      }
      if (data?.type === 'medication-reminder' && user?.role === 'SENIOR') {
        router.push('/(senior)/medications');
        return;
      }
      if (data?.type === 'help-request' && user?.role === 'FAMILY') {
        router.push('/requests');
        return;
      }
      if (data?.type !== 'family-alert' || user?.role !== 'FAMILY') return;
      const seniorId = typeof data.seniorId === 'string' ? data.seniorId : null;
      const alertId = typeof data.alertId === 'string' ? data.alertId : null;
      if (!seniorId || !alertId) return;
      router.push({ pathname: '/senior/[id]', params: { id: seniorId, alertId } });
    };
    const response = Notifications.addNotificationResponseReceivedListener((event) => {
      openAlert(event.notification.request.content.data);
    });
    void Notifications.getLastNotificationResponseAsync().then((last) => {
      if (last) openAlert(last.notification.request.content.data);
    });
    return () => response.remove();
  }, [user?.role]);
  useEffect(() => {
    setTrackingUser(user?.id ?? null);
  }, [user?.id]);
  useEffect(() => {
    if (user?.role !== 'SENIOR' || !user?.id) return;
    const userId = user.id;
    void syncMedicationReminders(userId).catch(() => undefined);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void syncMedicationReminders(userId).catch(() => undefined);
    });
    return () => subscription.remove();
  }, [user?.id, user?.role]);
  return (
    <>
      <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false }} />
    </>
  );
}

/** Racine de l'app : fournit la session à tous les écrans. */
export default function RootLayout() {
  return (
    <AccessibilityProvider>
      <AppearanceProvider>
        <AuthProvider>
          <AppNavigation />
        </AuthProvider>
      </AppearanceProvider>
    </AccessibilityProvider>
  );
}
