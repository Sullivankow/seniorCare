import React, { useEffect } from 'react';
import { router, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as Notifications from 'expo-notifications';
import { AuthProvider } from '../src/context/AuthContext';
import { useAuth } from '../src/context/AuthContext';
import { AppearanceProvider, useAppearance } from '../src/context/AppearanceContext';
import { AccessibilityProvider } from '../src/context/AccessibilityContext';

function AppNavigation() {
  const { mode } = useAppearance();
  const { user } = useAuth();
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
