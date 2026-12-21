import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Redirect, Tabs } from 'expo-router';
import { CalendarDays, ContactRound, House, Images } from 'lucide-react-native';
import { useAuth } from '../../src/context/AuthContext';
import { PhotoNotificationProvider, usePhotoNotifications } from '../../src/features/photos/PhotoNotificationContext';
import { FloatingTabs } from '../../src/components/navigation/FloatingTabs';
import { useAppearance } from '../../src/context/AppearanceContext';

function SeniorTabs() {
  const { hasUnreadPhotos } = usePhotoNotifications();
  const { colors } = useAppearance();
  return (
    <FloatingTabs>
      <Tabs.Screen name="index" options={{ title: 'Accueil', tabBarIcon: ({ color, size }) => <House color={color} size={size} /> }} />
      <Tabs.Screen name="calendar" options={{ title: 'Agenda', tabBarIcon: ({ color, size }) => <CalendarDays color={color} size={size} /> }} />
      <Tabs.Screen name="photos" options={{
        title: 'Photos', tabBarIcon: ({ color, size }) => (
          <View style={styles.photoIcon}>
            <Images color={color} size={size} />
            {hasUnreadPhotos && <View style={[styles.unreadDot, { backgroundColor: colors.danger, borderColor: colors.surface }]} />}
          </View>
        )
      }} />
      <Tabs.Screen name="directory" options={{ title: 'Contacts', tabBarIcon: ({ color, size }) => <ContactRound color={color} size={size} /> }} />
      <Tabs.Screen name="settings" options={{ title: 'Réglages', tabBarButton: () => null, tabBarItemStyle: { display: 'none' } }} />
      <Tabs.Screen name="profile" options={{ title: 'Mon profil', tabBarButton: () => null, tabBarItemStyle: { display: 'none' } }} />
      <Tabs.Screen name="medications" options={{ title: 'Mes médicaments', href: null }} />
    </FloatingTabs>
  );
}

/** Garde : seuls les comptes SENIOR accèdent à cette interface. */
export default function SeniorLayout() {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Redirect href="/login" />;
  if (user.role !== 'SENIOR') return <Redirect href="/" />;

  return (
    <PhotoNotificationProvider userId={user.id}>
      <SeniorTabs />
    </PhotoNotificationProvider>
  );
}

const styles = StyleSheet.create({
  photoIcon: { alignItems: 'center', justifyContent: 'center' },
  unreadDot: {
    position: 'absolute',
    right: -3,
    top: -2,
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 1.5,
  },
});
