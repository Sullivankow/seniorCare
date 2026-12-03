import React, { useEffect, useState } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import { Redirect, router, Tabs } from 'expo-router';
import { BlurView } from 'expo-blur';
import * as Notifications from 'expo-notifications';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ContactRound, House, Images, Settings2, UserRound } from 'lucide-react-native';
import { useAuth } from '../../src/context/AuthContext';
import { useAppearance } from '../../src/context/AppearanceContext';
import { FAMILY_PHOTO_TYPE, markFamilyPhotosUnread, refreshFamilyPhotoUnread } from '../../src/services/notificationBadge';

/** Garde : seuls les comptes SENIOR accèdent à cette interface. */
export default function SeniorLayout() {
  const { user, loading } = useAuth();
  const { colors, mode } = useAppearance();
  const [hasUnreadPhotos, setHasUnreadPhotos] = useState(false);

  useEffect(() => {
    if (!user?.id) return;
    let active = true;
    const refresh = async () => {
      try {
        const unread = await refreshFamilyPhotoUnread(user.id);
        if (active) setHasUnreadPhotos(unread);
      } catch {
        // La pastille est secondaire et ne doit pas bloquer la navigation.
      }
    };
    void refresh();

    const received = Notifications.addNotificationReceivedListener((notification) => {
      const data = notification.request.content.data;
      if (data?.type !== FAMILY_PHOTO_TYPE || data.userId !== user.id) return;
      void markFamilyPhotosUnread(user.id).then(() => {
        if (active) setHasUnreadPhotos(true);
      }).catch(() => undefined);
    });
    const response = Notifications.addNotificationResponseReceivedListener((event) => {
      const data = event.notification.request.content.data;
      if (data?.type !== FAMILY_PHOTO_TYPE || data.userId !== user.id) return;
      void markFamilyPhotosUnread(user.id).then(() => {
        if (active) {
          setHasUnreadPhotos(true);
          router.push('/photos');
        }
      }).catch(() => undefined);
    });
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refresh();
    });

    return () => {
      active = false;
      received.remove();
      response.remove();
      appState.remove();
    };
  }, [user?.id]);
  const insets = useSafeAreaInsets();
  if (loading) return null;
  if (!user) return <Redirect href="/login" />;
  if (user.role !== 'SENIOR') return <Redirect href="/" />;
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.inkSoft,
        tabBarShowLabel: false,
        tabBarItemStyle: { alignItems: 'center', justifyContent: 'center' },
        tabBarIconStyle: { margin: 0, transform: [{ translateY: 12 }] },
        tabBarBackground: () => (
          <BlurView
            tint={mode === 'dark' ? 'dark' : 'light'}
            intensity={90}
            style={[
              StyleSheet.absoluteFill,
              styles.glassBackground,
              { backgroundColor: mode === 'dark' ? 'rgba(17, 27, 31, 0.68)' : 'rgba(255, 255, 255, 0.62)' },
            ]}
          />
        ),
        tabBarStyle: {
          backgroundColor: 'transparent',
          borderWidth: StyleSheet.hairlineWidth,
          borderColor: mode === 'dark' ? 'rgba(255, 255, 255, 0.18)' : 'rgba(21, 37, 45, 0.12)',
          borderRadius: 28,
          bottom: Math.max(insets.bottom, 8) + 8,
          elevation: 8,
          height: 72,
          left: 12,
          overflow: 'hidden',
          paddingVertical: 0,
          position: 'absolute',
          right: 12,
          shadowColor: '#15252D',
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.14,
          shadowRadius: 14,
        },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Accueil', tabBarIcon: ({ color, size }) => <House color={color} size={size} /> }} />
      <Tabs.Screen name="photos" options={{
        title: 'Photos', tabBarIcon: ({ color, size }) => (
          <View style={styles.photoIcon}>
            <Images color={color} size={size} />
            {hasUnreadPhotos && <View style={styles.unreadDot} />}
          </View>
        )
      }} />
      <Tabs.Screen name="directory" options={{ title: 'Contacts', tabBarIcon: ({ color, size }) => <ContactRound color={color} size={size} /> }} />
      <Tabs.Screen name="settings" options={{ title: 'Réglages', tabBarIcon: ({ color, size }) => <Settings2 color={color} size={size} /> }} />
      <Tabs.Screen name="profile" options={{ title: 'Profil', tabBarIcon: ({ color, size }) => <UserRound color={color} size={size} /> }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  glassBackground: { borderRadius: 28 },
  photoIcon: { alignItems: 'center', justifyContent: 'center' },
  unreadDot: {
    position: 'absolute',
    right: -3,
    top: -2,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#D92D3A',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
});
